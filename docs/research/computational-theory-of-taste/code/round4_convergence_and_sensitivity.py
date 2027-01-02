"""
Round 4 (v2.1 — Post-Peer-Review Hardened):
  - Track 4A (Exact Discrete-Clamped Rule Censoring & Theorem T4 Verification):
      Directly generates `track4a_exact_discrete_censoring.json` AND integrates into
      `round4_convergence_results.json` (resolves R1-M3 reproducibility gap!).
      Strictly clamps all locked rules (`x_a[k] = x_b[k] = sign(mu_k)`) on non-probe steps
      and tracks accuracy specifically on locked flipped axes AND stationary false-alarm rates
      across BOTH `lexicographic_contextual` AND `noisy_owner` (beta=0.9).
  - Track 4B: Sensitivity sweep on mixed-pick cognitive-effort cost c_mixed in {1.0, 1.5, 2.0, 2.5}
      using survival-appropriate metrics (reach %, median/IQR, truncated RMST).
  - Track 4C: True 4-fold Cross-Fitted Student-t PPI++ vs Wilson Human-Only CI across THREE
      judge correlation regimes (weakly aligned r~+0.24, strongly aligned r~+0.72, and truly
      sign-flipped r~-0.45), resolving R1-M4 completely.
"""
from __future__ import annotations

import argparse
import json
import math
import sys
import time
from pathlib import Path
from typing import Dict, List, Tuple
import numpy as np
from scipy.stats import t as student_t

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fhlcp_learner import (
    FEATURE_NAMES,
    OCCASIONS,
    VETO_INDICES,
    OwnerPersona,
    FHLCPLearner,
    build_personas,
    sample_design_pool,
    evaluate_oos_accuracy,
    summarize_bounded,
    summarize_survival_effort,
)
from adcte_exam import ppi_plusplus_crossfit_ci, wilson_ci


# =============================================================================
# 4A: Exact Discrete-Clamped Rule Censoring & Per-Axis Selective CUSUM (Theorem T4)
# =============================================================================
class ExactDiscreteCensoredFHLCP(FHLCPLearner):
    """
    Exact empirical test of Theorem T4 (Zero-Propensity Censoring):
      - During onboarding (t <= 14): Active EIG learns global & occasion weights.
      - At deployment onset (t = 14): every compensatory axis with |mu_k| >= 0.45 is
        promoted to a LOCKED RULE (`locked_rules[k] = sign(mu_k)`), mimicking `taste-rules.md`.
      - During deployed operation (t > 14):
          * With prob (1 - eps_probe): BOTH candidates A and B are clamped to the exact same
            discrete value `x_a[k] = x_b[k] = locked_rules[k]` on every locked axis k
            -> STRICTLY ZERO contrast (xa[k] - xb[k] == 0.0 identically -> zero Fisher
            information on locked axes!).
          * With prob eps_probe: picks one locked axis k round-robin and injects a surgical
            counterfactual probe contrasting `xa[k] = +1.0` vs `xb[k] = -1.0` (holding all
            other locked rules & vetoes fixed).
      - Per-axis calibrated CUSUM (with epistemic variance floor so noisy owners stay calibrated)
        monitors probe outcomes on each locked axis k. On alarm (`cusum[k] >= h`), unlocks and
        resets ONLY axis k (discounting pre-reset obs touching axis k to 0.02), leaving all
        unchanged rules intact!
    """

    def __init__(
        self,
        d: int,
        eps_probe: float = 0.20,
        axis_cusum_h: float = 3.6,
        axis_cusum_k: float = 0.45,
        gamma_power: float = 0.99,
    ):
        super().__init__(
            d=d,
            use_mixed_picks=True,
            use_drift_defense=True,
            veto_mode="learned",
            gamma_power=gamma_power,
            eps_probe=eps_probe,
        )
        self.axis_cusum = np.zeros(d)
        self.axis_reset_t = np.zeros(d, dtype=int)
        self.axis_alarms: Dict[int, List[int]] = {k: [] for k in range(d)}
        self.axis_cusum_h = axis_cusum_h
        self.axis_cusum_k = axis_cusum_k
        self.probed_axis: int = -1
        self.locked_rules: Dict[int, float] = {}
        self.rr_cursor: int = 0

    def lock_learned_rules(self, threshold: float = 0.45):
        av = set(self.active_veto_indices())
        for k in range(self.d):
            if k not in av and k not in VETO_INDICES and abs(self.mu[k]) >= threshold:
                self.locked_rules[k] = 1.0 if self.mu[k] >= 0.0 else -1.0

    def select_pair_discrete_clamped(self, pool: np.ndarray, occasion: str, rng: np.random.Generator):
        self.in_probe_step = False
        self.probed_axis = -1

        if self.t_step < 14:
            return self.select_pair(pool, occasion, rng)
        if self.t_step == 14 and not self.locked_rules:
            self.lock_learned_rules()

        locked_keys = sorted(self.locked_rules.keys())

        # If an axis was just unlocked by a drift alarm within the last 4 steps, re-learn it immediately
        recently_reset = [k for k in range(self.d) if self.axis_reset_t[k] > 0 and (self.t_step - self.axis_reset_t[k]) <= 4]
        if recently_reset:
            k_re = recently_reset[self.t_step % len(recently_reset)]
            base = pool[rng.integers(0, len(pool))].copy()
            for vi in VETO_INDICES:
                base[vi] = 1.0
            for lk, sgn in self.locked_rules.items():
                base[lk] = sgn
            xa, xb = base.copy(), base.copy()
            xa[k_re] = +1.0
            xb[k_re] = -1.0
            return xa, xb

        if self.eps_probe > 0.0 and len(locked_keys) > 0 and rng.random() < self.eps_probe:
            self.in_probe_step = True
            k_probe = locked_keys[self.rr_cursor % len(locked_keys)]
            self.rr_cursor += 1
            self.probed_axis = k_probe
            base = pool[rng.integers(0, len(pool))].copy()
            for vi in VETO_INDICES:
                base[vi] = 1.0
            for lk, sgn in self.locked_rules.items():
                if lk != k_probe:
                    base[lk] = sgn
            xa, xb = base.copy(), base.copy()
            xa[k_probe] = +1.0
            xb[k_probe] = -1.0
            return xa, xb

        # Strict exact discrete clamping: BOTH A and B identically equal locked sign sgn!
        # Therefore xa[lk] - xb[lk] == 0.0 identically -> zero Fisher information!
        i, j = rng.choice(len(pool), size=2, replace=False)
        xa, xb = pool[i].copy(), pool[j].copy()
        for vi in VETO_INDICES:
            xa[vi] = 1.0
            xb[vi] = 1.0
        for lk, sgn in self.locked_rules.items():
            xa[lk] = sgn
            xb[lk] = sgn
        return xa, xb

    def _fit_selective(self):
        if not self.raw_obs:
            return
        av = self.active_veto_indices()
        Phis = np.array([self._phi(o[0], o[1], o[2], av) for o in self.raw_obs])
        Ys = np.array([o[3] for o in self.raw_obs], dtype=float)
        Ws = np.empty(len(self.raw_obs))
        for idx, (xa, xb, _, _, base_w, t_i) in enumerate(self.raw_obs):
            age = self.t_step - t_i
            w = base_w * (self.gamma_power ** age)
            diff = xa - xb
            for k in range(self.d):
                if self.axis_reset_t[k] > 0 and t_i < self.axis_reset_t[k] and abs(diff[k]) > 0.35:
                    w *= 0.02
                    break
            Ws[idx] = w

        theta = self.mu.copy()
        P_diag = np.diag(self.prior_prec_diag)
        eye_eps = 1e-5 * np.eye(self.p_dim)
        for _ in range(8):
            z = np.clip(Phis @ theta, -25.0, 25.0)
            p = 1.0 / (1.0 + np.exp(-z))
            grad = Phis.T @ (Ws * (p - Ys)) + self.prior_prec_diag * theta
            H = (Phis.T * (Ws * p * (1.0 - p))) @ Phis + P_diag
            step = np.linalg.solve(H + eye_eps, grad)
            theta -= step
            if np.dot(step, step) < 1e-8:
                break
        self.mu = theta
        z = np.clip(Phis @ self.mu, -25.0, 25.0)
        p = 1.0 / (1.0 + np.exp(-z))
        H = (Phis.T * (Ws * p * (1.0 - p))) @ Phis + P_diag
        self.cov = np.linalg.inv(H + eye_eps)

    def update(self, xa: np.ndarray, xb: np.ndarray, y: int, occasion: str, attr_picks):
        self.t_step += 1

        if self.in_probe_step and self.probed_axis >= 0:
            k = self.probed_axis
            p_hat = self.predict_prob(xa, xb, occasion)
            y_hat = 1 if p_hat >= 0.5 else 0
            p_win = max(p_hat, 1.0 - p_hat)
            wrong = 1.0 if (y != y_hat) else 0.0
            phi = self._phi(xa, xb, occasion)
            epistemic_var = float(phi @ self.cov @ phi)
            # Calibrated variance floor accounts for finite-sample epistemic uncertainty + noisy owners
            z_k = (wrong - (1.0 - p_win)) / math.sqrt(p_win * (1.0 - p_win) + 0.08 + 0.05 * min(1.0, epistemic_var))
            self.axis_cusum[k] = max(0.0, self.axis_cusum[k] + z_k - self.axis_cusum_k)
            if self.axis_cusum[k] >= self.axis_cusum_h:
                self.axis_alarms[k].append(self.t_step)
                self.drift_alarms.append(self.t_step)
                self.axis_reset_t[k] = self.t_step
                self.axis_cusum[k] = 0.0
                # Unlock rule k and zero ONLY axis k (preserving all other axes!)
                self.locked_rules.pop(k, None)
                self.mu[k] = 0.0
                for oi in range(self.n_occ):
                    self.mu[self.d * (1 + oi) + k] = 0.0

        self._update_veto_stats(xa, xb, y)
        self.raw_obs.append((xa.copy(), xb.copy(), occasion, y, 1.0, self.t_step))
        if len(attr_picks) > 0:
            for attr_idx, attr_y in attr_picks:
                e_a = np.zeros(self.d)
                e_b = np.zeros(self.d)
                e_a[attr_idx] = xa[attr_idx]
                e_b[attr_idx] = xb[attr_idx]
                self._update_veto_stats(e_a, e_b, attr_y)
                self.raw_obs.append((e_a, e_b, occasion, attr_y, 0.85, self.t_step))
        self._fit_selective()


def eval_flipped_subspace_acc(learner, persona: OwnerPersona, rng: np.random.Generator, t_eval: int, flipped_axes=(2, 4, 5)) -> float:
    correct = 0
    n_test = 90
    for i in range(n_test):
        occ = OCCASIONS[i % 3]
        base = rng.normal(0.0, 0.5, size=len(FEATURE_NAMES))
        for vi in VETO_INDICES:
            base[vi] = 1.0
        xa, xb = base.copy(), base.copy()
        k = flipped_axes[i % len(flipped_axes)]
        xa[k] = +1.0
        xb[k] = -1.0
        p_t = persona.pair_prob(xa, xb, occ, t_eval)
        p_h = learner.predict_prob(xa, xb, occ)
        if (p_t >= 0.5 and p_h >= 0.5) or (p_t < 0.5 and p_h < 0.5):
            correct += 1
    return correct / n_test


def run_track_4a_exact_discrete_censoring(n_seeds: int = 120, n_steps: int = 56) -> dict:
    """
    Exact discrete-clamped rule censoring verification of Theorem T4 across
    eps_probe in {0.00, 0.10, 0.20, 0.30} for:
      - abrupt_drift (axes 2, 4, 5 flip at t=20)
      - lexicographic_contextual (stationary control, beta=3.0)
      - noisy_owner (stationary noisy control, beta=0.9)
    Also evaluates locked-axes-only accuracy (strictly zero-propensity axes) vs all 3 flipped axes.
    """
    personas = build_personas()
    d = len(FEATURE_NAMES)
    eps_grid = [0.0, 0.10, 0.20, 0.30]
    out = {}

    for pname in ("abrupt_drift", "lexicographic_contextual", "noisy_owner"):
        persona = personas[pname]
        res_p = {}
        for eps in eps_grid:
            sub_t18, sub_t36, sub_t56 = [], [], []
            locked_t36, locked_t56 = [], []
            all_t18, all_t56 = [], []
            any_alarm, det_flipped = [], []
            n_locked_flipped = []

            for seed in range(n_seeds):
                # Common Random Numbers across eps_grid per seed!
                rng = np.random.default_rng(40000 + seed * 19)
                pool = sample_design_pool(160, rng)
                test_pool = sample_design_pool(120, rng)
                test_pairs = [
                    (test_pool[a], test_pool[b], OCCASIONS[i % 3])
                    for i in range(120)
                    for a, b in [rng.choice(len(test_pool), 2, replace=False)]
                ]
                prng = np.random.default_rng(45000 + seed * 23 + int(eps * 100))
                learner = ExactDiscreteCensoredFHLCP(d, eps_probe=eps, axis_cusum_h=3.6, axis_cusum_k=0.45)
                locked_at_18: Tuple[int, ...] = ()

                for t in range(1, n_steps + 1):
                    occ = OCCASIONS[(t - 1) % 3]
                    xa, xb = learner.select_pair_discrete_clamped(pool, occ, prng)
                    y, attr_picks = persona.sample_mixed_pick(xa, xb, occ, t, prng, p_mixed_emit=0.35)
                    learner.update(xa, xb, y, occ, attr_picks)

                    if t == 18:
                        locked_at_18 = tuple(k for k in (2, 4, 5) if k in learner.locked_rules)
                        n_locked_flipped.append(len(locked_at_18))
                        sub_t18.append(eval_flipped_subspace_acc(learner, persona, np.random.default_rng(100 + seed), t))
                        all_t18.append(evaluate_oos_accuracy(learner, persona, test_pairs, t))
                    elif t == 36:
                        sub_t36.append(eval_flipped_subspace_acc(learner, persona, np.random.default_rng(200 + seed), t))
                        if locked_at_18:
                            locked_t36.append(eval_flipped_subspace_acc(learner, persona, np.random.default_rng(250 + seed), t, locked_at_18))
                    elif t == 56:
                        sub_t56.append(eval_flipped_subspace_acc(learner, persona, np.random.default_rng(300 + seed), t))
                        all_t56.append(evaluate_oos_accuracy(learner, persona, test_pairs, t))
                        if locked_at_18:
                            locked_t56.append(eval_flipped_subspace_acc(learner, persona, np.random.default_rng(350 + seed), t, locked_at_18))

                any_alarm.append(1 if len(learner.drift_alarms) > 0 else 0)
                n_det = sum(1 for k in (2, 4, 5) if any(a >= 20 for a in learner.axis_alarms[k]))
                det_flipped.append(n_det / 3.0)

            res_p[f"eps_{eps:.2f}"] = {
                "pre_drift_t18": summarize_bounded(sub_t18),
                "post16_t36": summarize_bounded(sub_t36),
                "post36_t56": summarize_bounded(sub_t56),
                "strictly_locked_post16_t36": summarize_bounded(locked_t36) if locked_t36 else None,
                "strictly_locked_post36_t56": summarize_bounded(locked_t56) if locked_t56 else None,
                "mean_flipped_axes_locked_at_t18": round(float(np.mean(n_locked_flipped)), 3),
                "overall_acc_t18": summarize_bounded(all_t18),
                "overall_acc_t56": summarize_bounded(all_t56),
                "any_alarm_rate": round(float(np.mean(any_alarm)), 4),
                "any_alarm_wilson95": [round(x, 4) for x in wilson_ci(np.asarray(any_alarm, dtype=float))[1:]],
                "frac_flipped_axes_detected": round(float(np.mean(det_flipped)), 4),
            }
        out[pname] = res_p
    return out


# =============================================================================
# 4B: Sensitivity Sweep on Mixed-Pick Cognitive Effort Cost c_mixed in {1.0, 1.5, 2.0, 2.5}
# =============================================================================
def run_track_4b_cost_sensitivity(n_seeds: int = 120, budget: float = 36.0) -> dict:
    persona = build_personas()["lexicographic_contextual"]
    d = len(FEATURE_NAMES)
    costs = [1.0, 1.5, 2.0, 2.5]
    out = {}

    bin_eff, bin_acc16 = [], []
    mix_eff = {c: [] for c in costs}
    mix_acc16 = {c: [] for c in costs}

    for seed in range(n_seeds):
        rng = np.random.default_rng(60000 + seed)
        pool = sample_design_pool(160, rng)
        test_pool = sample_design_pool(120, rng)
        test_pairs = [
            (test_pool[a], test_pool[b], OCCASIONS[i % 3])
            for i in range(120)
            for a, b in [rng.choice(len(test_pool), 2, replace=False)]
        ]

        # Binary baseline (zero-oracle learned veto)
        lb = FHLCPLearner(d, use_mixed_picks=False, use_drift_defense=False, veto_mode="learned")
        eff_b = 0.0
        r85_b = budget + 1.0
        a16_b = math.nan
        lrng = np.random.default_rng(61000 + seed)
        for t in range(36):
            occ = OCCASIONS[t % 3]
            xa, xb = lb.select_pair(pool, occ, lrng)
            y, _ = persona.sample_mixed_pick(xa, xb, occ, t, lrng, p_mixed_emit=0.35)
            lb.update(xa, xb, y, occ, [])
            eff_b += 1.0
            acc = evaluate_oos_accuracy(lb, persona, test_pairs, t)
            if r85_b > budget and acc >= 0.85:
                r85_b = eff_b
            if t == 15:
                a16_b = acc
        bin_eff.append(r85_b)
        bin_acc16.append(a16_b)

        # Single mixed trajectory (zero-oracle learned veto, realistic p_mixed_emit=0.35)
        lm = FHLCPLearner(d, use_mixed_picks=True, use_drift_defense=False, veto_mode="learned")
        mrng = np.random.default_rng(62000 + seed)
        step_is_mixed, step_accs = [], []
        for t in range(36):
            occ = OCCASIONS[t % 3]
            xa, xb = lm.select_pair(pool, occ, mrng)
            y, ap = persona.sample_mixed_pick(xa, xb, occ, t, mrng, p_mixed_emit=0.35)
            lm.update(xa, xb, y, occ, ap)
            step_is_mixed.append(len(ap) > 0)
            step_accs.append(evaluate_oos_accuracy(lm, persona, test_pairs, t))

        for c in costs:
            cum_eff = np.cumsum([c if is_m else 1.0 for is_m in step_is_mixed])
            hit = np.where(np.array(step_accs) >= 0.85)[0]
            mix_eff[c].append(float(cum_eff[hit[0]]) if (len(hit) > 0 and cum_eff[hit[0]] <= budget) else budget + 1.0)
            idx16 = int(np.searchsorted(cum_eff, 16.0))
            idx16 = min(idx16, len(step_accs) - 1)
            mix_acc16[c].append(step_accs[idx16])

    out["binary_only_cost_1.0"] = {
        "effort_to_85_survival": summarize_survival_effort(bin_eff, budget),
        "acc_at_effort_16": summarize_bounded(bin_acc16),
    }
    for c in costs:
        out[f"mixed_cost_{c:.1f}"] = {
            "effort_to_85_survival": summarize_survival_effort(mix_eff[c], budget),
            "acc_at_effort_16": summarize_bounded(mix_acc16[c]),
        }
    return out


# =============================================================================
# 4C: Cross-Fitted Student-t PPI++ vs Wilson Across 3 Judge Correlation Regimes
# =============================================================================
def run_track_4c_student_t_ppipp(n_sims: int = 2000, seed: int = 42) -> dict:
    """
    Evaluates true 4-fold cross-fitted Student-t PPI++ vs naive LLM vs Wilson human-only CI
    across THREE explicit judge-human correlation regimes:
      1. weakly_aligned_biased_judge (Corr(Y, f) ~ +0.24, strong verbosity bias)
      2. strongly_aligned_biased_judge (Corr(Y, f) ~ +0.72, strong constant shift bias)
      3. true_sign_flipped_judge (Corr(Y, f) ~ -0.45, anti-correlated slop judge)
    Pinpoints BOTH valid coverage restoration AND the exact correlation regime where PPI++
    narrows confidence intervals over Wilson human-only bounds.
    """
    rng = np.random.default_rng(seed)
    regimes = {
        "weakly_aligned_biased_judge": {"a_q": 1.2, "a_z": -0.15, "b_q": 1.1, "b_z": 1.2, "b0": 0.40, "sigma_e": 0.9},
        "strongly_aligned_biased_judge": {"a_q": 3.0, "a_z": -0.10, "b_q": 3.0, "b_z": 0.15, "b0": 1.15, "sigma_e": 0.35},
        "true_sign_flipped_judge": {"a_q": 1.4, "a_z": -0.80, "b_q": -1.6, "b_z": 1.2, "b0": 0.55, "sigma_e": 0.7},
    }
    out = {}
    N_llm = 100

    for rname, p in regimes.items():
        q_big = rng.normal(0.0, 1.0, size=200000)
        z_big = rng.normal(0.5, 0.8, size=200000)
        e_big = rng.normal(0.0, p["sigma_e"], size=200000)
        py_big = 1.0 / (1.0 + np.exp(-(p["a_q"] * q_big + p["a_z"] * z_big)))
        y_big = rng.binomial(1, py_big)
        f_big = 1.0 / (1.0 + np.exp(-(p["b_q"] * q_big + p["b_z"] * z_big + p["b0"] + e_big)))
        theta_star = float(np.mean(py_big))
        pop_corr = float(np.corrcoef(y_big, f_big)[0, 1])

        r_out = {
            "true_human_winrate": round(theta_star, 4),
            "biased_llm_winrate": round(float(np.mean(f_big)), 4),
            "pop_corr_y_f": round(pop_corr, 4),
        }

        for n_h in (12, 16, 24):
            cov_llm = cov_wilson = cov_ppi_cf = 0
            w_wilson, w_ppi_cf, lams = [], [], []
            for _ in range(n_sims):
                q_c = rng.normal(0.0, 1.0, size=n_h)
                z_c = rng.normal(0.5, 0.8, size=n_h)
                y_c = rng.binomial(1, 1.0 / (1.0 + np.exp(-(p["a_q"] * q_c + p["a_z"] * z_c))))
                f_c = 1.0 / (1.0 + np.exp(-(p["b_q"] * q_c + p["b_z"] * z_c + p["b0"] + rng.normal(0.0, p["sigma_e"], size=n_h))))

                q_u = rng.normal(0.0, 1.0, size=N_llm)
                z_u = rng.normal(0.5, 0.8, size=N_llm)
                f_u = 1.0 / (1.0 + np.exp(-(p["b_q"] * q_u + p["b_z"] * z_u + p["b0"] + rng.normal(0.0, p["sigma_e"], size=N_llm))))

                # Naive biased LLM CI
                m_l = float(np.mean(f_u))
                se_l = math.sqrt(max(1e-9, float(np.var(f_u, ddof=1)) / N_llm))
                cov_llm += int((m_l - 1.96 * se_l) <= theta_star <= (m_l + 1.96 * se_l))

                # Exact Wilson human-only CI
                _, lo_w, hi_w = wilson_ci(y_c)
                cov_wilson += int(lo_w <= theta_star <= hi_w)
                w_wilson.append(hi_w - lo_w)

                # True 4-fold cross-fitted Student-t PPI++
                th_p, lo_p, hi_p, lam_bar = ppi_plusplus_crossfit_ci(y_c, f_c, f_u, n_folds=4)
                cov_ppi_cf += int(lo_p <= theta_star <= hi_p)
                w_ppi_cf.append(hi_p - lo_p)
                lams.append(lam_bar)

            r_out[f"n_human_{n_h}"] = {
                "naive_llm_cov": round(cov_llm / n_sims, 4),
                "human_wilson_cov": round(cov_wilson / n_sims, 4),
                "ppi_pp_crossfit_t_cov": round(cov_ppi_cf / n_sims, 4),
                "human_wilson_width": round(float(np.mean(w_wilson)), 4),
                "ppi_pp_crossfit_t_width": round(float(np.mean(w_ppi_cf)), 4),
                "width_change_vs_wilson_pct": round((float(np.mean(w_ppi_cf)) / float(np.mean(w_wilson)) - 1.0) * 100.0, 2),
                "mean_crossfit_lam_star": round(float(np.mean(lams)), 4),
            }
        out[rname] = r_out
    return out


if __name__ == "__main__":
    root_dir = Path(__file__).resolve().parent.parent
    parser = argparse.ArgumentParser(description="Run Round 4 v2.1 exact discrete censoring, cost sensitivity, and cross-fitted PPI++.")
    parser.add_argument("--output-dir", type=Path, default=root_dir / "data", help="Directory to write Round 4 outputs.")
    parser.add_argument("--n-seeds", type=int, default=120, help="Number of seeds for Track 4A/4B.")
    args = parser.parse_args()
    OUT_DIR = args.output_dir
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    t0 = time.time()
    r4c = run_track_4c_student_t_ppipp(n_sims=2000, seed=42)
    print(f"[4C] 3-Regime Cross-Fitted Student-t PPI++ finished in {time.time()-t0:.1f}s")
    for rname, rd in r4c.items():
        print(f"  {rname} (r={rd['pop_corr_y_f']:+.3f}):")
        for nh in (12, 16, 24):
            e = rd[f"n_human_{nh}"]
            print(
                f"    n={nh}: llm={e['naive_llm_cov']*100:4.1f}% | wilson={e['human_wilson_cov']*100:4.1f}% (w={e['human_wilson_width']:.3f}) "
                f"| ppi++={e['ppi_pp_crossfit_t_cov']*100:4.1f}% (w={e['ppi_pp_crossfit_t_width']:.3f}, {e['width_change_vs_wilson_pct']:+.1f}%, lam={e['mean_crossfit_lam_star']:.3f})"
            )

    t1 = time.time()
    r4b = run_track_4b_cost_sensitivity(n_seeds=args.n_seeds, budget=36.0)
    print(f"\n[4B] Mixed-pick cost sensitivity (zero-oracle learned veto) finished in {time.time()-t1:.1f}s")
    for k, v in r4b.items():
        s = v["effort_to_85_survival"]
        print(f"  {k:22s}: reach={s['pct_reaching']*100:5.1f}% | med={s['median_display']:>5s} | RMST={s['rmst_truncated_at_budget']:.2f} | acc@16={v['acc_at_effort_16']['mean']*100:.1f}%")

    t2 = time.time()
    r4a = run_track_4a_exact_discrete_censoring(n_seeds=args.n_seeds, n_steps=56)
    print(f"\n[4A] Exact discrete-clamped rule censoring finished in {time.time()-t2:.1f}s")
    for pname, pd_map in r4a.items():
        print(f"  Persona: {pname}")
        for ek, ed in pd_map.items():
            lk36 = ed["strictly_locked_post16_t36"]["mean"] * 100 if ed["strictly_locked_post16_t36"] else 0.0
            lk56 = ed["strictly_locked_post36_t56"]["mean"] * 100 if ed["strictly_locked_post36_t56"] else 0.0
            print(
                f"    {ek}: pre={ed['pre_drift_t18']['mean']*100:5.1f}% | post16={ed['post16_t36']['mean']*100:5.1f}% (locked={lk36:5.1f}%) "
                f"| post36={ed['post36_t56']['mean']*100:5.1f}% (locked={lk56:5.1f}%) | alarm={ed['any_alarm_rate']*100:5.1f}% | det={ed['frac_flipped_axes_detected']*100:5.1f}%"
            )

    # Write BOTH consolidated Round 4 JSON AND dedicated track4a_exact_discrete_censoring.json
    (OUT_DIR / "round4_convergence_results.json").write_text(json.dumps({
        "track4a_exact_discrete_censoring": r4a,
        "track4b_cost_sensitivity": r4b,
        "track4c_student_t_ppipp": r4c,
    }, indent=2))

    # Maintain clean schema in track4a_exact_discrete_censoring.json
    (OUT_DIR / "track4a_exact_discrete_censoring.json").write_text(json.dumps({
        "exact_discrete_clamped_abrupt_drift": r4a["abrupt_drift"],
        "stationary_control_lexicographic": r4a["lexicographic_contextual"],
        "stationary_control_noisy_owner": r4a["noisy_owner"],
    }, indent=2))
    print("\nALL ROUND 4 v2.1 COMPLETE")

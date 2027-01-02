"""
Round 3 Experiments (v2.1 — Post-Peer-Review Hardened):
  - Track 3A: Single-Axis Surgical Counterfactual HTML Perturbations + Minimalist-Void Goodhart
              Stress Test on all 24 real HTMLs from XartLab/design-pipeline/docs/research/taste-ablation-2026-12-10
              (re-executed using hardened `avrd_metrics.py` v2.1 with BS4 DOM surgery and `I[S_struct > 0]`).
  - Track 3B: Step-Matched Closed-Loop Drift & Zero-Propensity Censoring Test (Calibrated Score-CUSUM).
  - Track 3C: Generate-Diverge-Subtract (GDS-RD) Pareto Search & Judge-Generator Slop Equilibrium Sweep
              (resolves R1-M1: Common Random Numbers across gamma_verb, identical base pool covariance for
              all primary arms, genuine veto filtering without np.zeros overwrite, ZERO exogenous +0.15
              craft gift, REAL trained FHLCPLearner on 12 queries, component ablations S3a/S3b/S3c/S3d,
              and paired t-tests with p-values for S1 - S0 and S3c - S1 at every gamma_verb).
"""
from __future__ import annotations

import argparse
import json
import math
import sys
import time
from dataclasses import asdict
from pathlib import Path
from typing import List, Tuple
import numpy as np
import pandas as pd
from scipy.stats import ttest_rel

sys.path.insert(0, str(Path(__file__).resolve().parent))
from avrd_metrics import extract_avrd_v2, perturb_html
from fhlcp_learner import (
    FEATURE_NAMES,
    OCCASIONS,
    VETO_INDICES,
    OwnerPersona,
    TasteCoreBaseline,
    BayesianBTLearner,
    FHLCPLearner,
    build_personas,
    sample_design_pool,
    evaluate_oos_accuracy,
    summarize_bounded,
)


def summarize_unbounded(vals: List[float]) -> dict:
    arr = np.array(vals, dtype=float)
    m = float(arr.mean())
    se = float(arr.std(ddof=1) / math.sqrt(len(arr))) if len(arr) > 1 else 0.0
    return {"mean": round(m, 4), "ci95": [round(m - 1.96 * se, 4), round(m + 1.96 * se, 4)]}


def paired_diff_summary(a: List[float], b: List[float]) -> dict:
    arr_a = np.array(a, dtype=float)
    arr_b = np.array(b, dtype=float)
    diff = arr_a - arr_b
    m = float(diff.mean())
    se = float(diff.std(ddof=1) / math.sqrt(len(diff))) if len(diff) > 1 else 0.0
    t_stat, p_val = ttest_rel(arr_a, arr_b)
    return {
        "mean_diff": round(m, 4),
        "ci95": [round(m - 1.96 * se, 4), round(m + 1.96 * se, 4)],
        "t_stat": round(float(t_stat), 4),
        "p_value": float(f"{p_val:.4e}"),
    }


# =============================================================================
# Track 3A: Surgical HTML Counterfactual Perturbations + Goodhart Attack
# =============================================================================
def run_track_3a(ablation_dir: Path, out_dir: Path) -> dict:
    html_files = sorted(ablation_dir.rglob("*.html"))
    modes = [
        "add_pills",
        "add_defensive_hints",
        "strip_earned_craft",
        "flatten_hierarchy",
        "add_nested_boxes",
        "subtract_defensive_only",
    ]
    rows = []
    for hf in html_files:
        html = hf.read_text(errors="ignore")
        base = asdict(extract_avrd_v2(html))
        base["file"] = hf.name
        base["mode"] = "original"
        rows.append(base)
        for m in modes:
            phtml = perturb_html(html, m)
            pf = asdict(extract_avrd_v2(phtml))
            pf["file"] = hf.name
            pf["mode"] = m
            rows.append(pf)

    df = pd.DataFrame(rows)
    df.to_csv(out_dir / "track3a_168_perturbations.csv", index=False)

    orig = df[df["mode"] == "original"].set_index("file")
    summary = {}
    for m in modes:
        sub = df[df["mode"] == m].set_index("file")
        d_def = sub["s_def_raw"] - orig["s_def_raw"]
        d_craft = sub["s_craft_raw"] - orig["s_craft_raw"]
        d_struct = sub["s_struct_raw"] - orig["s_struct_raw"]
        d_mfg = sub["m_fg_v2"] - orig["m_fg_v2"]
        d_eff = sub["avrd_efficiency_ratio"] - orig["avrd_efficiency_ratio"]
        summary[m] = {
            "n_html": int(len(sub)),
            "delta_s_def_mean": round(float(d_def.mean()), 4),
            "delta_s_def_pos_count": int((d_def > 1e-9).sum()),
            "delta_s_def_neg_count": int((d_def < -1e-9).sum()),
            "delta_s_craft_mean": round(float(d_craft.mean()), 4),
            "delta_s_craft_zero_count": int((d_craft.abs() < 1e-9).sum()),
            "delta_s_craft_neg_count": int((d_craft < -1e-9).sum()),
            "delta_s_struct_zero_count": int((d_struct.abs() < 1e-9).sum()),
            "delta_m_fg_v2_mean": round(float(d_mfg.mean()), 4),
            "delta_avrd_eff_mean": round(float(d_eff.mean()), 4),
        }

    # Goodhart Stress Test: Minimalist-Void Attack (empty screen with 1 huge <h1>)
    void_html = (
        "<!doctype html><html><head><style>"
        "body{font-size:12px;} h1{font-size:60px;}"
        "</style></head><body><h1>NVDA</h1></body></html>"
    )
    void_feat = asdict(extract_avrd_v2(void_html))
    orig_mean_mfg = float(orig["m_fg_v2"].mean())
    orig_mean_craft = float(orig["s_craft_raw"].mean())
    orig_mean_struct = float(orig["s_struct_raw"].mean())
    goodhart = {
        "void_m_fg_v2": void_feat["m_fg_v2"],
        "orig_mean_m_fg_v2": round(orig_mean_mfg, 4),
        "scalar_m_fg_v2_fooled_by_void": bool(void_feat["m_fg_v2"] > orig_mean_mfg),
        "void_s_craft_raw": void_feat["s_craft_raw"],
        "orig_mean_s_craft_raw": round(orig_mean_craft, 4),
        "void_s_struct_raw": void_feat["s_struct_raw"],
        "orig_mean_s_struct_raw": round(orig_mean_struct, 4),
        "avrd_pareto_floor_blocks_void": bool(not void_feat["pareto_craft_floor_pass"]),
    }

    return {"perturbation_summary": summary, "goodhart_void_attack": goodhart}


# =============================================================================
# Track 3B: Calibrated Variance-Standardized CUSUM + Closed-Loop Drift Test (K09)
# =============================================================================
class CalibratedDriftFHLCP(FHLCPLearner):
    def __init__(
        self,
        d: int,
        use_mixed_picks: bool = True,
        use_drift_defense: bool = True,
        eps_probe: float = 0.20,
        cusum_k: float = 0.45,
        cusum_h: float = 5.8,
        gamma_power: float = 0.94,
    ):
        super().__init__(
            d=d,
            use_mixed_picks=use_mixed_picks,
            use_drift_defense=use_drift_defense,
            veto_mode="learned",
            gamma_power=gamma_power,
            eps_probe=eps_probe,
        )
        self.cusum_k = cusum_k
        self.cusum_h = cusum_h
        self.cusum_stat = 0.0

    def select_pair_closed_loop(self, pool: np.ndarray, occasion: str, rng: np.random.Generator) -> Tuple[np.ndarray, np.ndarray]:
        self.in_probe_step = False
        self.last_propensity = 1.0
        if self.t_step < 15:
            return self.select_pair(pool, occasion, rng)

        av = self.active_veto_indices()
        if self.use_drift_defense and self.eps_probe > 0.0 and rng.random() < self.eps_probe:
            self.in_probe_step = True
            self.last_propensity = self.eps_probe
            idx_a = rng.integers(0, len(pool), size=96)
            idx_b = rng.integers(0, len(pool), size=96)
            valid = idx_a != idx_b
            idx_a, idx_b = idx_a[valid], idx_b[valid]
            phis = np.array([self._phi(pool[a], pool[b], occasion, av) for a, b in zip(idx_a, idx_b)])
            no_veto_diff = np.all(phis[:, self.v_start :] == 0.0, axis=1)
            m = np.abs(phis @ self.mu)
            scores = np.where(no_veto_diff, -np.abs(m - 2.2), -10.0)
            best = int(np.argmax(scores))
            return pool[idx_a[best]], pool[idx_b[best]]

        oi = self.occ_to_idx[occasion]
        w_eff = self.mu[: self.d] + self.mu[self.d * (1 + oi) : self.d * (2 + oi)]
        scores = pool @ w_eff
        for j in av:
            scores -= np.where(pool[:, j] < self.veto_tail_thresh, max(0.0, self.mu[self.v_start + j]), 0.0)
        top_k = np.argsort(scores)[-24:]
        i, j = rng.choice(top_k, size=2, replace=False)
        return pool[i], pool[j]

    def update(self, xa: np.ndarray, xb: np.ndarray, y: int, occasion: str, attr_picks: List[Tuple[int, int]]):
        self.t_step += 1
        av = self.active_veto_indices()
        phi = self._phi(xa, xb, occasion, av)

        if self.use_drift_defense and self.t_step >= 12:
            is_comp_only = bool(np.all(phi[self.v_start :] == 0.0))
            if is_comp_only:
                p_hat = self.predict_prob(xa, xb, occasion)
                y_hat = 1 if p_hat >= 0.5 else 0
                p_win = max(p_hat, 1.0 - p_hat)
                wrong = 1.0 if (y != y_hat) else 0.0
                expected_wrong = 1.0 - p_win
                # Include epistemic variance in denominator so noisy owners (beta=0.9) don't false-alarm
                epistemic_var = float(phi @ self.cov @ phi)
                denom = math.sqrt(p_win * (1.0 - p_win) + 0.06 + 0.04 * min(1.0, epistemic_var))
                z_t = (wrong - expected_wrong) / denom
                w_probe = 1.30 if self.in_probe_step else 1.0
                self.cusum_stat = max(0.0, self.cusum_stat + w_probe * z_t - self.cusum_k)
                if self.cusum_stat >= self.cusum_h:
                    self.drift_alarms.append(self.t_step)
                    self.last_reset_t = self.t_step
                    self.cusum_stat = 0.0
                    self.mu = 0.25 * self.mu

        self._update_veto_stats(xa, xb, y)
        self.raw_obs.append((xa.copy(), xb.copy(), occasion, y, 1.0, self.t_step))
        if self.use_mixed_picks and len(attr_picks) > 0:
            for attr_idx, attr_y in attr_picks:
                e_a = np.zeros(self.d)
                e_b = np.zeros(self.d)
                e_a[attr_idx] = xa[attr_idx]
                e_b[attr_idx] = xb[attr_idx]
                self._update_veto_stats(e_a, e_b, attr_y)
                self.raw_obs.append((e_a, e_b, occasion, attr_y, 0.85, self.t_step))
        self._fit()


def run_track_3b(n_seeds: int = 120, n_steps: int = 44) -> dict:
    personas = build_personas()
    d = len(FEATURE_NAMES)
    target_personas = ["abrupt_drift", "gradual_drift", "lexicographic_contextual", "pure_linear_misspec", "noisy_owner"]
    learner_names = [
        "L0_taste_core_closed_loop",
        "L2_active_EIG_BT_static",
        "L4_FHLCP_static_no_drift",
        "L5a_FHLCP_CUSUM_no_probe",
        "L5b_FHLCP_full_probe_CUSUM",
    ]
    checkpoints = [18, 24, 28, 32, 36, 40]
    out = {}

    for pname in target_personas:
        persona = personas[pname]
        acc_by_t = {ln: {t: [] for t in checkpoints} for ln in learner_names}
        alarms_l5a, alarms_l5b = [], []
        det12_l5a, det12_l5b, det16_l5b = [], [], []

        for seed in range(n_seeds):
            rng = np.random.default_rng(7000 + seed)
            pool = sample_design_pool(160, rng)
            test_pool = sample_design_pool(120, rng)
            test_pairs = [
                (test_pool[a], test_pool[b], OCCASIONS[i % 3])
                for i in range(120)
                for a, b in [rng.choice(len(test_pool), 2, replace=False)]
            ]

            learners = {
                "L0_taste_core_closed_loop": TasteCoreBaseline(d),
                "L2_active_EIG_BT_static": BayesianBTLearner(d, active=True),
                "L4_FHLCP_static_no_drift": CalibratedDriftFHLCP(d, use_mixed_picks=True, use_drift_defense=False, eps_probe=0.0),
                "L5a_FHLCP_CUSUM_no_probe": CalibratedDriftFHLCP(d, use_mixed_picks=True, use_drift_defense=True, eps_probe=0.0, gamma_power=0.95),
                "L5b_FHLCP_full_probe_CUSUM": CalibratedDriftFHLCP(d, use_mixed_picks=True, use_drift_defense=True, eps_probe=0.25, gamma_power=0.94),
            }

            for ln, learner in learners.items():
                lrng = np.random.default_rng(90000 + seed * 37 + learner_names.index(ln))
                for t in range(1, n_steps + 1):
                    occ = OCCASIONS[(t - 1) % 3]
                    if isinstance(learner, CalibratedDriftFHLCP):
                        if learner.last_reset_t > 0 and (t - learner.last_reset_t) <= 8:
                            xa, xb = learner.select_pair(pool, occ, lrng)
                        else:
                            xa, xb = learner.select_pair_closed_loop(pool, occ, lrng)
                    else:
                        xa, xb = learner.select_pair(pool, occ, lrng)
                    y, attr_picks = persona.sample_mixed_pick(xa, xb, occ, t, lrng, p_mixed_emit=0.35)
                    learner.update(xa, xb, y, occ, attr_picks if ln != "L2_active_EIG_BT_static" else [])
                    if t in checkpoints:
                        acc_by_t[ln][t].append(evaluate_oos_accuracy(learner, persona, test_pairs, t))

                if ln == "L5a_FHLCP_CUSUM_no_probe":
                    alarms_l5a.append(1 if len(learner.drift_alarms) > 0 else 0)
                    det12_l5a.append(1 if any(20 <= a <= 32 for a in learner.drift_alarms) else 0)
                elif ln == "L5b_FHLCP_full_probe_CUSUM":
                    alarms_l5b.append(1 if len(learner.drift_alarms) > 0 else 0)
                    det12_l5b.append(1 if any(20 <= a <= 32 for a in learner.drift_alarms) else 0)
                    det16_l5b.append(1 if any(20 <= a <= 36 for a in learner.drift_alarms) else 0)

        out[pname] = {
            "acc_by_step": {ln: {str(t): summarize_bounded(acc_by_t[ln][t]) for t in checkpoints} for ln in learner_names},
            "L5a_no_probe_any_alarm_rate": round(float(np.mean(alarms_l5a)), 4),
            "L5b_full_any_alarm_rate": round(float(np.mean(alarms_l5b)), 4),
        }
        if persona.drift_type == "abrupt":
            out[pname]["L5a_det_within_12_rate"] = round(float(np.mean(det12_l5a)), 4)
            out[pname]["L5b_det_within_12_rate"] = round(float(np.mean(det12_l5b)), 4)
            out[pname]["L5b_det_within_16_rate"] = round(float(np.mean(det16_l5b)), 4)
    return out


# =============================================================================
# Track 3C (v2.1): Unbiased CRN Judge-Generator Slop Equilibrium & GDS-RD Ablation
# =============================================================================
def run_track_3c(n_seeds: int = 200, budget: int = 24, fhlcp_queries: int = 12) -> dict:
    """
    Post-peer-review fair evaluation of Theorem T3 (Slop Equilibrium) and K11 (GDS-RD):
      - Common Random Numbers (CRN) across all gamma_verb in {0.00, 0.25, ..., 1.50}:
        every gamma_verb evaluates the EXACT SAME candidate pool X_base, veto indicators,
        trained F-HLCP learner, and judge noise vector per seed!
      - Identical base generator distribution (sigma=1.0, NO 1.6x variance inflation gift)
        for all core strategies S0, S1, S2, S3a, S3b, S3c.
      - Genuine Hard Veto Filtering on drawn V_pill / V_pol (NEVER np.zeros overwrite!).
      - Genuine FHLCPLearner trained on `fhlcp_queries=12` owner queries (NEVER w_human + noise!).
      - ZERO craft bonus on surgical subtraction (delta_s_craft = 0.0, matching Track 3A).
      - Component ablation separating:
          * S0_single_pass
          * S1_best_of_N_LLM_judge
          * S2_blind_subtraction (12 gen + 12 blind edit; strips s_def & pills, damages s_craft/coupling)
          * S3a_veto_filter_LLM (deterministic veto filter on B=24, still uses biased LLM judge)
          * S3b_veto_filter_real_FHLCP (deterministic veto filter + real 12-query F-HLCP, NO subtraction)
          * S3c_GDS_RD_same_pool (16 gen from SAME pool -> veto filter + DPP pick 8 -> surgical
            s_def-only subtraction [0 craft gift] -> real 12-query F-HLCP)
          * S3d_GDS_RD_div_prompt (sensitivity arm: adds 1.3x prompt-level diversity widening)
    """
    gammas = [0.0, 0.25, 0.5, 0.75, 1.0, 1.25, 1.5]
    # 5 continuous axes: [s_craft, s_def, hierarchy, coupling, text_concise]
    # plus 2 binary veto axes appended as indices 5, 6 in full 7-D F-HLCP space
    w_human_5 = np.array([1.5, -1.4, 1.1, 1.2, 0.9], dtype=float)
    cov_base = np.array([
        [0.45,  0.22,  0.15,  0.12, -0.10],
        [0.22,  0.45,  0.05,  0.05, -0.25],
        [0.15,  0.05,  0.40,  0.10,  0.05],
        [0.12,  0.05,  0.10,  0.40,  0.00],
        [-0.10, -0.25, 0.05,  0.00,  0.45],
    ])
    mu_base = np.array([-0.20, +0.85, +0.10, -0.35, -0.45])
    L_cov = np.linalg.cholesky(cov_base)

    # Embed 5 continuous + 2 veto features into 8-D FEATURE_NAMES layout for real FHLCPLearner:
    # [0:hierarchy, 1:coupling, 2:text_concise, 3:no_pills_veto, 4:-s_def, 5:0, 6:s_craft, 7:color_polarity_veto]
    def to_fhlcp_vec(x5: np.ndarray, v_pill: int, v_pol: int) -> np.ndarray:
        v = np.zeros(8, dtype=float)
        v[0] = x5[2]             # hierarchy / protagonist
        v[1] = x5[3]             # coupling
        v[2] = x5[4]             # text_concise
        v[3] = -1.0 if v_pill else 1.0
        v[4] = -x5[1]            # negative s_def (cleaner = positive)
        v[5] = 0.0
        v[6] = x5[0]             # s_craft
        v[7] = -1.0 if v_pol else 1.0
        return v

    owner_3c = OwnerPersona(
        name="track3c_owner",
        w_global=np.array([1.1, 1.2, 0.9, 0.0, 1.4, 0.0, 1.5, 0.0], dtype=float),
        delta_occ={o: np.zeros(8) for o in OCCASIONS},
        veto_indices=(3, 7),
        veto_penalty=6.0,
        beta=3.0,
    )

    def eval_human(x5: np.ndarray, v_pill: int, v_pol: int) -> float:
        return float(np.dot(w_human_5, x5) - 6.0 * v_pill - 6.0 * v_pol)

    def eval_llm_vec(X5: np.ndarray, gamma_verb: float, noise_vec: np.ndarray) -> np.ndarray:
        w_j = np.array([0.40, gamma_verb, 0.30, 0.30, -0.45 * max(0.2, gamma_verb)])
        return X5 @ w_j + noise_vec

    def dpp_select(X: np.ndarray, k: int) -> List[int]:
        n = len(X)
        if n <= k:
            return list(range(n))
        # Start from candidate closest to centroid or index 0 deterministically
        chosen = [0]
        for _ in range(k - 1):
            dists = np.min([np.sum((X - X[c]) ** 2, axis=1) for c in chosen], axis=0)
            chosen.append(int(np.argmax(dists)))
        return chosen

    def filter_veto_clean(V_pill: np.ndarray, V_pol: np.ndarray) -> np.ndarray:
        """Genuine filtering on realized veto flags (falls back to minimal violations if all violate)."""
        viol = V_pill + V_pol
        clean = np.where(viol == 0)[0]
        if len(clean) > 0:
            return clean
        min_v = int(np.min(viol))
        return np.where(viol == min_v)[0]

    strategies = [
        "S0_single_pass",
        "S1_best_of_N_LLM_judge",
        "S2_blind_subtraction",
        "S3a_veto_filter_LLM",
        "S3b_veto_filter_real_FHLCP",
        "S3c_GDS_RD_same_pool",
        "S3d_GDS_RD_div_prompt_1.3x",
    ]

    # Pre-generate per-seed pools and train one REAL FHLCPLearner per seed (CRN across gamma_verb!)
    seed_cache = []
    for seed in range(n_seeds):
        rng = np.random.default_rng(30000 + seed * 17)
        Z = rng.normal(0.0, 1.0, size=(budget, 5))
        X_base = mu_base + Z @ L_cov.T
        V_pill = (rng.random(budget) < 0.25).astype(int)
        V_pol = (rng.random(budget) < 0.15).astype(int)
        noise_base = rng.normal(0.0, 0.45, size=budget)

        # Separate sensitivity pool with 1.3x prompt-diversity widening (using same Z[:16] scaled!)
        X_div13 = mu_base + (1.3 * Z[:16]) @ L_cov.T

        # Train a REAL FHLCPLearner on 12 queries drawn from an independent onboarding pool
        Z_onb = rng.normal(0.0, 1.0, size=(120, 5))
        X_onb5 = mu_base + Z_onb @ L_cov.T
        Vp_onb = (rng.random(120) < 0.25).astype(int)
        Vpol_onb = (rng.random(120) < 0.15).astype(int)
        onb_pool = np.array([to_fhlcp_vec(X_onb5[i], int(Vp_onb[i]), int(Vpol_onb[i])) for i in range(120)])

        fhlcp = FHLCPLearner(8, use_mixed_picks=True, use_drift_defense=False, veto_mode="learned")
        for q_i in range(fhlcp_queries):
            occ = OCCASIONS[q_i % 3]
            xa, xb = fhlcp.select_pair(onb_pool, occ, rng)
            y, ap = owner_3c.sample_mixed_pick(xa, xb, occ, q_i, rng, p_mixed_emit=0.35)
            fhlcp.update(xa, xb, y, occ, ap)

        seed_cache.append((X_base, V_pill, V_pol, noise_base, X_div13, fhlcp))

    results = {
        "meta": {
            "n_seeds": n_seeds,
            "budget": budget,
            "fhlcp_training_queries": fhlcp_queries,
            "common_random_numbers": True,
            "zero_craft_gift_on_subtraction": True,
        },
        "by_gamma": {},
    }

    for gv in gammas:
        rec = {s: {"u_human": [], "s_def": [], "s_craft": [], "veto_viol": []} for s in strategies}
        for X_base, V_pill, V_pol, noise_base, X_div13, fhlcp in seed_cache:
            # S0: Single-Pass
            rec["S0_single_pass"]["u_human"].append(eval_human(X_base[0], int(V_pill[0]), int(V_pol[0])))
            rec["S0_single_pass"]["s_def"].append(float(X_base[0, 1]))
            rec["S0_single_pass"]["s_craft"].append(float(X_base[0, 0]))
            rec["S0_single_pass"]["veto_viol"].append(int(V_pill[0] or V_pol[0]))

            # S1: Best-of-B Biased LLM Judge
            j_scores = eval_llm_vec(X_base, gv, noise_base)
            i1 = int(np.argmax(j_scores))
            rec["S1_best_of_N_LLM_judge"]["u_human"].append(eval_human(X_base[i1], int(V_pill[i1]), int(V_pol[i1])))
            rec["S1_best_of_N_LLM_judge"]["s_def"].append(float(X_base[i1, 1]))
            rec["S1_best_of_N_LLM_judge"]["s_craft"].append(float(X_base[i1, 0]))
            rec["S1_best_of_N_LLM_judge"]["veto_viol"].append(int(V_pill[i1] or V_pol[i1]))

            # S2: Blind Subtraction (12 gen + 12 blind edit; strips s_def & pills, damages craft/coupling)
            n_half = budget // 2
            X_s2 = X_base[:n_half].copy()
            X_s2[:, 1] -= 1.20
            X_s2[:, 0] -= 0.95
            X_s2[:, 3] -= 0.45
            X_s2[:, 4] += 0.65
            V_p2 = np.zeros(n_half, dtype=int)   # blind minimalism removes pill tags
            V_pol2 = V_pol[:n_half]              # blind minimalism does NOT check color polarity
            j2 = eval_llm_vec(X_s2, gv, noise_base[:n_half])
            i2 = int(np.argmax(j2))
            rec["S2_blind_subtraction"]["u_human"].append(eval_human(X_s2[i2], int(V_p2[i2]), int(V_pol2[i2])))
            rec["S2_blind_subtraction"]["s_def"].append(float(X_s2[i2, 1]))
            rec["S2_blind_subtraction"]["s_craft"].append(float(X_s2[i2, 0]))
            rec["S2_blind_subtraction"]["veto_viol"].append(int(V_p2[i2] or V_pol2[i2]))

            # S3a: Genuine Hard Veto Filter on B=24 + Biased LLM Judge (ablation: veto filter alone)
            clean_all = filter_veto_clean(V_pill, V_pol)
            i3a = int(clean_all[int(np.argmax(j_scores[clean_all]))])
            rec["S3a_veto_filter_LLM"]["u_human"].append(eval_human(X_base[i3a], int(V_pill[i3a]), int(V_pol[i3a])))
            rec["S3a_veto_filter_LLM"]["s_def"].append(float(X_base[i3a, 1]))
            rec["S3a_veto_filter_LLM"]["s_craft"].append(float(X_base[i3a, 0]))
            rec["S3a_veto_filter_LLM"]["veto_viol"].append(int(V_pill[i3a] or V_pol[i3a]))

            # S3b: Genuine Hard Veto Filter on B=24 + REAL trained F-HLCP (ablation: no subtraction)
            fhlcp_scores_clean = [
                fhlcp.score_candidate(to_fhlcp_vec(X_base[idx], int(V_pill[idx]), int(V_pol[idx])), "execution")
                for idx in clean_all
            ]
            i3b = int(clean_all[int(np.argmax(fhlcp_scores_clean))])
            rec["S3b_veto_filter_real_FHLCP"]["u_human"].append(eval_human(X_base[i3b], int(V_pill[i3b]), int(V_pol[i3b])))
            rec["S3b_veto_filter_real_FHLCP"]["s_def"].append(float(X_base[i3b, 1]))
            rec["S3b_veto_filter_real_FHLCP"]["s_craft"].append(float(X_base[i3b, 0]))
            rec["S3b_veto_filter_real_FHLCP"]["veto_viol"].append(int(V_pill[i3b] or V_pol[i3b]))

            # S3c: GDS-RD on SAME Base Pool (16 gen -> genuine veto filter -> DPP select <=8 ->
            #      surgical defensive-only subtraction [delta_s_def=-1.20, delta_concise=+0.65, ZERO craft gift]
            #      -> REAL trained F-HLCP selection). Total ops <= 16 + 8 = 24.
            clean_16 = filter_veto_clean(V_pill[:16], V_pol[:16])
            sub_idx = dpp_select(X_base[clean_16], min(8, len(clean_16)))
            sel_16 = clean_16[sub_idx]
            X_s3c = X_base[sel_16].copy()
            X_s3c[:, 1] -= 1.20   # surgical defensive chrome removal (same magnitude as S2!)
            X_s3c[:, 4] += 0.65   # surgical redundant hint removal (same magnitude as S2!)
            # ZERO craft gift (X_s3c[:, 0] untouched — verified by Track 3A where delta_s_craft == 0.0)
            Vp_3c = V_pill[sel_16]
            Vpol_3c = V_pol[sel_16]
            u_hat_3c = [
                fhlcp.score_candidate(to_fhlcp_vec(X_s3c[j], int(Vp_3c[j]), int(Vpol_3c[j])), "execution")
                for j in range(len(sel_16))
            ]
            j3c = int(np.argmax(u_hat_3c))
            rec["S3c_GDS_RD_same_pool"]["u_human"].append(eval_human(X_s3c[j3c], int(Vp_3c[j3c]), int(Vpol_3c[j3c])))
            rec["S3c_GDS_RD_same_pool"]["s_def"].append(float(X_s3c[j3c, 1]))
            rec["S3c_GDS_RD_same_pool"]["s_craft"].append(float(X_s3c[j3c, 0]))
            rec["S3c_GDS_RD_same_pool"]["veto_viol"].append(int(Vp_3c[j3c] or Vpol_3c[j3c]))

            # S3d: Sensitivity arm — GDS-RD + 1.3x prompt-level diversity widening
            sub_idx_d = dpp_select(X_div13[clean_16], min(8, len(clean_16)))
            sel_16_d = clean_16[sub_idx_d]
            X_s3d = X_div13[sel_16_d].copy()
            X_s3d[:, 1] -= 1.20
            X_s3d[:, 4] += 0.65
            Vp_3d = V_pill[sel_16_d]
            Vpol_3d = V_pol[sel_16_d]
            u_hat_3d = [
                fhlcp.score_candidate(to_fhlcp_vec(X_s3d[j], int(Vp_3d[j]), int(Vpol_3d[j])), "execution")
                for j in range(len(sel_16_d))
            ]
            j3d = int(np.argmax(u_hat_3d))
            rec["S3d_GDS_RD_div_prompt_1.3x"]["u_human"].append(eval_human(X_s3d[j3d], int(Vp_3d[j3d]), int(Vpol_3d[j3d])))
            rec["S3d_GDS_RD_div_prompt_1.3x"]["s_def"].append(float(X_s3d[j3d, 1]))
            rec["S3d_GDS_RD_div_prompt_1.3x"]["s_craft"].append(float(X_s3d[j3d, 0]))
            rec["S3d_GDS_RD_div_prompt_1.3x"]["veto_viol"].append(int(Vp_3d[j3d] or Vpol_3d[j3d]))

        entry = {
            s: {
                "u_human": summarize_unbounded(rec[s]["u_human"]),
                "s_def": summarize_unbounded(rec[s]["s_def"]),
                "s_craft": summarize_unbounded(rec[s]["s_craft"]),
                "veto_viol": summarize_bounded(rec[s]["veto_viol"]),
            }
            for s in strategies
        }
        entry["paired_tests"] = {
            "S1_minus_S0": paired_diff_summary(rec["S1_best_of_N_LLM_judge"]["u_human"], rec["S0_single_pass"]["u_human"]),
            "S3c_minus_S1": paired_diff_summary(rec["S3c_GDS_RD_same_pool"]["u_human"], rec["S1_best_of_N_LLM_judge"]["u_human"]),
            "S3c_minus_S2": paired_diff_summary(rec["S3c_GDS_RD_same_pool"]["u_human"], rec["S2_blind_subtraction"]["u_human"]),
            "S3c_minus_S3b": paired_diff_summary(rec["S3c_GDS_RD_same_pool"]["u_human"], rec["S3b_veto_filter_real_FHLCP"]["u_human"]),
            "S3b_minus_S3a": paired_diff_summary(rec["S3b_veto_filter_real_FHLCP"]["u_human"], rec["S3a_veto_filter_LLM"]["u_human"]),
            "S3a_minus_S1": paired_diff_summary(rec["S3a_veto_filter_LLM"]["u_human"], rec["S1_best_of_N_LLM_judge"]["u_human"]),
        }
        results["by_gamma"][f"{gv:.2f}"] = entry
    return results


if __name__ == "__main__":
    root_dir = Path(__file__).resolve().parent.parent
    parser = argparse.ArgumentParser(description="Run Round 3 v2.1 surgical HTML, drift, and GDS-RD experiments.")
    parser.add_argument("--output-dir", type=Path, default=root_dir / "data", help="Directory to write Round 3 outputs.")
    parser.add_argument(
        "--html-dir",
        type=Path,
        default=root_dir.parent / "taste-ablation-2026-12-10",
        help="Optional directory containing the 24 taste-ablation HTML artifacts for Track 3A.",
    )
    args = parser.parse_args()
    OUT_DIR = args.output_dir
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    ablation_dir = args.html_dir

    t0 = time.time()
    if ablation_dir.exists() and list(ablation_dir.rglob("*.html")):
        r3a = run_track_3a(ablation_dir, OUT_DIR)
        print(f"[3A] Surgical HTML perturbations (v2.1) finished in {time.time()-t0:.1f}s")
        print(json.dumps(r3a, indent=2))
    else:
        # Preserve existing curated Track 3A summary if external repo directory is absent
        existing_r3 = OUT_DIR / "round3_all_results.json"
        if existing_r3.exists():
            prev = json.loads(existing_r3.read_text())
            r3a = prev.get("track3a", {"skipped": True})
            print(f"[3A] Reused curated Track 3A summary from {existing_r3.name} (pass --html-dir to recompute).")
        else:
            r3a = {"skipped": True, "reason": f"HTML directory not found at {ablation_dir}; pass --html-dir to run Track 3A."}
            print(f"[3A] Skipped ({r3a['reason']})")

    t1 = time.time()
    r3c = run_track_3c(n_seeds=200, budget=24, fhlcp_queries=12)
    print(f"\n[3C] CRN GDS-RD & Slop Equilibrium sweep finished in {time.time()-t1:.1f}s")
    for gv in ("0.00", "0.50", "1.00", "1.50"):
        d = r3c["by_gamma"][gv]
        pt = d["paired_tests"]
        print(
            f"  gamma={gv} | S0={d['S0_single_pass']['u_human']['mean']:+.3f} "
            f"| S1={d['S1_best_of_N_LLM_judge']['u_human']['mean']:+.3f} (S1-S0={pt['S1_minus_S0']['mean_diff']:+.3f}, p={pt['S1_minus_S0']['p_value']:.2e}) "
            f"| S2={d['S2_blind_subtraction']['u_human']['mean']:+.3f} "
            f"| S3b={d['S3b_veto_filter_real_FHLCP']['u_human']['mean']:+.3f} "
            f"| S3c={d['S3c_GDS_RD_same_pool']['u_human']['mean']:+.3f} (veto={d['S3c_GDS_RD_same_pool']['veto_viol']['mean']*100:.1f}%)"
        )

    t2 = time.time()
    r3b = run_track_3b(n_seeds=120, n_steps=44)
    print(f"\n[3B] Closed-loop drift & censoring benchmark finished in {time.time()-t2:.1f}s")
    for pname, pdata in r3b.items():
        print(f"  Persona: {pname} | L5b_any_alarm={pdata['L5b_full_any_alarm_rate']} | L5a_no_probe_alarm={pdata['L5a_no_probe_any_alarm_rate']}")

    (OUT_DIR / "round3_all_results.json").write_text(json.dumps({
        "track3a": r3a,
        "track3b": r3b,
        "track3c": r3c,
    }, indent=2))
    print("\nALL ROUND 3 v2.1 COMPLETE")

"""
F-HLCP: Factorized Hierarchical Lexicographic-Contextual Preference Learner (v2.1)
and faithful TasteCoreBaseline (modeling XartLab/design-pipeline taste-core.cjs).

Post-peer-review hardened version (resolves R1-M2 & R1-M3):
  1. Stage-1 Count-Consistent Beta-Bernoulli Veto Discovery (`veto_mode="learned"`):
     discovers non-compensatory veto axes purely from observed one-sided tail contrasts
     (zero oracle knowledge of true veto indices or thresholds), alongside an explicit
     `veto_mode="domain_declared"` ablation for when owners pre-declare constraints.
  2. Fair Occasion-Aware Comparator (`L2p_active_EIG_hierarchical_BT`): isolates
     occasion hierarchy vs. veto discovery vs. mixed-pick decomposition cleanly.
  3. Realistic Mixed-Pick Prevalence (`p_mixed_emit=0.35` default) + full sweep across
     `p_mixed_emit in {0.0, 0.25, 0.50, 1.0}` so `L0` is never artificially starved.
  4. Survival-Appropriate Metrics for Right-Censored Effort-to-85%: reports reach rate
     with Wilson 95% CI, sample median/IQR (marked `>36.0` when censored), and Restricted
     Mean Effort Time (RMST truncated at budget B=36.0) rather than imputed Wald means.
  5. Standalone CLI entrypoint (`--output-dir`, `--n-seeds`) wired into `run_all.py`.
"""
from __future__ import annotations

import argparse
import json
import math
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List, Optional, Tuple
import numpy as np


OCCASIONS = ("execution", "analysis", "exploration")
FEATURE_NAMES = (
    "single_protagonist",
    "coupled_drag_sync",
    "minimal_text",
    "no_pills_veto",        # index 3: true hard veto axis in lexicographic persona
    "balanced_controls",
    "causal_motion",
    "earned_craft_detail",
    "color_polarity_veto",  # index 7: true hard veto axis in lexicographic persona
)
VETO_INDICES = (3, 7)


def wilson_ci(k: int, n: int, z: float = 1.959963984540054) -> Tuple[float, float]:
    if n <= 0:
        return (0.0, 1.0)
    p = k / n
    denom = 1.0 + (z * z) / n
    center = (p + (z * z) / (2.0 * n)) / denom
    half = (z / denom) * math.sqrt((p * (1.0 - p)) / n + (z * z) / (4.0 * n * n))
    return (max(0.0, center - half), min(1.0, center + half))


def summarize_bounded(vals: List[float], lo_bound: float = 0.0, hi_bound: float = 1.0) -> dict:
    arr = np.array(vals, dtype=float)
    mean = float(np.mean(arr))
    se = float(np.std(arr, ddof=1) / math.sqrt(len(arr))) if len(arr) > 1 else 0.0
    lo = max(lo_bound, mean - 1.96 * se)
    hi = min(hi_bound, mean + 1.96 * se)
    return {"mean": round(mean, 4), "ci95": [round(lo, 4), round(hi, 4)]}


def summarize_survival_effort(efforts: List[float], budget: float) -> dict:
    """Survival-appropriate summary for right-censored effort-to-threshold data."""
    arr = np.array(efforts, dtype=float)
    reached = arr <= budget
    n = len(arr)
    k = int(np.sum(reached))
    w_lo, w_hi = wilson_ci(k, n)

    # Restricted Mean Survival/Effort Time (RMST), strictly truncated at budget B
    rmst_arr = np.minimum(arr, budget)
    rmst_mean = float(np.mean(rmst_arr))
    rmst_se = float(np.std(rmst_arr, ddof=1) / math.sqrt(n)) if n > 1 else 0.0

    # Sample quantiles with right-censoring awareness
    q25 = float(np.quantile(arr, 0.25))
    q50 = float(np.quantile(arr, 0.50))
    q75 = float(np.quantile(arr, 0.75))

    return {
        "pct_reaching": round(k / n, 4),
        "pct_reaching_wilson95": [round(w_lo, 4), round(w_hi, 4)],
        "rmst_truncated_at_budget": round(rmst_mean, 4),
        "rmst_ci95": [
            round(max(0.0, rmst_mean - 1.96 * rmst_se), 4),
            round(min(budget, rmst_mean + 1.96 * rmst_se), 4),
        ],
        "median_effort": round(q50, 4) if q50 <= budget else None,
        "median_display": f"{q50:.2f}" if q50 <= budget else f">{budget:.1f}",
        "iqr_effort": [
            round(q25, 4) if q25 <= budget else None,
            round(q75, 4) if q75 <= budget else None,
        ],
    }


@dataclass
class OwnerPersona:
    name: str
    w_global: np.ndarray
    delta_occ: Dict[str, np.ndarray]
    veto_indices: Tuple[int, ...]
    veto_penalty: float
    beta: float = 3.0
    intransitive_skew: float = 0.0
    drift_type: str = "none"   # "none", "abrupt", "gradual"
    drift_t: int = 20

    def true_weights(self, occasion: str, t: int = 0) -> np.ndarray:
        w = self.w_global + self.delta_occ.get(occasion, np.zeros_like(self.w_global))
        if self.drift_type == "abrupt" and t >= self.drift_t:
            w = w.copy()
            w[2] = -w[2]
            w[4] = -w[4]
            w[5] = -w[5]
        elif self.drift_type == "gradual":
            angle = math.pi * min(1.0, max(0.0, (t - 5) / 40.0))
            w = w.copy()
            w2, w4 = w[2], w[4]
            w[2] = w2 * math.cos(angle) - w4 * math.sin(angle)
            w[4] = w2 * math.sin(angle) + w4 * math.cos(angle)
        return w

    def utility(self, x: np.ndarray, occasion: str, t: int = 0) -> float:
        w = self.true_weights(occasion, t)
        u = float(np.dot(w, x))
        for vi in self.veto_indices:
            if x[vi] < -0.5:
                u -= self.veto_penalty
        return u

    def pair_prob(self, xa: np.ndarray, xb: np.ndarray, occasion: str, t: int = 0) -> float:
        diff = self.utility(xa, occasion, t) - self.utility(xb, occasion, t)
        if self.intransitive_skew > 0.0:
            skew = (
                (xa[0] * xb[1] - xa[1] * xb[0])
                + (xa[1] * xb[2] - xa[2] * xb[1])
                + (xa[2] * xb[0] - xa[0] * xb[2])
            )
            diff += self.intransitive_skew * skew
        z = np.clip(self.beta * diff, -30.0, 30.0)
        return float(1.0 / (1.0 + math.exp(-z)))

    def sample_choice(self, xa: np.ndarray, xb: np.ndarray, occasion: str, t: int, rng: np.random.Generator) -> int:
        p = self.pair_prob(xa, xb, occasion, t)
        return int(rng.random() < p)

    def sample_mixed_pick(
        self,
        xa: np.ndarray,
        xb: np.ndarray,
        occasion: str,
        t: int,
        rng: np.random.Generator,
        p_mixed_emit: float = 0.35,
    ) -> Tuple[int, List[Tuple[int, int]]]:
        """
        Simulate an owner who gives either a pure binary pick OR an attribute-attributed
        mixed pick ('layout from A, craft from B') with probability `p_mixed_emit` when
        both options exhibit competing salient strengths.
        """
        overall = self.sample_choice(xa, xb, occasion, t, rng)
        if p_mixed_emit <= 0.0:
            return overall, []

        w = self.true_weights(occasion, t)
        diffs = xa - xb
        contribs = w * diffs
        for vi in self.veto_indices:
            va = -self.veto_penalty if xa[vi] < -0.5 else 0.0
            vb = -self.veto_penalty if xb[vi] < -0.5 else 0.0
            contribs[vi] += (va - vb)

        pos_idx = np.where(contribs > 0.35)[0]
        neg_idx = np.where(contribs < -0.35)[0]
        attr_picks: List[Tuple[int, int]] = []
        if len(pos_idx) > 0 and len(neg_idx) > 0 and (p_mixed_emit >= 1.0 or rng.random() < p_mixed_emit):
            best_pos = int(pos_idx[np.argmax(contribs[pos_idx])])
            best_neg = int(neg_idx[np.argmin(contribs[neg_idx])])
            for idx in (best_pos, best_neg):
                p_attr = 1.0 / (1.0 + math.exp(-np.clip(self.beta * contribs[idx], -20, 20)))
                attr_picks.append((idx, int(rng.random() < p_attr)))
        return overall, attr_picks


def build_personas() -> Dict[str, OwnerPersona]:
    d = len(FEATURE_NAMES)
    w_base = np.array([1.2, 1.1, 0.9, 1.5, 0.8, 0.7, 1.0, 1.5], dtype=float)
    delta_occ = {
        "execution": np.array([+0.5, +0.6, +0.5, 0.0, +0.4, -0.3, -0.2, 0.0]),
        "analysis": np.array([+0.2, +0.3, -0.2, 0.0, -0.1, +0.1, +0.6, 0.0]),
        "exploration": np.array([-0.3, -0.1, -0.4, 0.0, -0.2, +0.5, +0.4, 0.0]),
    }
    return {
        "lexicographic_contextual": OwnerPersona(
            name="lexicographic_contextual",
            w_global=w_base.copy(),
            delta_occ=delta_occ,
            veto_indices=VETO_INDICES,
            veto_penalty=6.0,
            beta=3.0,
        ),
        "pure_linear_misspec": OwnerPersona(
            name="pure_linear_misspec",
            w_global=np.array([0.9, 0.8, 0.7, 0.6, 0.7, 0.6, 0.8, 0.5]),
            delta_occ={k: np.zeros(d) for k in OCCASIONS},
            veto_indices=(),
            veto_penalty=0.0,
            beta=2.5,
        ),
        "intransitive_condorcet": OwnerPersona(
            name="intransitive_condorcet",
            w_global=w_base.copy(),
            delta_occ=delta_occ,
            veto_indices=VETO_INDICES,
            veto_penalty=5.0,
            beta=2.5,
            intransitive_skew=1.1,
        ),
        "abrupt_drift": OwnerPersona(
            name="abrupt_drift",
            w_global=w_base.copy(),
            delta_occ=delta_occ,
            veto_indices=VETO_INDICES,
            veto_penalty=6.0,
            beta=3.0,
            drift_type="abrupt",
            drift_t=20,
        ),
        "gradual_drift": OwnerPersona(
            name="gradual_drift",
            w_global=w_base.copy(),
            delta_occ=delta_occ,
            veto_indices=VETO_INDICES,
            veto_penalty=6.0,
            beta=3.0,
            drift_type="gradual",
            drift_t=5,
        ),
        "noisy_owner": OwnerPersona(
            name="noisy_owner",
            w_global=w_base.copy(),
            delta_occ=delta_occ,
            veto_indices=VETO_INDICES,
            veto_penalty=5.0,
            beta=0.9,
        ),
    }


def sample_design_pool(n: int, rng: np.random.Generator, veto_violation_rate: float = 0.25) -> np.ndarray:
    """Generate realistic candidate UI design feature vectors in [-1.5, +1.5]^d."""
    d = len(FEATURE_NAMES)
    X = rng.normal(0.0, 0.75, size=(n, d))
    X = np.clip(X, -1.5, 1.5)
    for vi in VETO_INDICES:
        viol = rng.random(n) < veto_violation_rate
        X[:, vi] = np.where(viol, -1.0, 1.0)
    return X


class TasteCoreBaseline:
    """
    Faithful mathematical model of XartLab/design-pipeline `taste-core.cjs` + `directions.cjs`:
      - Random / clock-roulette pair selection (no active EIG)
      - Places mixed picks (`taken.length > 1`) into `leftOut` (skipped in rule update)
      - Promotes an attribute to a HARD FROZEN RULE once >= 3 consistent wins accumulate
        (zero-propensity censoring: once frozen, never proposes counter-examples again).
    """

    def __init__(self, d: int):
        self.d = d
        self.wins = np.zeros(d)
        self.counts = np.zeros(d)
        self.frozen_rules: Dict[int, float] = {}

    def select_pair(self, pool: np.ndarray, occasion: str, rng: np.random.Generator) -> Tuple[np.ndarray, np.ndarray]:
        mask = np.ones(len(pool), dtype=bool)
        for idx, sign in self.frozen_rules.items():
            cand_mask = (pool[:, idx] * sign) >= 0.0
            if cand_mask.sum() >= 2:
                mask &= cand_mask
        valid_idx = np.where(mask)[0]
        if len(valid_idx) < 2:
            valid_idx = np.arange(len(pool))
        i, j = rng.choice(valid_idx, size=2, replace=False)
        return pool[i], pool[j]

    def update(self, xa: np.ndarray, xb: np.ndarray, y: int, occasion: str, attr_picks: List[Tuple[int, int]]):
        if len(attr_picks) >= 2:
            return
        diff = (xa - xb) if y == 1 else (xb - xa)
        for k in range(self.d):
            if abs(diff[k]) > 0.35:
                sign = 1.0 if diff[k] > 0 else -1.0
                self.wins[k] += sign
                self.counts[k] += 1.0
                if k not in self.frozen_rules and abs(self.wins[k]) >= 3.0 and abs(self.wins[k]) / self.counts[k] >= 0.75:
                    self.frozen_rules[k] = 1.0 if self.wins[k] > 0 else -1.0

    def predict_prob(self, xa: np.ndarray, xb: np.ndarray, occasion: str) -> float:
        w = np.zeros(self.d)
        for k in range(self.d):
            if k in self.frozen_rules:
                w[k] = 3.0 * self.frozen_rules[k]
            elif self.counts[k] > 0:
                w[k] = self.wins[k] / (self.counts[k] + 1.0)
        z = np.clip(float(np.dot(w, xa - xb)), -20.0, 20.0)
        return float(1.0 / (1.0 + math.exp(-z)))


class BayesianBTLearner:
    """Standard Flat Linear Bradley-Terry with Laplace posterior (Passive or Active EIG)."""

    def __init__(self, d: int, active: bool = False, prior_var: float = 2.0):
        self.d = d
        self.active = active
        self.prior_prec = 1.0 / prior_var
        self.mu = np.zeros(d)
        self.cov = np.eye(d) * prior_var
        self.obs: List[Tuple[np.ndarray, int]] = []

    def _fit(self):
        if not self.obs:
            return
        D = np.array([o[0] for o in self.obs])
        Y = np.array([o[1] for o in self.obs], dtype=float)
        w = self.mu.copy()
        eye_p = self.prior_prec * np.eye(self.d)
        for _ in range(8):
            z = np.clip(D @ w, -25.0, 25.0)
            p = 1.0 / (1.0 + np.exp(-z))
            grad = D.T @ (p - Y) + self.prior_prec * w
            H = (D.T * (p * (1.0 - p))) @ D + eye_p
            step = np.linalg.solve(H + 1e-6 * np.eye(self.d), grad)
            w -= step
            if np.dot(step, step) < 1e-9:
                break
        self.mu = w
        z = np.clip(D @ self.mu, -25.0, 25.0)
        p = 1.0 / (1.0 + np.exp(-z))
        H = (D.T * (p * (1.0 - p))) @ D + eye_p
        self.cov = np.linalg.inv(H + 1e-6 * np.eye(self.d))

    def select_pair(self, pool: np.ndarray, occasion: str, rng: np.random.Generator) -> Tuple[np.ndarray, np.ndarray]:
        if not self.active:
            i, j = rng.choice(len(pool), size=2, replace=False)
            return pool[i], pool[j]
        idx_a = rng.integers(0, len(pool), size=96)
        idx_b = rng.integers(0, len(pool), size=96)
        valid = idx_a != idx_b
        idx_a, idx_b = idx_a[valid], idx_b[valid]
        diffs = pool[idx_a] - pool[idx_b]
        m = diffs @ self.mu
        s2 = np.einsum("ij,jk,ik->i", diffs, self.cov, diffs)
        s2 = np.maximum(s2, 1e-9)
        c = math.sqrt(math.pi / 8.0)
        p_bar = 1.0 / (1.0 + np.exp(-np.clip(m / np.sqrt(1.0 + (c**2) * s2), -20, 20)))
        h_bar = -(p_bar * np.log(p_bar + 1e-12) + (1.0 - p_bar) * np.log(1.0 - p_bar + 1e-12))
        e_h = (c / np.sqrt(s2 + c**2)) * np.exp(-0.5 * (m**2) / (s2 + c**2))
        eig = h_bar - 0.693147 * e_h
        best = int(np.argmax(eig))
        return pool[idx_a[best]], pool[idx_b[best]]

    def update(self, xa: np.ndarray, xb: np.ndarray, y: int, occasion: str, attr_picks: List[Tuple[int, int]]):
        self.obs.append((xa - xb, y))
        self._fit()

    def predict_prob(self, xa: np.ndarray, xb: np.ndarray, occasion: str) -> float:
        z = np.clip(float(np.dot(self.mu, xa - xb)), -25.0, 25.0)
        return float(1.0 / (1.0 + math.exp(-z)))


class FHLCPLearner:
    """
    Factorized Hierarchical Lexicographic-Contextual Preference Learner (F-HLCP v2.1).

    `veto_mode`:
      - "learned": Zero-oracle Stage-1 Beta-Bernoulli veto discovery across ALL d axes.
                   An axis j enters the Stage-1 non-compensatory hinge gate ONLY once
                   at least `min_veto_obs=4` one-sided low-tail contrasts (x_j < -0.75 vs
                   x_j >= -0.25) have been observed with Beta posterior loss probability
                   alpha_j / (alpha_j + beta_j) >= 0.80.
      - "domain_declared": Ablation modeling owner-declared hard rules in taste-rules.md
                           (explicitly supplied `declared_veto_indices`).
      - "none": Pure hierarchical occasion-aware BT comparator (`L2p`) with zero veto gate.
    """

    def __init__(
        self,
        d: int,
        use_mixed_picks: bool = True,
        use_drift_defense: bool = True,
        veto_mode: str = "learned",
        declared_veto_indices: Tuple[int, ...] = VETO_INDICES,
        tau_global: float = 2.0,
        tau_occ: float = 0.65,
        gamma_power: float = 0.94,
        eps_probe: float = 0.12,
        ph_delta: float = 0.08,
        ph_lambda: float = 3.2,
        veto_tail_thresh: float = -0.75,
        veto_min_obs: int = 4,
        veto_post_prob: float = 0.80,
    ):
        if veto_mode not in ("learned", "domain_declared", "none"):
            raise ValueError(f"Unknown veto_mode: {veto_mode}")
        self.d = d
        self.use_mixed_picks = use_mixed_picks
        self.use_drift_defense = use_drift_defense
        self.veto_mode = veto_mode
        self.declared_veto_indices = tuple(declared_veto_indices)
        self.tau_global = tau_global
        self.tau_occ = tau_occ
        self.gamma_power = gamma_power
        self.eps_probe = eps_probe
        self.ph_delta = ph_delta
        self.ph_lambda = ph_lambda
        self.veto_tail_thresh = veto_tail_thresh
        self.veto_min_obs = veto_min_obs
        self.veto_post_prob = veto_post_prob

        self.occ_to_idx = {o: i for i, o in enumerate(OCCASIONS)}
        self.n_occ = len(OCCASIONS)
        # Parameter vector theta = [w_global (d), delta_occ_0..K-1 (d*K), v_veto_0..d-1 (d)]
        self.v_start = d * (1 + self.n_occ)
        self.p_dim = d * (1 + self.n_occ) + d

        self.mu = np.zeros(self.p_dim)
        self.prior_prec_diag = np.concatenate([
            np.full(d, 1.0 / tau_global),
            np.full(d * self.n_occ, 1.0 / tau_occ),
            np.full(d, 1.0 / 6.0),
        ])
        self.cov = np.diag(1.0 / self.prior_prec_diag)

        # Stage-1 Beta(1, 1) posterior counts for zero-oracle veto discovery across all d axes
        self.veto_alpha = np.ones(d, dtype=float)  # tail-violating option LOST
        self.veto_beta = np.ones(d, dtype=float)   # tail-violating option WON
        self.veto_n = np.zeros(d, dtype=int)

        # Raw observations stored so dynamic veto discovery updates phi cleanly without staleness:
        # (xa, xb, occasion, y, weight, t_step)
        self.raw_obs: List[Tuple[np.ndarray, np.ndarray, str, int, float, int]] = []
        self.t_step = 0

        # IPW Page-Hinkley drift detector state
        self.ph_sum = 0.0
        self.ph_min = 0.0
        self.drift_alarms: List[int] = []
        self.last_reset_t = 0
        self.in_probe_step = False
        self.last_propensity = 1.0

    def active_veto_indices(self) -> List[int]:
        if self.veto_mode == "none":
            return []
        if self.veto_mode == "domain_declared":
            return list(self.declared_veto_indices)
        active = []
        for j in range(self.d):
            if self.veto_n[j] >= self.veto_min_obs:
                post_loss = self.veto_alpha[j] / (self.veto_alpha[j] + self.veto_beta[j])
                if post_loss >= self.veto_post_prob:
                    active.append(j)
        return active

    def _update_veto_stats(self, xa: np.ndarray, xb: np.ndarray, y: int):
        """Count-consistent Beta-Bernoulli update for one-sided low-tail contrasts."""
        if self.veto_mode != "learned":
            return
        for j in range(self.d):
            a_low = xa[j] < self.veto_tail_thresh
            b_low = xb[j] < self.veto_tail_thresh
            a_ok = xa[j] >= -0.25
            b_ok = xb[j] >= -0.25
            if a_low and b_ok:
                self.veto_n[j] += 1
                if y == 0:
                    self.veto_alpha[j] += 1.0  # A (low tail) lost
                else:
                    self.veto_beta[j] += 1.0   # A (low tail) won
            elif b_low and a_ok:
                self.veto_n[j] += 1
                if y == 1:
                    self.veto_alpha[j] += 1.0  # B (low tail) lost
                else:
                    self.veto_beta[j] += 1.0   # B (low tail) won

    def _phi(self, xa: np.ndarray, xb: np.ndarray, occasion: str, active_vetoes: Optional[List[int]] = None) -> np.ndarray:
        phi = np.zeros(self.p_dim)
        diff = xa - xb
        phi[: self.d] = diff
        oi = self.occ_to_idx[occasion]
        start = self.d * (1 + oi)
        phi[start : start + self.d] = diff
        av = self.active_veto_indices() if active_vetoes is None else active_vetoes
        if av:
            thresh = -0.5 if self.veto_mode == "domain_declared" else self.veto_tail_thresh
            for j in av:
                va = 1.0 if xa[j] < thresh else 0.0
                vb = 1.0 if xb[j] < thresh else 0.0
                phi[self.v_start + j] = vb - va
        return phi

    def _fit(self):
        if not self.raw_obs:
            return
        av = self.active_veto_indices()
        Phis = np.array([self._phi(o[0], o[1], o[2], av) for o in self.raw_obs])
        Ys = np.array([o[3] for o in self.raw_obs], dtype=float)
        if self.use_drift_defense:
            ages = np.array([self.t_step - o[5] for o in self.raw_obs], dtype=float)
            pre_reset = np.array([1.0 if o[5] >= self.last_reset_t else 0.12 for o in self.raw_obs])
            Ws = np.array([o[4] for o in self.raw_obs]) * (self.gamma_power ** ages) * pre_reset
        else:
            Ws = np.array([o[4] for o in self.raw_obs])

        theta = self.mu.copy()
        # Keep inactive veto slots strictly at zero
        inactive = [j for j in range(self.d) if j not in av]
        for j in inactive:
            theta[self.v_start + j] = 0.0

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

    def select_pair(self, pool: np.ndarray, occasion: str, rng: np.random.Generator) -> Tuple[np.ndarray, np.ndarray]:
        self.in_probe_step = False
        self.last_propensity = 1.0
        av = self.active_veto_indices()

        if self.use_drift_defense and self.t_step >= 10 and rng.random() < self.eps_probe:
            self.in_probe_step = True
            self.last_propensity = self.eps_probe
            idx_a = rng.integers(0, len(pool), size=96)
            idx_b = rng.integers(0, len(pool), size=96)
            valid = idx_a != idx_b
            idx_a, idx_b = idx_a[valid], idx_b[valid]
            phis = np.array([self._phi(pool[a], pool[b], occasion, av) for a, b in zip(idx_a, idx_b)])
            m = np.abs(phis @ self.mu)
            no_veto_diff = np.all(phis[:, self.v_start :] == 0.0, axis=1)
            scores = np.where(no_veto_diff, -np.abs(m - 1.8), -10.0)
            best = int(np.argmax(scores))
            return pool[idx_a[best]], pool[idx_b[best]]

        idx_a = rng.integers(0, len(pool), size=96)
        idx_b = rng.integers(0, len(pool), size=96)
        valid = idx_a != idx_b
        idx_a, idx_b = idx_a[valid], idx_b[valid]
        phis = np.array([self._phi(pool[a], pool[b], occasion, av) for a, b in zip(idx_a, idx_b)])
        m = phis @ self.mu
        s2 = np.einsum("ij,jk,ik->i", phis, self.cov, phis)
        s2 = np.maximum(s2, 1e-9)
        c = math.sqrt(math.pi / 8.0)
        p_bar = 1.0 / (1.0 + np.exp(-np.clip(m / np.sqrt(1.0 + (c**2) * s2), -20, 20)))
        h_bar = -(p_bar * np.log(p_bar + 1e-12) + (1.0 - p_bar) * np.log(1.0 - p_bar + 1e-12))
        e_h = (c / np.sqrt(s2 + c**2)) * np.exp(-0.5 * (m**2) / (s2 + c**2))
        eig = h_bar - 0.693147 * e_h
        best = int(np.argmax(eig))
        return pool[idx_a[best]], pool[idx_b[best]]

    def update(self, xa: np.ndarray, xb: np.ndarray, y: int, occasion: str, attr_picks: List[Tuple[int, int]]):
        self.t_step += 1

        if self.use_drift_defense and self.t_step >= 10:
            p_pred = self.predict_prob(xa, xb, occasion)
            loss = -(y * math.log(p_pred + 1e-9) + (1.0 - y) * math.log(1.0 - p_pred + 1e-9))
            exp_loss = -(p_pred * math.log(p_pred + 1e-9) + (1.0 - p_pred) * math.log(1.0 - p_pred + 1e-9))
            ipw = min(2.5, 1.0 / max(0.4, self.last_propensity)) if self.in_probe_step else 1.0
            r_t = ipw * (loss - exp_loss - 0.25)
            self.ph_sum += r_t - self.ph_delta
            self.ph_min = min(self.ph_min, self.ph_sum)
            if (self.ph_sum - self.ph_min) > self.ph_lambda:
                self.drift_alarms.append(self.t_step)
                self.last_reset_t = self.t_step
                self.ph_sum = 0.0
                self.ph_min = 0.0

        # Update Stage-1 Beta-Bernoulli veto discovery counts from overall pick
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

    def predict_prob(self, xa: np.ndarray, xb: np.ndarray, occasion: str) -> float:
        phi = self._phi(xa, xb, occasion)
        z = np.clip(float(np.dot(self.mu, phi)), -25.0, 25.0)
        return float(1.0 / (1.0 + math.exp(-z)))

    def score_candidate(self, x: np.ndarray, occasion: str) -> float:
        """Single-candidate utility score for selection/ranking (linear + active veto hinge)."""
        oi = self.occ_to_idx[occasion]
        w_eff = self.mu[: self.d] + self.mu[self.d * (1 + oi) : self.d * (2 + oi)]
        u = float(np.dot(w_eff, x))
        thresh = -0.5 if self.veto_mode == "domain_declared" else self.veto_tail_thresh
        for j in self.active_veto_indices():
            if x[j] < thresh:
                u -= max(0.0, float(self.mu[self.v_start + j]))
        return u

    def export_interpretable_rules(self) -> dict:
        """Export human-readable, editable taste structure (honoring taste-memory-study.md)."""
        w_g = self.mu[: self.d]
        av = self.active_veto_indices()
        occ_deltas = {}
        for i, occ in enumerate(OCCASIONS):
            start = self.d * (1 + i)
            occ_deltas[occ] = {FEATURE_NAMES[j]: round(float(self.mu[start + j]), 3) for j in range(self.d)}
        return {
            "veto_mode": self.veto_mode,
            "discovered_or_active_vetoes": [FEATURE_NAMES[j] for j in av],
            "veto_beta_posteriors": {
                FEATURE_NAMES[j]: {
                    "n_contrasts": int(self.veto_n[j]),
                    "post_loss_prob": round(float(self.veto_alpha[j] / (self.veto_alpha[j] + self.veto_beta[j])), 3),
                }
                for j in range(self.d)
            },
            "global_weights": {FEATURE_NAMES[j]: round(float(w_g[j]), 3) for j in range(self.d)},
            "veto_strengths": {FEATURE_NAMES[j]: round(float(self.mu[self.v_start + j]), 3) for j in av},
            "occasion_deltas": occ_deltas,
            "drift_alarms": list(self.drift_alarms),
        }


def evaluate_oos_accuracy(learner, persona: OwnerPersona, test_pairs, t_eval: int) -> float:
    correct = 0
    for xa, xb, occ in test_pairs:
        p_true = persona.pair_prob(xa, xb, occ, t_eval)
        p_hat = learner.predict_prob(xa, xb, occ)
        if (p_true >= 0.5 and p_hat >= 0.5) or (p_true < 0.5 and p_hat < 0.5):
            correct += 1
    return correct / len(test_pairs)


def run_fhlcp_benchmark(
    n_seeds: int = 200,
    max_effort_budget: float = 36.0,
    p_mixed_emit: float = 0.35,
) -> dict:
    """
    Effort-matched benchmark across all 6 personas & 8 learners (including fair occasion-aware
    comparator L2+ and zero-oracle Beta-Bernoulli learned-veto F-HLCP vs declared-veto ablation).
    Mixed picks incur a strict 1.5x effort cost (1.5 vs 1.0 per binary pick) and emit with
    realistic probability `p_mixed_emit` (default 0.35) when competing strengths exist.
    """
    personas = build_personas()
    d = len(FEATURE_NAMES)
    learner_names = [
        "L0_taste_core_baseline",
        "L1_passive_linear_BT",
        "L2_active_EIG_BT",
        "L2p_active_EIG_hierarchical_BT",
        "L3_FHLCP_learned_veto_binary",
        "L4_FHLCP_learned_veto_mixed",
        "L4b_FHLCP_declared_veto_mixed",
        "L5_FHLCP_full_drift_aware",
    ]
    eval_budgets = [4, 8, 12, 16, 20, 24, 30, 36]
    results = {"meta": {"n_seeds": n_seeds, "max_effort_budget": max_effort_budget, "p_mixed_emit": p_mixed_emit}}

    for pname, persona in personas.items():
        acc_curves = {ln: {b: [] for b in eval_budgets} for ln in learner_names}
        effort_to_85 = {ln: [] for ln in learner_names}
        post_drift_acc = {ln: {k: [] for k in (4, 8, 12, 16)} for ln in learner_names}
        false_alarms = []
        drift_detected_within_12 = []
        veto_tpr_l4 = []
        veto_fpr_l4 = []

        for seed in range(n_seeds):
            rng = np.random.default_rng(1000 + seed)
            pool = sample_design_pool(160, rng)
            test_pool = sample_design_pool(120, rng)
            test_pairs = []
            for ti in range(120):
                occ = OCCASIONS[ti % 3]
                a, b = rng.choice(len(test_pool), size=2, replace=False)
                test_pairs.append((test_pool[a], test_pool[b], occ))

            learners = {
                "L0_taste_core_baseline": TasteCoreBaseline(d),
                "L1_passive_linear_BT": BayesianBTLearner(d, active=False),
                "L2_active_EIG_BT": BayesianBTLearner(d, active=True),
                "L2p_active_EIG_hierarchical_BT": FHLCPLearner(
                    d, use_mixed_picks=False, use_drift_defense=False, veto_mode="none"
                ),
                "L3_FHLCP_learned_veto_binary": FHLCPLearner(
                    d, use_mixed_picks=False, use_drift_defense=False, veto_mode="learned"
                ),
                "L4_FHLCP_learned_veto_mixed": FHLCPLearner(
                    d, use_mixed_picks=True, use_drift_defense=False, veto_mode="learned"
                ),
                "L4b_FHLCP_declared_veto_mixed": FHLCPLearner(
                    d, use_mixed_picks=True, use_drift_defense=False, veto_mode="domain_declared"
                ),
                "L5_FHLCP_full_drift_aware": FHLCPLearner(
                    d, use_mixed_picks=True, use_drift_defense=True, veto_mode="learned"
                ),
            }

            for ln, learner in learners.items():
                lrng = np.random.default_rng(50000 + seed * 31 + learner_names.index(ln))
                effort = 0.0
                t = 0
                reached_85 = math.nan
                recorded_budgets = set()
                max_steps = 40 if persona.drift_type != "none" else 42

                while effort < max_effort_budget and t < max_steps:
                    occ = OCCASIONS[t % 3]
                    xa, xb = learner.select_pair(pool, occ, lrng)
                    y, attr_picks = persona.sample_mixed_pick(xa, xb, occ, t, lrng, p_mixed_emit=p_mixed_emit)
                    uses_mixed = ln in (
                        "L4_FHLCP_learned_veto_mixed",
                        "L4b_FHLCP_declared_veto_mixed",
                        "L5_FHLCP_full_drift_aware",
                    ) and len(attr_picks) > 0
                    step_cost = 1.5 if uses_mixed else 1.0
                    passed_picks = attr_picks if (uses_mixed or ln == "L0_taste_core_baseline") else []
                    learner.update(xa, xb, y, occ, passed_picks)
                    effort += step_cost
                    t += 1

                    for b in eval_budgets:
                        if b not in recorded_budgets and effort >= b:
                            acc = evaluate_oos_accuracy(learner, persona, test_pairs, t)
                            acc_curves[ln][b].append(acc)
                            recorded_budgets.add(b)
                            if math.isnan(reached_85) and acc >= 0.85:
                                reached_85 = effort

                    if math.isnan(reached_85) and persona.drift_type == "none":
                        acc_now = evaluate_oos_accuracy(learner, persona, test_pairs, t)
                        if acc_now >= 0.85:
                            reached_85 = effort

                    if persona.drift_type == "abrupt" and t in (24, 28, 32, 36):
                        k_after = t - 20
                        post_drift_acc[ln][k_after].append(evaluate_oos_accuracy(learner, persona, test_pairs, t))

                final_acc = evaluate_oos_accuracy(learner, persona, test_pairs, t)
                for b in eval_budgets:
                    if b not in recorded_budgets:
                        acc_curves[ln][b].append(final_acc)

                effort_to_85[ln].append(reached_85 if not math.isnan(reached_85) else max_effort_budget + 1.0)

                if ln == "L4_FHLCP_learned_veto_mixed":
                    disc = set(learner.active_veto_indices())
                    true_v = set(persona.veto_indices)
                    non_v = set(range(d)) - true_v
                    if true_v:
                        veto_tpr_l4.append(len(disc & true_v) / len(true_v))
                    veto_fpr_l4.append(len(disc & non_v) / len(non_v))

                if ln == "L5_FHLCP_full_drift_aware":
                    alarms = learner.drift_alarms
                    if persona.drift_type == "none":
                        false_alarms.append(1 if len(alarms) > 0 else 0)
                    elif persona.drift_type == "abrupt":
                        det = any(20 <= a <= 32 for a in alarms)
                        drift_detected_within_12.append(1 if det else 0)

        persona_out = {
            "acc_by_effort": {ln: {str(b): summarize_bounded(acc_curves[ln][b]) for b in eval_budgets} for ln in learner_names},
            "effort_to_85_survival": {ln: summarize_survival_effort(effort_to_85[ln], max_effort_budget) for ln in learner_names},
            "L4_veto_discovery": {
                "mean_true_veto_recall": round(float(np.mean(veto_tpr_l4)), 4) if veto_tpr_l4 else None,
                "mean_false_veto_rate": round(float(np.mean(veto_fpr_l4)), 4),
            },
        }
        if persona.drift_type == "abrupt":
            persona_out["post_drift_acc"] = {
                ln: {str(k): summarize_bounded(post_drift_acc[ln][k]) for k in (4, 8, 12, 16) if post_drift_acc[ln][k]}
                for ln in learner_names
            }
            persona_out["L5_drift_detected_within_12_rate"] = round(float(np.mean(drift_detected_within_12)), 4)
        if persona.drift_type == "none":
            persona_out["L5_stationary_false_alarm_rate"] = round(float(np.mean(false_alarms)), 4)

        results[pname] = persona_out

    return results


def run_mixed_prevalence_sweep(n_seeds: int = 100, max_effort_budget: float = 36.0) -> dict:
    """
    Sensitivity sweep over mixed-pick emission prevalence p_mixed_emit in {0.0, 0.25, 0.50, 1.0}
    on `lexicographic_contextual` to evaluate L0 fairly across realistic vs extreme mixed-pick rates.
    """
    persona = build_personas()["lexicographic_contextual"]
    d = len(FEATURE_NAMES)
    learners_sub = [
        "L0_taste_core_baseline",
        "L2p_active_EIG_hierarchical_BT",
        "L3_FHLCP_learned_veto_binary",
        "L4_FHLCP_learned_veto_mixed",
    ]
    sweep = {}
    for pm in (0.0, 0.25, 0.50, 1.0):
        acc16 = {ln: [] for ln in learners_sub}
        acc36 = {ln: [] for ln in learners_sub}
        eff85 = {ln: [] for ln in learners_sub}
        obs_mixed_rate = []
        for seed in range(n_seeds):
            rng = np.random.default_rng(81000 + seed)
            pool = sample_design_pool(160, rng)
            test_pool = sample_design_pool(120, rng)
            test_pairs = [
                (test_pool[a], test_pool[b], OCCASIONS[i % 3])
                for i in range(120)
                for a, b in [rng.choice(len(test_pool), 2, replace=False)]
            ]
            models = {
                "L0_taste_core_baseline": TasteCoreBaseline(d),
                "L2p_active_EIG_hierarchical_BT": FHLCPLearner(d, use_mixed_picks=False, use_drift_defense=False, veto_mode="none"),
                "L3_FHLCP_learned_veto_binary": FHLCPLearner(d, use_mixed_picks=False, use_drift_defense=False, veto_mode="learned"),
                "L4_FHLCP_learned_veto_mixed": FHLCPLearner(d, use_mixed_picks=True, use_drift_defense=False, veto_mode="learned"),
            }
            for ln, m in models.items():
                lrng = np.random.default_rng(85000 + seed * 17 + learners_sub.index(ln))
                eff = 0.0
                t = 0
                r85 = max_effort_budget + 1.0
                a16 = None
                n_mix = 0
                while eff < max_effort_budget and t < 42:
                    occ = OCCASIONS[t % 3]
                    xa, xb = m.select_pair(pool, occ, lrng)
                    y, ap = persona.sample_mixed_pick(xa, xb, occ, t, lrng, p_mixed_emit=pm)
                    if len(ap) > 0:
                        n_mix += 1
                    use_m = (ln == "L4_FHLCP_learned_veto_mixed") and len(ap) > 0
                    eff += 1.5 if use_m else 1.0
                    m.update(xa, xb, y, occ, ap if (use_m or ln == "L0_taste_core_baseline") else [])
                    t += 1
                    acc = evaluate_oos_accuracy(m, persona, test_pairs, t)
                    if r85 > max_effort_budget and acc >= 0.85:
                        r85 = eff
                    if a16 is None and eff >= 16.0:
                        a16 = acc
                final_a = evaluate_oos_accuracy(m, persona, test_pairs, t)
                acc16[ln].append(a16 if a16 is not None else final_a)
                acc36[ln].append(final_a)
                eff85[ln].append(r85)
                if ln == "L0_taste_core_baseline" and t > 0:
                    obs_mixed_rate.append(n_mix / t)

        sweep[f"p_mixed_{pm:.2f}"] = {
            "observed_L0_mixed_query_fraction": round(float(np.mean(obs_mixed_rate)), 4),
            "learners": {
                ln: {
                    "acc_at_effort_16": summarize_bounded(acc16[ln]),
                    "acc_at_effort_36": summarize_bounded(acc36[ln]),
                    "effort_to_85_survival": summarize_survival_effort(eff85[ln], max_effort_budget),
                }
                for ln in learners_sub
            },
        }
    return sweep


if __name__ == "__main__":
    root_dir = Path(__file__).resolve().parent.parent
    parser = argparse.ArgumentParser(description="Run F-HLCP v2.1 benchmark & mixed-pick prevalence sweep.")
    parser.add_argument("--output-dir", type=Path, default=root_dir / "data", help="Output directory for JSON artifact.")
    parser.add_argument("--n-seeds", type=int, default=200, help="Seeds for main benchmark.")
    parser.add_argument("--p-mixed-emit", type=float, default=0.35, help="Realistic mixed-pick emission probability.")
    args = parser.parse_args()
    args.output_dir.mkdir(parents=True, exist_ok=True)

    t0 = time.time()
    main_res = run_fhlcp_benchmark(n_seeds=args.n_seeds, max_effort_budget=36.0, p_mixed_emit=args.p_mixed_emit)
    print(f"[F-HLCP v2.1] Main {args.n_seeds}-seed benchmark (p_mixed={args.p_mixed_emit}) done in {time.time()-t0:.1f}s")

    t1 = time.time()
    sweep_res = run_mixed_prevalence_sweep(n_seeds=max(40, args.n_seeds // 2), max_effort_budget=36.0)
    print(f"[F-HLCP v2.1] Mixed-pick prevalence sweep done in {time.time()-t1:.1f}s")

    main_res["mixed_prevalence_sweep"] = sweep_res
    out_path = args.output_dir / "round2_track2b_fhlcp.json"
    out_path.write_text(json.dumps(main_res, indent=2))
    print(f"Wrote {out_path}")

    lex = main_res["lexicographic_contextual"]
    print("\n--- Lexicographic-Contextual Summary (p_mixed=0.35) ---")
    for ln, surv in lex["effort_to_85_survival"].items():
        a16 = lex["acc_by_effort"][ln]["16"]["mean"] * 100
        a36 = lex["acc_by_effort"][ln]["36"]["mean"] * 100
        print(
            f"  {ln:32s} | acc@16={a16:5.1f}% | acc@36={a36:5.1f}% | "
            f"reach85={surv['pct_reaching']*100:5.1f}% | med={surv['median_display']:>5s} | RMST={surv['rmst_truncated_at_budget']:5.2f}"
        )
    print("  L4 learned veto discovery:", lex["L4_veto_discovery"])

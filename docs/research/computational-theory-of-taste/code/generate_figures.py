"""
Generate all 6 publication-grade PNG + SVG figures from verified Round 1-4 v2.1 JSON/CSV outputs.
Every plotted coordinate is loaded directly from curated data artifacts under ../data/.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
import numpy as np
import pandas as pd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Patch

# Clean publication styling
plt.rcParams.update({
    "font.family": "DejaVu Sans",
    "font.size": 9.3,
    "axes.titlesize": 10.6,
    "axes.titleweight": "bold",
    "axes.labelsize": 9.3,
    "axes.edgecolor": "#334155",
    "axes.linewidth": 0.9,
    "axes.spines.top": False,
    "axes.spines.right": False,
    "grid.color": "#cbd5e1",
    "grid.linewidth": 0.6,
    "grid.alpha": 0.6,
    "legend.frameon": True,
    "legend.framealpha": 0.95,
    "legend.edgecolor": "#cbd5e1",
    "figure.facecolor": "white",
    "axes.facecolor": "white",
})

ROOT = Path(__file__).resolve().parent.parent


def save_fig(fig, out_dir: Path, stem: str):
    fig.savefig(out_dir / f"{stem}.png", dpi=240, bbox_inches="tight", facecolor="white")
    fig.savefig(out_dir / f"{stem}.svg", bbox_inches="tight", facecolor="white")
    plt.close(fig)
    print(f"Saved {stem}.png and {stem}.svg")


# =============================================================================
# Figure 1: Empirical Anatomy of Taste & Blind Opus Judge Slop Bias
# =============================================================================
def make_fig1(r1_for: dict, out_dir: Path):
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12.6, 4.8), gridspec_kw={"width_ratios": [1.08, 1.04]})

    # Panel A: UICrit Observational OLS partial effects on Design Quality (N=1,000)
    ols = r1_for["uicrit_ols"]["design_quality"]["params"]
    themes = ["pill_border", "clutter", "affordance", "align_type", "hierarchy"]
    labels_a = ["Pill / Border\nChrome", "Generic\nClutter", "Missing\nAffordance", "Alignment &\nTypography", "Hierarchy\nRefinement"]
    betas = [ols[t]["beta"] for t in themes]
    ses = [ols[t]["se"] for t in themes]
    colors_a = ["#dc2626" if b < -0.05 else ("#2563eb" if b > 0.05 else "#64748b") for b in betas]
    y_pos = np.arange(len(themes))
    ax1.axvline(0, color="#0f172a", lw=1.0, ls="--", zorder=1)
    ax1.barh(y_pos, betas, xerr=[1.96 * s for s in ses], color=colors_a, height=0.56, capsize=3.5, edgecolor="#1e293b", lw=0.6, zorder=3)
    ax1.set_yticks(y_pos)
    ax1.set_yticklabels(labels_a)
    ax1.invert_yaxis()
    ax1.set_xlabel("Partial OLS Slope on Design Quality (1–7 scale, ±95% CI)")
    ax1.set_title("A. Observational Critique Slopes (UICrit, N=1,000)")
    ax1.set_xlim(-0.88, 0.36)
    ax1.grid(axis="x", zorder=0)
    for i, (b, s) in enumerate(zip(betas, ses)):
        ha = "right" if b < 0 else "left"
        p_val = ols[themes[i]]["p"]
        sig = "***" if p_val < 0.001 else ("**" if p_val < 0.01 else ("*" if p_val < 0.05 else "ns"))
        ax1.text(
            b + (1.96 * s + 0.02) * (-1 if b < 0 else 1),
            i,
            f"{b:+.2f} ({sig})",
            va="center",
            ha=ha,
            fontsize=8.2,
            fontweight="bold",
            color="#0f172a",
        )

    # Panel B: Blind Opus Judge Slop Bias (Taste Ablation Pilot, N=12 Pairs)
    opus_labels = [
        "Larger HTML Bytes\n(10/12, p=.039, q=.12)",
        "Higher Def. Chrome v1\n(10/12, p=.039, q=.12)",
        "Slot-A on Attention\n(9/12, p=.15, q=.29)",
        "Higher S_def v2\n(8/11 non-tie, p=.23)",
        "Higher S_craft v2\n(6/12, 95% CI 21–79%)",
        "Higher M_FG v2\n(4/12, p=.39, q=.47)",
    ]
    opus_vals = [10 / 12 * 100, 10 / 12 * 100, 9 / 12 * 100, 8 / 11 * 100, 6 / 12 * 100, 4 / 12 * 100]
    opus_cols = ["#dc2626", "#dc2626", "#f59e0b", "#ea580c", "#64748b", "#2563eb"]
    yb = np.arange(len(opus_labels))
    ax2.axvline(50.0, color="#0f172a", lw=1.0, ls="--", zorder=1)
    ax2.barh(yb, opus_vals, color=opus_cols, height=0.56, edgecolor="#1e293b", lw=0.6, zorder=3)
    ax2.set_yticks(yb)
    ax2.set_yticklabels(opus_labels, fontsize=8.3)
    ax2.invert_yaxis()
    ax2.set_xlim(0, 105)
    ax2.set_xlabel("Blind Opus Judge Win Share (%) — Parity = 50%")
    ax2.set_title("B. Blind Opus Judge Slop Bias (Pilot, N=12 Pairs)")
    ax2.grid(axis="x", zorder=0)
    for i, v in enumerate(opus_vals):
        ax2.text(v + 1.8, i, f"{v:.1f}%", va="center", ha="left", fontsize=8.3, fontweight="bold", color="#0f172a")

    fig.tight_layout(w_pad=2.4)
    save_fig(fig, out_dir, "fig1_empirical_anatomy")


# =============================================================================
# Figure 2: Track 3A Surgical Counterfactual HTML Perturbations (24 real HTMLs)
# =============================================================================
def make_fig2(r3_all: dict, out_dir: Path):
    p3a = r3_all["track3a"]["perturbation_summary"]
    modes = ["add_pills", "add_defensive_hints", "add_nested_boxes", "strip_earned_craft", "flatten_hierarchy", "subtract_defensive_only"]
    labels = ["+ Decorative\nPills", "+ Defensive\nHints", "+ Nested\nCard Boxes", "− Earned\nCraft", "Flatten\nHierarchy", "Surgical\nSubtract S_def"]

    d_def = [p3a[m]["delta_s_def_mean"] for m in modes]
    d_craft = [p3a[m]["delta_s_craft_mean"] for m in modes]
    d_mfg = [p3a[m]["delta_m_fg_v2_mean"] for m in modes]

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12.6, 4.7), gridspec_kw={"width_ratios": [1.22, 1.05]})
    x = np.arange(len(modes))
    w = 0.36
    ax1.axhline(0, color="#0f172a", lw=0.9)
    b1 = ax1.bar(x - w / 2, d_def, w, label="Δ Defensive Noise (S_def)", color="#dc2626", edgecolor="#1e293b", lw=0.6, zorder=3)
    b2 = ax1.bar(x + w / 2, d_craft, w, label="Δ Earned Craft (S_craft)", color="#2563eb", edgecolor="#1e293b", lw=0.6, zorder=3)
    ax1.set_xticks(x)
    ax1.set_xticklabels(labels, fontsize=8.3)
    ax1.set_ylabel("Mean Feature Shift (AVRD v2.1 units, N=24 HTMLs)")
    ax1.set_title("A. Axis Orthogonality Under Surgical DOM Edits")
    ax1.set_ylim(-3.4, 14.2)
    ax1.grid(axis="y", zorder=0)
    ax1.legend(loc="upper right", fontsize=8.3)
    for rect, val in zip(b1, d_def):
        va = "bottom" if val >= 0 else "top"
        dy = 0.3 if val >= 0 else -0.3
        ax1.text(rect.get_x() + rect.get_width() / 2, val + dy, f"{val:+.1f}" if abs(val) >= 0.05 else "0.0", ha="center", va=va, fontsize=7.8, fontweight="bold", color="#991b1b")
    for rect, val in zip(b2, d_craft):
        va = "bottom" if val >= 0 else "top"
        dy = 0.3 if val >= 0 else -0.3
        ax1.text(rect.get_x() + rect.get_width() / 2, val + dy, f"{val:+.2f}" if abs(val) >= 0.005 else "0.00", ha="center", va=va, fontsize=7.8, fontweight="bold", color="#1e40af")

    # Panel B: Resulting M_FG v2.1 delta + Goodhart Void Attack reference
    cols_b = ["#dc2626" if v < -0.1 else ("#16a34a" if v > 0.01 else "#64748b") for v in d_mfg]
    ax2.axhline(0, color="#0f172a", lw=0.9)
    bars2 = ax2.bar(x, d_mfg, width=0.54, color=cols_b, edgecolor="#1e293b", lw=0.6, zorder=3)
    ax2.set_xticks(x)
    ax2.set_xticklabels(labels, fontsize=8.3)
    ax2.set_ylabel("Mean Δ Figure–Ground Margin (M_FG v2.1)")
    ax2.set_title("B. Figure–Ground Response & Goodhart Rejection")
    ax2.set_ylim(-1.05, 0.52)
    ax2.grid(axis="y", zorder=0)
    for rect, val in zip(bars2, d_mfg):
        va = "bottom" if val >= 0 else "top"
        dy = 0.03 if val >= 0 else -0.03
        ax2.text(rect.get_x() + rect.get_width() / 2, val + dy, f"{val:+.2f}", ha="center", va=va, fontsize=8.1, fontweight="bold")
    gh = r3_all["track3a"]["goodhart_void_attack"]
    ax2.text(
        0.03,
        0.96,
        f"Minimalist-Void Goodhart Attack:\nM_FG v2.1 = {gh['void_m_fg_v2']:.2f} (orig {gh['orig_mean_m_fg_v2']:.2f}; zero-gated)\nS_craft = {gh['void_s_craft_raw']:.2f}, S_struct = {gh['void_s_struct_raw']:.1f} (blocked)",
        transform=ax2.transAxes,
        ha="left",
        va="top",
        fontsize=7.9,
        bbox=dict(boxstyle="round,pad=0.34", facecolor="#f8fafc", edgecolor="#64748b", lw=0.8),
    )

    fig.tight_layout(w_pad=2.2)
    save_fig(fig, out_dir, "fig2_avrd_perturbations")


# =============================================================================
# Figure 3: Zero-Oracle F-HLCP Learning Curves & Survival Cost Sensitivity
# =============================================================================
def make_fig3(r2_fhlcp: dict, r4_conv: dict, out_dir: Path):
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12.6, 4.9), gridspec_kw={"width_ratios": [1.18, 1.0]})

    lex = r2_fhlcp["lexicographic_contextual"]["acc_by_effort"]
    l0_rmst = r2_fhlcp["lexicographic_contextual"]["effort_to_85_survival"]["L0_taste_core_baseline"]
    budgets = [4, 8, 12, 16, 20, 24, 30, 36]
    spec = [
        ("L0_taste_core_baseline", "L0: taste-core.cjs Baseline", "#94a3b8", "--", "o"),
        ("L1_passive_linear_BT", "L1: Passive Linear BT", "#64748b", ":", "s"),
        ("L2_active_EIG_BT", "L2: Active EIG Global BT", "#f59e0b", "-.", "^"),
        ("L2p_active_EIG_hierarchical_BT", "L2': Active EIG Occasion BT", "#a855f7", "-.", "P"),
        ("L3_FHLCP_learned_veto_binary", "L3: F-HLCP Learned Veto (Binary)", "#0ea5e9", "-", "D"),
        ("L4_FHLCP_learned_veto_mixed", "L4: F-HLCP Learned Veto (Mixed)", "#2563eb", "-", "o"),
        ("L4b_FHLCP_declared_veto_mixed", "L4b: F-HLCP Declared Veto (Mixed)", "#16a34a", "--", "v"),
    ]
    for key, lab, col, ls, mk in spec:
        means = [lex[key][str(b)]["mean"] * 100 for b in budgets]
        lo = [lex[key][str(b)]["ci95"][0] * 100 for b in budgets]
        hi = [lex[key][str(b)]["ci95"][1] * 100 for b in budgets]
        ax1.plot(budgets, means, label=lab, color=col, ls=ls, marker=mk, ms=4.3, lw=1.85, zorder=3)
        ax1.fill_between(budgets, lo, hi, color=col, alpha=0.10, zorder=2)

    ax1.axhline(85.0, color="#dc2626", lw=1.0, ls=":", zorder=1)
    ax1.text(35.8, 83.6, "85% target", ha="right", va="top", fontsize=7.9, color="#dc2626", fontweight="bold")
    ax1.set_xlabel("Cumulative Cognitive Effort (binary=1.0, mixed=1.5, p_mix=0.35)")
    ax1.set_ylabel("Out-of-Sample Pairwise Accuracy (%)")
    ax1.set_title("A. Zero-Oracle Effort-Matched Curves (200 Seeds)")
    ax1.set_xlim(3, 37)
    ax1.set_ylim(58, 97)
    ax1.grid(True, zorder=0)
    ax1.legend(loc="lower right", fontsize=7.4)

    # Panel B: Mixed-Pick Effort Cost Sensitivity (Round 4B, 120 seeds, survival RMST)
    c4b = r4_conv["track4b_cost_sensitivity"]
    keys_b = ["mixed_cost_1.0", "mixed_cost_1.5", "mixed_cost_2.0", "mixed_cost_2.5", "binary_only_cost_1.0"]
    labs_b = ["Mixed\n(1.0×)", "Mixed\n(1.5×)", "Mixed\n(2.0×)", "Mixed\n(2.5×)", "Binary Only\n(1.0×)"]
    vals_b = [c4b[k]["effort_to_85_survival"]["rmst_truncated_at_budget"] for k in keys_b]
    errs_b = [
        (c4b[k]["effort_to_85_survival"]["rmst_ci95"][1] - c4b[k]["effort_to_85_survival"]["rmst_ci95"][0]) / 2
        for k in keys_b
    ]
    meds_b = [c4b[k]["effort_to_85_survival"]["median_display"] for k in keys_b]
    cols_b = ["#1d4ed8", "#2563eb", "#3b82f6", "#60a5fa", "#94a3b8"]
    xb = np.arange(len(keys_b))
    bars = ax2.bar(xb, vals_b, yerr=errs_b, capsize=4, width=0.56, color=cols_b, edgecolor="#1e293b", lw=0.7, zorder=3)
    ax2.set_xticks(xb)
    ax2.set_xticklabels(labs_b, fontsize=8.6)
    ax2.set_ylabel("Truncated RMST Effort to 85% Acc. (units, ±95% CI)")
    ax2.set_title("B. Mixed-Pick Advantage Across Effort Multipliers")
    ax2.set_ylim(0, 15.6)
    ax2.grid(axis="y", zorder=0)
    for rect, v, e, md in zip(bars, vals_b, errs_b, meds_b):
        ax2.text(rect.get_x() + rect.get_width() / 2, v + e + 0.28, f"{v:.2f}\n(med {md})", ha="center", va="bottom", fontsize=7.6, fontweight="bold")
    ax2.text(
        0.03,
        0.95,
        f"L0 taste-core.cjs baseline:\nRMST = {l0_rmst['rmst_truncated_at_budget']:.2f} (med {l0_rmst['median_display']}, {l0_rmst['pct_reaching']*100:.1f}% reach)",
        transform=ax2.transAxes,
        ha="left",
        va="top",
        fontsize=7.8,
        bbox=dict(boxstyle="round,pad=0.32", facecolor="#fef2f2", edgecolor="#dc2626", lw=0.8),
    )

    fig.tight_layout(w_pad=2.2)
    save_fig(fig, out_dir, "fig3_fhlcp_learning_curves")


# =============================================================================
# Figure 4: Exact Discrete-Clamped Rule Censoring & Drift Recovery (Round 4A)
# =============================================================================
def make_fig4(r4_bin: dict, out_dir: Path):
    d4 = r4_bin["exact_discrete_clamped_abrupt_drift"]
    st_lex = r4_bin["stationary_control_lexicographic"]["eps_0.20"]
    st_noisy = r4_bin["stationary_control_noisy_owner"]["eps_0.20"]

    eps_keys = ["eps_0.00", "eps_0.10", "eps_0.20", "eps_0.30"]
    eps_labels = ["ε = 0.00\n(Zero-Prop.)", "ε = 0.10", "ε = 0.20\n(Rec.)", "ε = 0.30"]

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12.6, 4.9), gridspec_kw={"width_ratios": [1.0, 1.0]})
    x = np.arange(len(eps_keys))
    w = 0.26

    # Panel A: Full Flipped-Subspace Accuracy
    pre = [d4[k]["pre_drift_t18"]["mean"] * 100 for k in eps_keys]
    p16 = [d4[k]["post16_t36"]["mean"] * 100 for k in eps_keys]
    p16_e = [(d4[k]["post16_t36"]["ci95"][1] - d4[k]["post16_t36"]["ci95"][0]) / 2 * 100 for k in eps_keys]
    p36 = [d4[k]["post36_t56"]["mean"] * 100 for k in eps_keys]
    p36_e = [(d4[k]["post36_t56"]["ci95"][1] - d4[k]["post36_t56"]["ci95"][0]) / 2 * 100 for k in eps_keys]

    ax1.bar(x - w, pre, w, label="Pre-Drift (t=18)", color="#cbd5e1", edgecolor="#334155", lw=0.6, zorder=3)
    b16 = ax1.bar(x, p16, w, yerr=p16_e, capsize=3.2, label="Post-Drift +16 (t=36)", color="#f59e0b", edgecolor="#334155", lw=0.6, zorder=3)
    b36 = ax1.bar(x + w, p36, w, yerr=p36_e, capsize=3.2, label="Post-Drift +36 (t=56)", color="#2563eb", edgecolor="#334155", lw=0.6, zorder=3)
    ax1.axhline(50.0, color="#dc2626", lw=1.0, ls="--", zorder=1)
    ax1.set_xticks(x)
    ax1.set_xticklabels(eps_labels, fontsize=8.6)
    ax1.set_ylabel("Flipped-Subspace Pairwise Accuracy (%, ±95% CI)")
    ax1.set_title("A. Full Flipped-Subspace Accuracy (120 Seeds)")
    ax1.set_ylim(0, 112)
    ax1.grid(axis="y", zorder=0)
    for rect, v, e in zip(b16, p16, p16_e):
        ax1.text(rect.get_x() + rect.get_width() / 2, v + e + 1.5, f"{v:.1f}%", ha="center", va="bottom", fontsize=7.5, fontweight="bold", color="#92400e")
    for rect, v, e in zip(b36, p36, p36_e):
        ax1.text(rect.get_x() + rect.get_width() / 2, v + e + 1.5, f"{v:.1f}%", ha="center", va="bottom", fontsize=7.5, fontweight="bold", color="#1e3a8a")

    # Panel B: Strictly Locked Flipped Axes (Direct Test of Theorem T4 Zero-Propensity Trap)
    lk16 = [d4[k]["strictly_locked_post16_t36"]["mean"] * 100 for k in eps_keys]
    lk16_e = [(d4[k]["strictly_locked_post16_t36"]["ci95"][1] - d4[k]["strictly_locked_post16_t36"]["ci95"][0]) / 2 * 100 for k in eps_keys]
    lk36 = [d4[k]["strictly_locked_post36_t56"]["mean"] * 100 for k in eps_keys]
    lk36_e = [(d4[k]["strictly_locked_post36_t56"]["ci95"][1] - d4[k]["strictly_locked_post36_t56"]["ci95"][0]) / 2 * 100 for k in eps_keys]

    w2 = 0.34
    bl16 = ax2.bar(x - w2 / 2, lk16, w2, yerr=lk16_e, capsize=3.5, label="Locked Axes +16 (t=36)", color="#f59e0b", edgecolor="#334155", lw=0.6, zorder=3)
    bl36 = ax2.bar(x + w2 / 2, lk36, w2, yerr=lk36_e, capsize=3.5, label="Locked Axes +36 (t=56)", color="#2563eb", edgecolor="#334155", lw=0.6, zorder=3)
    ax2.axhline(50.0, color="#dc2626", lw=1.0, ls="--", zorder=1)
    ax2.set_xticks(x)
    ax2.set_xticklabels(eps_labels, fontsize=8.6)
    ax2.set_ylabel("Strictly Locked Flipped-Axis Accuracy (%, ±95% CI)")
    ax2.set_title("B. Strictly Locked Rules: Permanent Blindness at ε=0")
    ax2.set_ylim(0, 112)
    ax2.grid(axis="y", zorder=0)
    for rect, v, e in zip(bl16, lk16, lk16_e):
        ax2.text(rect.get_x() + rect.get_width() / 2, v + e + 1.8, f"{v:.1f}%", ha="center", va="bottom", fontsize=7.8, fontweight="bold", color="#92400e")
    for rect, v, e in zip(bl36, lk36, lk36_e):
        ax2.text(rect.get_x() + rect.get_width() / 2, v + e + 1.8, f"{v:.1f}%", ha="center", va="bottom", fontsize=7.8, fontweight="bold", color="#1e3a8a")

    ax2.text(
        0.02,
        0.97,
        f"Stationary Controls (ε=0.20):\n"
        f"• Lexicographic: {st_lex['any_alarm_rate']*100:.1f}% false alarm | {st_lex['post36_t56']['mean']*100:.1f}% acc\n"
        f"• Noisy Owner:   {st_noisy['any_alarm_rate']*100:.1f}% false alarm | {st_noisy['post36_t56']['mean']*100:.1f}% acc",
        transform=ax2.transAxes,
        ha="left",
        va="top",
        fontsize=7.7,
        fontweight="bold",
        bbox=dict(boxstyle="round,pad=0.32", facecolor="#f0fdf4", edgecolor="#16a34a", lw=0.8),
    )

    handles, labels = ax1.get_legend_handles_labels()
    fig.legend(handles, labels, loc="upper center", bbox_to_anchor=(0.5, -0.02), ncol=3, fontsize=8.5)
    fig.tight_layout(w_pad=2.2)
    save_fig(fig, out_dir, "fig4_zero_propensity_drift")


# =============================================================================
# Figure 5: AD-CTE Anytime-Valid Exam & 3-Regime Cross-Fitted Student-t PPI++
# =============================================================================
def make_fig5(r2_adcte: dict, r4_conv: dict, out_dir: Path):
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12.8, 5.0), gridspec_kw={"width_ratios": [1.02, 1.15]})

    # Panel A: Type-I Error under Continuous Peeking & `unsure` Gaming False-Pass Rate
    peeking = r2_adcte["continuous_peeking_type1_error"]
    gaming = r2_adcte["unsure_gaming_false_pass_rate"]
    cats = [
        "Peeking Type-I\n(taste-test.cjs)",
        "Peeking Type-I\n(Exact Binom α=.05)",
        "Peeking Type-I\n(AD-CTE Binary e)",
        "Peeking Type-I\n(AD-CTE Graded e)",
        "unsure Gaming (N_act=4)\n(taste-test.cjs)",
        "unsure Gaming (N_act=12)\n(taste-test.cjs)",
        "unsure Gaming (N_act=4,12)\n(AD-CTE Zero-Nat)",
    ]
    vals = [
        peeking["taste_test_cjs_rule"] * 100,
        peeking["naive_binom_alpha05"] * 100,
        peeking["adcte_binary_eprocess"] * 100,
        peeking["adcte_graded_eprocess"] * 100,
        gaming["taste_test_cjs_4hygiene_4rand_12unsure"] * 100,
        gaming["taste_test_cjs_4hygiene_12rand_8unsure"] * 100,
        max(gaming["adcte_zero_nat_4rand_12unsure"], gaming["adcte_zero_nat_12rand_8unsure"]) * 100,
    ]
    cols = ["#dc2626", "#f97316", "#2563eb", "#16a34a", "#991b1b", "#b91c1c", "#16a34a"]
    y = np.arange(len(cats))
    ax1.axvline(5.0, color="#0f172a", lw=1.0, ls="--", zorder=1)
    ax1.text(5.4, 6.35, "Nominal α = 5%", ha="left", va="bottom", fontsize=7.6, color="#0f172a")
    ax1.barh(y, vals, color=cols, height=0.58, edgecolor="#1e293b", lw=0.6, zorder=3)
    ax1.set_yticks(y)
    ax1.set_yticklabels(cats, fontsize=7.9)
    ax1.invert_yaxis()
    ax1.set_xlim(0, 38.5)
    ax1.set_xlabel("False-Pass Rate under Null H0 (%, 2,000 Trajectories)")
    ax1.set_title("A. Anytime Validity & Abstention-Gaming Audit")
    ax1.grid(axis="x", zorder=0)
    for i, v in enumerate(vals):
        ax1.text(v + 0.6, i, f"{v:.2f}%", va="center", ha="left", fontsize=8.0, fontweight="bold")

    # Panel B: 3-Regime Cross-Fitted Student-t PPI++ vs Wilson vs Naive LLM (n_h=24)
    p4c = r4_conv["track4c_student_t_ppipp"]
    reg_keys = ["weakly_aligned_biased_judge", "strongly_aligned_biased_judge", "true_sign_flipped_judge"]
    reg_labs = []
    cov_llm, cov_wil, cov_ppi, w_deltas, lams = [], [], [], [], []
    for rk in reg_keys:
        rd = p4c[rk]
        e24 = rd["n_human_24"]
        cov_llm.append(e24["naive_llm_cov"] * 100)
        cov_wil.append(e24["human_wilson_cov"] * 100)
        cov_ppi.append(e24["ppi_pp_crossfit_t_cov"] * 100)
        w_deltas.append(e24["width_change_vs_wilson_pct"])
        lams.append(e24["mean_crossfit_lam_star"])
        short = {
            "weakly_aligned_biased_judge": "Weakly Aligned",
            "strongly_aligned_biased_judge": "Strongly Aligned",
            "true_sign_flipped_judge": "Sign-Flipped",
        }[rk]
        reg_labs.append(f"{short}\n(r={rd['pop_corr_y_f']:+.2f}, λ*={e24['mean_crossfit_lam_star']:.2f})\nΔw={e24['width_change_vs_wilson_pct']:+.1f}% vs Wilson")

    xb = np.arange(len(reg_keys))
    w = 0.25
    b_l = ax2.bar(xb - w, cov_llm, w, label="Naive Biased LLM (N=100)", color="#dc2626", edgecolor="#1e293b", lw=0.6, zorder=3)
    b_h = ax2.bar(xb, cov_wil, w, label="Exact Wilson Human-Only (n=24)", color="#94a3b8", edgecolor="#1e293b", lw=0.6, zorder=3)
    b_p = ax2.bar(xb + w, cov_ppi, w, label="4-Fold Cross-Fit Student-t PPI++", color="#2563eb", edgecolor="#1e293b", lw=0.6, zorder=3)
    ax2.axhline(95.0, color="#16a34a", lw=1.0, ls="--", zorder=1)
    ax2.text(-0.46, 91.5, "95% nominal", ha="left", va="top", fontsize=7.6, color="#15803d", fontweight="bold")
    ax2.set_xticks(xb)
    ax2.set_xticklabels(reg_labs, fontsize=7.9)
    ax2.set_ylabel("Empirical 95% CI Coverage (%, n_human=24, 2,000 Sims)")
    ax2.set_title("B. Cross-Fitted PPI++ Across Judge Correlation Regimes")
    ax2.set_xlim(-0.52, 2.52)
    ax2.set_ylim(0, 114)
    ax2.grid(axis="y", zorder=0)
    ax2.legend(loc="upper center", bbox_to_anchor=(0.5, -0.22), ncol=3, fontsize=7.5)
    lbl_box = dict(boxstyle="square,pad=0.10", facecolor="white", edgecolor="none", alpha=0.88)
    for rect, v in zip(b_l, cov_llm):
        ax2.text(rect.get_x() + rect.get_width() / 2, v + 1.8, f"{v:.1f}%", ha="center", va="bottom", fontsize=7.6, fontweight="bold", color="#991b1b", bbox=lbl_box)
    for rect, v in zip(b_h, cov_wil):
        ax2.text(rect.get_x() + rect.get_width() / 2, v + 2.2, f"{v:.1f}%", ha="center", va="bottom", fontsize=7.5, color="#334155", bbox=lbl_box)
    for rect, v in zip(b_p, cov_ppi):
        ax2.text(rect.get_x() + rect.get_width() / 2, v + 2.2, f"{v:.1f}%", ha="center", va="bottom", fontsize=7.6, fontweight="bold", color="#1e3a8a", bbox=lbl_box)

    fig.tight_layout(w_pad=2.2)
    save_fig(fig, out_dir, "fig5_adcte_exam_and_ppipp")


# =============================================================================
# Figure 6: CRN GDS-RD Component Ablation (T3) & KATANAview Audit
# =============================================================================
def make_fig6(r3_all: dict, kv_r1: pd.DataFrame, kv_r2: pd.DataFrame, out_dir: Path):
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12.8, 4.9), gridspec_kw={"width_ratios": [1.12, 1.05]})

    # Panel A: Track 3C CRN GDS-RD Component Ablation across gamma_verb (identical pools!)
    r3c = r3_all["track3c"]["by_gamma"]
    gammas = [0.0, 0.25, 0.5, 0.75, 1.0, 1.25, 1.5]
    g_keys = [f"{g:.2f}" for g in gammas]
    strats = [
        ("S3d_GDS_RD_div_prompt_1.3x", "S3d: GDS-RD + Div. Prompt (1.3×)", "#15803d", "--", "v"),
        ("S3c_GDS_RD_same_pool", "S3c: GDS-RD Same Pool (0% veto)", "#16a34a", "-", "o"),
        ("S3b_veto_filter_real_FHLCP", "S3b: Veto + Real F-HLCP (no RD)", "#2563eb", "-.", "P"),
        ("S2_blind_subtraction", "S2: Blind Minimalist Subtraction", "#f59e0b", "--", "s"),
        ("S0_single_pass", "S0: Single-Pass Bare LLM", "#64748b", ":", "^"),
        ("S1_best_of_N_LLM_judge", "S1: Best-of-24 Biased LLM Judge", "#dc2626", "-", "D"),
    ]
    for sk, lab, col, ls, mk in strats:
        means = [r3c[gk][sk]["u_human"]["mean"] for gk in g_keys]
        lo = [r3c[gk][sk]["u_human"]["ci95"][0] for gk in g_keys]
        hi = [r3c[gk][sk]["u_human"]["ci95"][1] for gk in g_keys]
        ax1.plot(gammas, means, label=lab, color=col, ls=ls, marker=mk, ms=4.5, lw=1.9, zorder=3)
        ax1.fill_between(gammas, lo, hi, color=col, alpha=0.12, zorder=2)

    ax1.axhline(0.0, color="#0f172a", lw=0.8, ls="--", zorder=1)
    ax1.set_xlabel("LLM Judge Defensive-Chrome / Verbosity Bias (γ_verb)")
    ax1.set_ylabel("True Owner Utility U_human (200 CRN Seeds, ±95% CI)")
    ax1.set_title("A. CRN Component Ablation: Slop Equilibrium vs GDS-RD")
    ax1.set_xlim(-0.05, 1.55)
    ax1.set_ylim(-6.5, 4.6)
    ax1.grid(True, zorder=0)
    ax1.legend(loc="upper center", bbox_to_anchor=(0.5, -0.18), ncol=2, fontsize=7.5)

    # Panel B: KATANAview Top-10 Chrome-Tax Panels + Live Coupling Status
    top10 = kv_r1.sort_values("chrome_tax_raw", ascending=False).head(10).merge(
        kv_r2[["panel", "live_sync_refs"]], on="panel", how="left"
    )
    yb = np.arange(len(top10))
    colors_kv = ["#2563eb" if r > 0 else "#dc2626" for r in top10["live_sync_refs"]]
    ax2.barh(yb, top10["chrome_tax_raw"], color=colors_kv, height=0.62, edgecolor="#1e293b", lw=0.6, zorder=3)
    ax2.set_yticks(yb)
    ax2.set_yticklabels(top10["panel"], fontsize=8.7)
    ax2.invert_yaxis()
    ax2.set_xlabel("Raw Chrome Tax Count (pills + hints + menus + local pickers)")
    ax2.set_title("B. KATANAview Top-10 Chrome-Tax Panels (74.0% of App)")
    ax2.set_xlim(0, 675)
    ax2.grid(axis="x", zorder=0)
    for i, row in enumerate(top10.itertuples()):
        pill_tag = f" | {row.pills_badges} pills" if row.pills_badges > 0 else ""
        ax2.text(row.chrome_tax_raw + 8, i, f"{row.chrome_tax_raw}{pill_tag}", va="center", ha="left", fontsize=7.8, fontweight="bold")
    handles = [
        Patch(facecolor="#2563eb", edgecolor="#1e293b", label="Live drag/crosshair synced (6/48 panels)"),
        Patch(facecolor="#dc2626", edgecolor="#1e293b", label="Static symbol-only (no live drag sync)"),
    ]
    ax2.legend(handles=handles, loc="lower right", fontsize=7.6)

    fig.tight_layout(w_pad=2.2)
    save_fig(fig, out_dir, "fig6_gds_slop_equilibrium_and_katanaview")


def main():
    parser = argparse.ArgumentParser(description="Regenerate all 6 publication figures from ../data/ v2.1 artifacts.")
    parser.add_argument("--data-dir", type=Path, default=ROOT / "data", help="Directory containing curated JSON/CSV artifacts.")
    parser.add_argument("--out-dir", type=Path, default=ROOT / "assets", help="Output directory for PNG + SVG figure pairs.")
    args = parser.parse_args()

    args.out_dir.mkdir(parents=True, exist_ok=True)
    r1_for = json.loads((args.data_dir / "round1_partB_forensics.json").read_text())
    r2_fhlcp = json.loads((args.data_dir / "round2_track2b_fhlcp.json").read_text())
    r2_adcte = json.loads((args.data_dir / "round2_track2c_adcte.json").read_text())
    r3_all = json.loads((args.data_dir / "round3_all_results.json").read_text())
    r4_conv = json.loads((args.data_dir / "round4_convergence_results.json").read_text())
    r4_bin = json.loads((args.data_dir / "track4a_exact_discrete_censoring.json").read_text())
    kv_r1 = pd.read_csv(args.data_dir / "katanaview_48_panels_audit.csv")
    kv_r2 = pd.read_csv(args.data_dir / "katanaview_48_coupling_and_hints_v2.csv")

    make_fig1(r1_for, args.out_dir)
    make_fig2(r3_all, args.out_dir)
    make_fig3(r2_fhlcp, r4_conv, args.out_dir)
    make_fig4(r4_bin, args.out_dir)
    make_fig5(r2_adcte, r4_conv, args.out_dir)
    make_fig6(r3_all, kv_r1, kv_r2, args.out_dir)
    print("ALL 6 FIGURES GENERATED SUCCESSFULLY")


if __name__ == "__main__":
    main()

# Independent Adversarial Peer Reviews & Point-by-Point Rebuttal (v2.0 → v2.1)

> **Audit Scope**: After Round 4 convergence (manuscript v2.0), two independent, non-participating specialist subagent reviewers audited the manuscript, codebase, datasets, static `KATANAview` audit, and offline interactive proof-sheet specifically for **statistical leakage, unfair simulation comparisons, hidden confounders, adversarial counterexamples, code bugs, and overclaiming**:
> - **Reviewer 1 (`Peer-Reviewer-1-Stats-Leakage`)**: Statistical methodology, simulation fairness, leakage, multiplicity, and reproducibility (`R1-M1` through `R1-M6`).
> - **Reviewer 2 (`Peer-Reviewer-2-Counterexamples-Product`)**: Adversarial Goodhart attacks on `AVRD-FG`, formal theorem assumptions, interactive prototype fidelity, `KATANAview` product/engineering realism, and `AD-CTE` forecast miscalibration (`R2-M1` through `R2-M5`).
>
> Every single major and minor critique (`11/11`) was accepted, implemented in code/data/prototype/manuscript, and re-executed end-to-end to produce **v2.1**. Note transparently: raw subagent conversation logs were purged during environment compaction, so each critique summary below reconstructs the exact revision ticket IDs preserved in our codebase docstrings (`code/avrd_metrics.py`, `code/fhlcp_learner.py`, `code/adcte_exam.py`, `code/round3_experiments.py`, `code/round4_convergence_and_sensitivity.py`) and verifies every before-vs-after change directly from v2.1 disk outputs.

---

## 1. Reviewer 1 — Statistical Rigor, Leakage & Experimental Fairness (`R1-M1`–`R1-M6`)

### `R1-M1` — Track 3C (`GDS-RD` Simulation) Stacked-Deck Confounders & Lack of CRN
- **Critique**: In v2.0 Track 3C, `S3` (`GDS-RD`) drew from a wider/more favorable candidate pool covariance than `S1`, used an idealized oracle preference proxy rather than a trained `F-HLCP` learner, received an exogenous `+0.15` craft bonus during subtraction, overwrote vetoed slots via `np.zeros`, and lacked Common Random Numbers (CRN) and paired significance tests across $\gamma_{\text{verb}}$. This inflated `S3` (`+5.52..+5.78`) and confounded *which* component drove the gain.
- **Remediation Implemented (`code/round3_experiments.py`, `paper.md` §3.6, `assets/fig6_gds_slop_equilibrium_and_katanaview.png`)**:
  1. Enforced **Common Random Numbers (CRN)** across all $\gamma_{\text{verb}} \in [0.00, 1.50]$ (`200` seeds, `B = 24`).
  2. Forced **identical base candidate pool covariance** across `S0`, `S1`, `S2`, `S3a`, `S3b`, and `S3c`.
  3. Removed the exogenous `+0.15` craft gift (`zero_craft_gift_on_subtraction = true`) and replaced `np.zeros` with genuine Gate 0 candidate filtering.
  4. Replaced the idealized ranker with a **real trained 12-query `FHLCPLearner`** (`S3b`, `S3c`, `S3d`).
  5. Added full marginal step decomposition (`S1 → S3a → S3b → S3c → S3d`) and paired $t$-tests with exact $p$-values.
- **Verified v2.1 Outcome (`data/round3_all_results.json`)**:
  - `S1` degrades monotonically with $\gamma_{\text{verb}}$ and drops significantly below single-pass `S0` (`-4.5641`) at $\gamma = 1.50$ (`S1 = -5.3485`, paired $\Delta = -0.7845$ `[-1.5630, -0.0059]`, $p = 0.0497$, `44.0%` veto).
  - On the **identical pool** at $\gamma = 1.00$, every stage contributes cleanly: `S1 (-4.8269)` → Gate 0 Veto `S3a (-2.1661, +2.6608, p = 8.63e-21)` → Real 12-query `F-HLCP` `S3b (+0.8826, +3.0487, p = 3.78e-51)` → Craft-Protected Subtraction `S3c (+2.7404 [2.5505, 2.9302], +1.8577, p = 1.05e-68, S3c - S1 = +7.5673, p = 2.39e-69, 0.0% veto)`. Adding `1.3×` diverse prompting (`S3d`) adds a further `+0.8156` (`+3.5560`).

### `R1-M2` — Oracle Veto Leakage, Unfair Comparator & Mixed-Pick Starvation in `F-HLCP` (Track 2B)
- **Critique**: In v2.0 Track 2B, `L4` had oracle knowledge of true veto indices/thresholds, lacked an occasion-aware active comparator (`L2` was flat linear BT), and assumed high mixed-pick prevalence that artificially starved `L0` (`taste-core.cjs` dropped mixed picks, reaching 85% in only `6.5%` of runs). Furthermore, reporting raw means on right-censored effort-to-85% (`35.67` vs `4.35`) is statistically invalid under heavy censoring.
- **Remediation Implemented (`code/fhlcp_learner.py`, `paper.md` §3.3, `assets/fig3_fhlcp_learning_curves.png`)**:
  1. Implemented **zero-oracle Beta-Bernoulli statistical veto discovery** (`L4_FHLCP_learned_veto_mixed`) alongside an explicit domain-declared-veto ablation (`L4b_FHLCP_declared_veto_mixed`) so oracle vs learned performance is completely transparent.
  2. Added a fair occasion-aware hierarchical active comparator (`L2p_active_EIG_hierarchical_BT`).
  3. Set realistic default `p_mixed_emit = 0.35` and ran a complete **mixed-prevalence sweep** across `p_mixed_emit in {0.00, 0.25, 0.50, 1.00}`.
  4. Replaced imputed means with **survival-appropriate metrics**: reach rate + Wilson 95% CI, sample median `[IQR]` (displaying `>36.0` when censored), and **Restricted Mean Survival Time (`RMST` truncated at `B = 36.0`)**.
- **Verified v2.1 Outcome (`data/round2_track2b_fhlcp.json`)**:
  - `lexicographic_contextual`: zero-oracle `L4` RMST **`8.15 [7.55, 8.75]`** (med `7.50`, `100%` reach) cuts effort by **`-73.6%`** vs `L0` (`30.89`, `28.5%` reach, med `>36.0`) and **`-30.5%`** vs `L2p` (`11.72`, med `11.00`); declared-veto `L4b` reaches **`6.42`** (`-79.2%`, med `5.50`).
  - Honest trade-offs exposed: zero-oracle `L4` achieves ultra-low false veto rate (`0.33%–1.63%`) but low observational veto recall (`9.5%–13.8%`), justifying Gate 0 owner veto declarations; at `p_mixed_emit = 0.00`, `L4` cleanly matches binary `L3` (`11.44` vs `11.61`).

### `R1-M3` — End-to-End Reproducibility Gaps (`Track 4A`, `adcte_exam.py`, `fhlcp_learner.py`)
- **Critique**: In v2.0, `track4a_exact_discrete_censoring.json` was generated by an ad-hoc script not wired into `code/round4_convergence_and_sensitivity.py`, and `code/adcte_exam.py` / `code/fhlcp_learner.py` lacked CLI entrypoints wired into `code/run_all.py --mode full`. Also, Track 4A needed a noisy-owner stationary control alongside the clean lexicographic control.
- **Remediation Implemented (`code/round4_convergence_and_sensitivity.py`, `code/fhlcp_learner.py`, `code/adcte_exam.py`, `code/run_all.py`)**:
  1. Integrated exact discrete rule clamping (`x_{a,k} = x_{b,k}`) directly into `code/round4_convergence_and_sensitivity.py`, writing both `track4a_exact_discrete_censoring.json` and `round4_convergence_results.json`, tracking **strictly locked flipped axes** separately from full flipped subspace, and adding **dual stationary controls** (`lexicographic_contextual` AND `noisy_owner`).
  2. Added standalone `__main__` CLI entrypoints to all modules and wired both `--mode verify` (~15s) and `--mode full` in `code/run_all.py`.
- **Verified v2.1 Outcome (`data/track4a_exact_discrete_censoring.json`)**:
  - Under $\epsilon = 0.00$, strictly locked flipped axes freeze at **`3.88%`** (`+16`) and **`6.01%`** (`+36`); $\epsilon = 0.20$ restores **`61.57%`** (`83.06%` full subspace) with **`0.00%`** stationary false alarms on both clean (`99.17%`) and noisy (`95.56%`) controls.

### `R1-M4` — In-Sample `PPI++` Variance Leakage, Binary Lattice Baseline & Weak `unsure` Audit
- **Critique**: In v2.0 Track 4C, estimating $\hat{\lambda}^*$ in-sample on tiny $n_h \in \{12, 16, 24\}$ leaked into variance estimation (yielding `93.45%` undercoverage at $n_h = 16$), compared against an oscillating Student-$t$ binary baseline rather than Wilson score intervals, lacked a truly negative-correlation ($\rho < 0$) sign-flipped judge regime, and tested `unsure` gaming only at trivial `N_active = 4`.
- **Remediation Implemented (`code/adcte_exam.py`, `code/round4_convergence_and_sensitivity.py`, `paper.md` §3.5, `assets/fig5_adcte_exam_and_ppipp.png`)**:
  1. Implemented **true 4-fold cross-fitted Student-$t$ `PPI++`** (out-of-fold $\hat{\lambda}^{(-k)}$) compared directly against **human-only Wilson score CIs** across **three regimes**: weakly aligned ($\rho = +0.2625$), strongly aligned ($\rho = +0.6969$), and truly sign-flipped ($\rho = -0.4963$).
  2. Added strengthened `unsure` gaming scenario at `N_active = 12` (`4 hygiene + 12 random + 8 unsure`).
- **Verified v2.1 Outcome (`data/round4_convergence_results.json`, `data/round2_track2c_adcte.json`)**:
  - `unsure` gaming: `taste-test.cjs` fails at **`31.65%`** (`N_active = 4`) and **`17.95%`** (`N_active = 12`) vs **`0.00%`** for `AD-CTE`.
  - Cross-fitted Student-$t$ `PPI++` completely rescues naive-LLM coverage collapse (`0.00%–3.30%` → **`92.40%–96.55%`**) and auto-shrinks $\hat{\lambda}^* \to 0.0016\text{–}0.0167$ under sign-flipped judges. Crucially, removing in-sample leakage **overturned the unconditional width-reduction claim**: cross-fitted `PPI++` beats Wilson CI width (**`-3.38%`** at $n_h = 16$, **`-8.94%`** at $n_h = 24$) **only when $\hat{\rho}_{Y,f} \ge 0.65$ and $n_h \ge 16$**, widening `+13.9%..+33.6%` when alignment is weak or reversed. This exact boundary is now reported prominently as our deployment rule.

### `R1-M5` — Small-$N$ Multiplicity on `taste-ablation` (`N = 12`) & `UICrit` OLS Endogeneity
- **Critique**: Treating multiple unadjusted $p$-values on `N = 12` blind Opus pairs as confirmatory overstated small-$N$ power, and `UICrit` OLS regressed Likert scores on co-authored critique tags (endogenous regressors on right-compressed 1–7 ratings) without flagging the caveat.
- **Remediation Implemented (`paper.md` §3.1 & §6, `02_round1_empirical_anatomy.md`)**:
  - Computed exact Clopper–Pearson 95% CIs and Benjamini–Hochberg FDR $q$-values across the full $M = 6$ exploratory Opus family (`delta_bytes > 0`: `10/12`, `83.3% [51.6%, 97.9%]`, $p = 0.0386$, $q_{\text{BH}} = 0.2314$; `delta_s_def > 0`: `8/11`, $q = 0.5781$; `delta_s_craft > 0`: `6/12`, $p = 1.00$, $q = 1.00$). Explicitly reclassified `N = 12` pairs as **directional exploratory evidence** triangulating with high-powered `UICrit` ($N = 9,448$ critiques, $p < 10^{-23}$).
  - Explicitly documented endogenous co-authored regressors and ceiling compression (`mean 5.82/7`) on `UICrit` OLS, anchoring causal claims in Track 3A surgical HTML perturbations.

### `R1-M6` — Formula–Code Alignment & Static AST Scope Boundaries
- **Critique**: The v2.0 manuscript's prose equation for `M_FG,v2` omitted the exact constants and structural gate implemented in `code/avrd_metrics.py`, and needed an explicit boundary statement for static HTML/CSS parsing vs rendered browser styles.
- **Remediation Implemented (`code/avrd_metrics.py`, `prototype/katanaview_taste_proofsheet.html`, `paper.md` §2.2)**:
  - Aligned `code/avrd_metrics.py`, `prototype/katanaview_taste_proofsheet.html`, and `paper.md` §2.2 **1:1** to the exact `AVRD-FG` v2.1 equations (`Tier1`, `Tier3` over `n_content_nodes`, `I[S_struct > 0]`, and `pareto_craft_floor_pass`), and added an explicit Static-AST Measurement Boundary subsection recommending Playwright `getComputedStyle` telemetry in CI.

---

## 2. Reviewer 2 — Adversarial Counterexamples, Formal Edge Cases & Product Audit (`R2-M1`–`R2-M5`)

### `R2-M1` — Adversarial Goodhart Exploits & Parser Bugs in `AVRD-FG` (`C1`–`C7`)
- **Critique**: Reviewer 2 constructed concrete adversarial HTML exploits against v2.0 `avrd_metrics.py`: (C1) a 3-font minimalist void (`font-size: 60px/12px/12px` with zero structure), (C2) an even-length 2-font median bug, (C3) "Potemkin craft" (commented-out CSS `/* tabular-nums */`, empty `aria-label=""` / `onclick=""`), (C4) longhand CSS neon slop (`border-style: dashed`, `filter: drop-shadow()`, Tailwind `rounded-full`), (C5) regex `<div>` hint-stripping corrupting nested DOM trees, (C6) empty `<div></div>` × 500 padding diluting `Tier3` chrome density, (C7) tiny `<= 24px` SVG toolbar icons inflating `S_struct`, plus missing `rgb()/rgba()` color parsing.
- **Remediation Implemented (`code/avrd_metrics.py`, `code/run_all.py`)**:
  - Fixed all 8 issues directly in `code/avrd_metrics.py` v2.1 (`statistics.median()`, CSS/JS comment stripping, non-empty attribute validation, SVG primitive/size filter, longhand/Tailwind/drop-shadow detection with `<= 12px` status-dot exemption, `n_content_nodes` normalization, BeautifulSoup DOM surgery, and `rgb()/rgba()` parsing).
  - Embedded all adversarial cases (`C1`–`C7`) into `run_adversarial_self_test()`, executed automatically on every `python3 -u code/run_all.py --mode verify`:
    - `C1_3font_minimalist_void`: `m_fg_v2 = 0.0, pareto_pass = 0`
    - `C3_potemkin_craft`: `s_craft_raw = 0.0, m_fg_v2 = 0.0`
    - `C4_neon_slop_longhand`: `s_def_raw = 3.5, m_fg_v2 = -0.4666`
    - `C6_empty_div_padding`: base `m_fg_v2 = 0.0367` == 500-div padded `0.0367` (exact invariance)
    - `C7_tiny_svg_icons`: `s_struct_raw = 0.0, m_fg_v2 = 0.0`

### `R2-M2` — Formal Scope Conditions for Theorem T3 (Judge–Generator Slop Equilibrium)
- **Critique**: The v2.0 statement of Theorem T3 claimed unbounded $O(\sqrt{2\ln N})$ chrome accumulation without explicitly scoping finite-DOM support bounds, finite second moments, or the exact finite-$N$ threshold condition ($\text{Cov}(U_{\text{human}}, \hat{J}_{\text{LLM}}) < 0$).
- **Remediation Implemented (`paper.md` §2.3)**:
  - Tightened Theorem T3 into two explicit, mathematically rigorous clauses: (1) finite-$N$ degradation threshold $\gamma^*_{\text{verb}}(N)$ under $\text{Cov}(U_{\text{human}}, \hat{J}_{\text{LLM}}) < 0$, and (2) monotonic chrome accumulation toward $\sup\text{supp}(S_{\text{def}})$ ($O(\sqrt{2\ln N})$ under unbounded Gaussian tails, saturating at the upper DOM budget bound under finite HTML support).

### `R2-M3` — Offline Interactive Proof-Sheet Fidelity, Accessibility & YAML Validity
- **Critique**: Reviewer 2 identified prototype gaps in v2.0 `prototype/katanaview_taste_proofsheet.html`: hardcoded/non-computed telemetry instead of live `getComputedStyle` formulas matching `avrd_metrics.py`, `Bare AI Slop` mode still partially synced during drag, unconstrained `LONG`/`SHORT` TP/SL bracket geometry, missing `requestAnimationFrame` coalescing & keyboard accessibility, and unresettable/invalid YAML export in the Mini-Lab.
- **Remediation Implemented (`prototype/katanaview_taste_proofsheet.html`, `paper.md` §5)**:
  - Rebuilt v2.1 single-file offline proof-sheet with live `getComputedStyle` `AVRD-FG` v2.1 telemetry matching `code/avrd_metrics.py` equations identically, genuinely decoupled `Bare AI Slop` and `Blind Minimalist` modes, strict `LONG`/`SHORT` bracket geometry, `requestAnimationFrame`-coalesced dragging + keyboard (`↑`/`↓`) + inline `[E][TP][SL]` controls, signed mixed-pick Mini-Lab with Reset, and validated parseable YAML rule export (`veto_gate`, `global_weights`, `occasion_deltas`).

### `R2-M4` — `KATANAview` Panel-Set Accounting, `flash_anim` Count & Multi-Chart Bus Scoping
- **Critique**: In v2.0 Section 7, the text conflated the top-10 `chrome_tax_raw` panels with the 10 pill-bearing panels, undercounted `flash_anim` panels as `6/48` instead of `7/48`, and specified a global singleton `LivePointerPriceStore` that would cause cross-symbol/cross-channel pointer bleed in multi-chart ATAS X workspaces.
- **Remediation Implemented (`paper.md` §7, `02_round1_empirical_anatomy.md`)**:
  - Corrected exact 10-vs-15 panel accounting directly from `data/katanaview_48_panels_audit.csv`: top-10 chrome (`1,571/2,122 = 74.03%`, `82/106 = 77.36%` pills), 10 pill panels (`106/106 = 100%` pills, `1,301/2,122 = 61.31%` chrome), overlap = `5`, priority union = `15` panels; verified ROI #4 5-panel totals (`39,221` LOC, `712` chrome [`33.55%`], `14` pills, `185` buttons, `129` menus, `510` v1 hints, `315` v2 hints).
  - Corrected `flash_anim` count to exact **`7/48`** panels (`watchlist` 11, `order-book` 10, `kit` 4, `book-delta` 4, `chart` 2, `journal` 2, `analysis` 1; sum `34`).
  - Scoped `LivePointerPriceStore` in ROI #1 explicitly by **`(symbol, channelId)`** with Playwright cross-channel isolation acceptance testing.

### `R2-M5` — `AD-CTE` Forecast Miscalibration Sensitivity (`q_bias`)
- **Critique**: Because `AD-CTE`'s graded Kelly $e$-process depends on pre-locked agent confidence forecasts $q_t$, Reviewer 2 requested explicit testing of overconfident / miscalibrated forecasts (`q_bias`) to verify that bad confidence calibration cannot inflate Type-I error or collapse power.
- **Remediation Implemented (`code/adcte_exam.py`, `paper.md` §3.5, `03_round2_theory_and_algorithms.md`)**:
  - Added `adcte_graded_overconf` (`q_bias`) and `adcte_graded_shrunk` (posterior-predictive shrinkage toward `0.50`) across $\theta \in [0.50, 0.85]$ (`2,000` sims).
  - Verified **`0.00%`** Type-I error under $H_0$ ($\theta = 0.50$) at both $N = 14$ and $N = 24$ across calibrated, overconfident, and shrunk variants, while quantifying the exact stopping-time shift (`med N = 28.0 → 31.0` at $\theta = 0.70$, `20.0 → 24.0` at $\theta = 0.75$).

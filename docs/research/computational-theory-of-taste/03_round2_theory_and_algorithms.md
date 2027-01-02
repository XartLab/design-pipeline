# Round 2: Theory Refinement, Algorithmic Benchmarks, and Self-Refutation Record (v2.1 Hardened)

> **Provenance & Verification Rule**: Every statistic below traces verbatim to our post-peer-review v2.1 runs (`data/round2_track2a_2c.json`, `data/round2_track2a_extra.json`, `data/round2_track2b_fhlcp.json`, `data/round2_track2c_adcte.json`, `data/taste_ablation_24_avrd_v2.csv`, `data/taste_ablation_12_pairs_avrd_v2.csv`, `data/webdevjudge_avrd_v2.csv`, and `data/katanaview_48_coupling_and_hints_v2.csv`). Synthetic learning and exam simulations are tagged `[FORMAL / SIMULATION]`; real artifacts and audits are tagged `[PIPELINE ARTIFACT]`, `[PUBLIC HUMAN DATA]`, or `[STATIC CODE AUDIT]`.

---

## 1. Track 2A: `AVRD-FG` v2.1 Decomposition & Deep Corpus Forensics

### 1.1 Exact `AVRD-FG` v2.1 Formula (Identical in `code/avrd_metrics.py`, `paper.md`, and `prototype/katanaview_taste_proofsheet.html`)
$$\text{Tier}_1(x) = \ln\!\Bigl(1 + \max\!\bigl(0,\; \min(6,\, \text{type\_scale\_ratio}(x)) - 1\bigr)\Bigr) + 0.6\,\text{protagonist}(x) + 0.4\,\ln\!\bigl(1 + S_{\text{struct}}(x)\bigr)$$
$$\text{Tier}_3(x) = \frac{1.2\,\ln\!\bigl(1 + S_{\text{def}}(x)\bigr)}{\ln\!\bigl(1 + \max(15,\, n_{\text{content}}(x))\bigr)} + 0.4\,\frac{S_{\text{def}}(x)}{\max(10,\, n_{\text{content}}(x))}$$
$$M_{\text{FG,v2}}(x) = \bigl(\text{Tier}_1(x) - \text{Tier}_3(x)\bigr)\cdot \mathbb{I}\!\left[S_{\text{struct}}(x) > 0\right]$$
$$\text{pareto\_craft\_floor\_pass}(x) = \mathbb{I}\!\left[S_{\text{craft}}(x) \ge 3.0 \;\land\; S_{\text{struct}}(x) \ge 1.0 \;\land\; \text{pill\_nodes}(x) = 0 \;\land\; \text{pill\_css\_rules}(x) = 0\right]$$

### 1.2 `taste-ablation-2026-12-10` (`N = 24` HTMLs, `12` Blind Opus Pairs, `[PIPELINE ARTIFACT]`)
- **Arm Comparison (`taste` vs `bare`, $n = 12$ each, two-sided Mann–Whitney $U$)**:
  - **`s_craft_raw` (Earned Craft)**: **`4.8418`** vs `4.2334` (**Cohen's $d = +1.055$, $p = 0.0086$**) — driven by `aria_nodes` (`5.917` vs `2.500`, $d = +1.157, p = 0.0132$) and `css_animations` (`1.333` vs `0.000`, $d = +0.915, p = 0.0365$).
  - **`s_def_density`**: `0.0503` vs `0.0339` ($d = +0.365, p = 0.0565$) — prose taste rules raised craft *without* stripping defensive chrome.
  - **`m_fg_v2`**: `0.8479` vs `1.0916` ($d = -0.477, p = 0.4025$).
- **Blind Opus Exploratory Pairwise Forensics (`N = 12` pairs, BH FDR $M = 6$)**:
  - `delta_bytes > 0`: **`10/12`** (`83.3%`, exact Clopper–Pearson 95% CI `[51.6%, 97.9%]`, $p = 0.0386$, $q_{\text{BH}} = 0.2314$).
  - `delta_s_def > 0`: **`8/11`** non-ties (`72.7%` `[39.0%, 94.0%]`, $p = 0.2266$, $q_{\text{BH}} = 0.5781$).
  - `delta_s_craft > 0`: **`6/12`** (`50.0%` `[21.1%, 78.9%]`, $p = 1.0000$, $q_{\text{BH}} = 1.0000$) — coin-flip blindness to the exact craft axis where `taste` achieved $d = +1.055$.
  - Currency-veto blindness: `has_yuan_symbol = 0.333` (`4/12`) in both arms; **`0/4`** caught by blind Opus.

### 1.3 `WebDevJudge` (`N = 105` AI HTML Apps, `502` Automated GUI-Agent Tasks, `[PIPELINE ARTIFACT]`)
- **Orthogonality (`S_def` vs `S_struct`)**: Spearman $r = 0.2726$ ($p = 0.0049$, passing $|r| < 0.30$).
- **`K07` Verbal Bottleneck Test**: 5-fold CV DOM/CSS features significantly reduce out-of-fold MSE relative to visible prose TF-IDF alone (`MSE drop = 0.02045`, **paired bootstrap $p = 0.0380$**; CV $R^2$: prose `-0.2214` vs DOM `-0.0248`), though static HTML cannot observe runtime JS logic bugs.
- **Occasion-Indexed Hint Scaffolding Sign Flip**: On `WebDevJudge`'s automated GUI-agent tasks, `event_bindings` correlates positively ($r = +0.2128, p = 0.0293$), while `s_def_density` correlates *positively* ($r = +0.2080, p = 0.0333$) and `m_fg_v2` *negatively* ($r = -0.2171, p = 0.0261$). Explicit `placeholder`/`title` hints scaffold blind automated agents / novices exploring unfamiliar apps while imposing chrome tax on expert daily traders—directly motivating occasion-indexed $\lambda_{\text{def}}(c)$ in Pillar T1.

### 1.4 `KATANAview` Live-Coupling Depth & v2 Defensive-Hint Audit (`N = 48` Panels, `[STATIC CODE AUDIT]`)
- **Static vs. Live Coupling Gap**: **`47/48`** panels (`97.9%`; all except `packs`) connect to static stores (`@tanstack/react-store` / `PanelState` / `SymbolState`), yet only **`6/48` (`12.5%`)** (`chart`: 39, `heatmap`: 14, `kit`: 11, `run-center`: 5, `replay-trading`: 2, `journal`: 1; sum `72`) sync live drag/crosshair/time-cursor state. Core execution/depth panels (`dom`, `order-ticket`, `positions`, `order-book`, `depth-chart`, `tape`, `watchlist`, `ledger-tables`) all have **`0`** `live_sync_refs`.
- **v2 Defensive-Hint Taxonomy**: `662` `title=` attributes + `31` `<Tooltip>` components + `457` empty/placeholder/hint strings = **`1,150`** v2 defensive-hint sites (alongside `106` TSX pill/badge usages across `10` panels and `34` `flash_anim` cues across `7/48` panels).

---

## 2. Track 2B: Post-Review `F-HLCP` Active Preference Learning (`200` Seeds, Survival Metrics, `[FORMAL / SIMULATION]`)

Following independent peer review (`R1-M2`, `R1-M3`), we removed oracle veto seeding from primary `L4` (introducing explicit zero-oracle Beta-Bernoulli veto discovery `L4` vs domain-declared-veto `L4b`), added a fair occasion-aware hierarchical comparator (`L2p`), set realistic `p_mixed_emit = 0.35` (swept `0.00–1.00`), and replaced imputed means with right-censoring-safe survival metrics (`pct_reaching` + Wilson 95% CI, `median [IQR]`, and **Truncated RMST** at effort budget `B = 36.0`; mixed picks charged `1.5×` effort; `data/round2_track2b_fhlcp.json`):

| Owner Persona | Learner | OOS Acc @ E16 (95% CI) | OOS Acc @ E36 | % Reach 85% (Wilson 95% CI) | Median `[IQR]` | Truncated RMST @ 36 (95% CI) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Lexicographic-Contextual** | `L0` (`taste-core.cjs`) | 0.7186 `[0.705, 0.732]` | 0.7825 | 28.5% `[22.7, 35.1]` | `>36.0` `[32.5, >36]` | 30.89 `[29.56, 32.22]` |
| | `L1` (Passive Linear BT) | 0.8331 `[0.824, 0.843]` | 0.8904 | 94.5% `[90.4, 96.9]` | 13.00 `[9.0, 22.25]` | 16.09 `[14.81, 17.36]` |
| | `L2` (Active EIG Linear BT) | 0.8820 `[0.876, 0.888]` | 0.9386 | 100.0% `[98.1, 100.0]` | 10.00 `[7.0, 13.0]` | 10.18 `[9.59, 10.76]` |
| | `L2p` (Active EIG Hier. BT) | 0.8623 `[0.856, 0.869]` | 0.9255 | 100.0% `[98.1, 100.0]` | 11.00 `[8.0, 14.0]` | 11.72 `[10.95, 12.49]` |
| | `L3` (`F-HLCP` Learned Binary) | 0.8578 `[0.852, 0.864]` | 0.9261 | 100.0% `[98.1, 100.0]` | 12.00 `[8.0, 15.0]` | 12.18 `[11.40, 12.95]` |
| | **`L4` (`F-HLCP` Zero-Oracle Mixed)** | **0.8953** `[0.889, 0.901]` | **0.9401** | **100.0%** `[98.1, 100.0]` | **7.50** `[5.0, 10.5]` | **8.15** `[7.55, 8.75]` |
| | **`L4b` (`F-HLCP` Declared-Veto Mixed)** | **0.9016** `[0.896, 0.907]` | **0.9448** | **100.0%** `[98.1, 100.0]` | **5.50** `[3.5, 9.0]` | **6.42** `[5.87, 6.97]` |
| | `L5` (`F-HLCP` Drift-Aware) | 0.8849 `[0.879, 0.890]` | 0.9270 | 100.0% `[98.1, 100.0]` | 6.00 `[3.88, 8.5]` | 6.65 `[6.09, 7.21]` |
| **Pure Linear (Misspec.)** | `L0` (`taste-core.cjs`) | 0.6903 `[0.678, 0.703]` | 0.7190 | 8.5% `[5.4, 13.2]` | `>36.0` | 34.19 `[33.27, 35.11]` |
| | `L2` (Active EIG Linear BT) | 0.8716 `[0.865, 0.879]` | **0.9340** | 100.0% `[98.1, 100.0]` | 11.00 `[8.0, 14.0]` | 11.80 `[11.08, 12.52]` |
| | **`L4` (`F-HLCP` Zero-Oracle Mixed)** | **0.8765** `[0.870, 0.883]` | 0.9138 | 99.5% `[97.2, 99.9]` | **9.00** `[6.5, 12.5]` | **10.32** `[9.55, 11.09]` |
| | `L5` (`F-HLCP` Drift-Aware) | 0.8758 `[0.870, 0.882]` | 0.9073 | 99.5% `[97.2, 99.9]` | 8.25 `[6.0, 11.5]` | 9.19 `[8.53, 9.84]` |
| **Intransitive (Condorcet)** | `L0` (`taste-core.cjs`) | 0.7122 `[0.699, 0.725]` | 0.7738 | 28.5% `[22.7, 35.1]` | `>36.0` | 31.50 `[30.29, 32.71]` |
| | `L2` (Active EIG Linear BT) | 0.8612 `[0.855, 0.868]` | 0.9011 | 100.0% `[98.1, 100.0]` | 11.00 `[8.0, 15.0]` | 12.03 `[11.18, 12.88]` |
| | **`L4` (`F-HLCP` Zero-Oracle Mixed)** | **0.8750** `[0.870, 0.880]` | **0.9012** | 99.5% `[97.2, 99.9]` | **8.50** `[5.38, 12.13]` | **9.39** `[8.57, 10.21]` |
| | `L4b` (`F-HLCP` Declared-Veto Mixed) | 0.8733 `[0.868, 0.879]` | 0.9060 | 99.5% `[97.2, 99.9]` | **6.50** `[4.0, 9.5]` | **7.75** `[6.99, 8.51]` |
| **Noisy Owner ($\beta = 0.9$)** | `L2` (Active EIG Linear BT) | 0.8744 `[0.868, 0.881]` | **0.9234** | 100.0% `[98.1, 100.0]` | 10.00 `[7.0, 13.0]` | 10.47 `[9.83, 11.11]` |
| | `L4` (`F-HLCP` Zero-Oracle Mixed) | 0.8749 `[0.869, 0.880]` | 0.9157 | 99.0% `[96.4, 99.7]` | 8.25 `[5.0, 12.63]` | 9.63 `[8.73, 10.53]` |
| | **`L4b` (`F-HLCP` Declared-Veto Mixed)** | **0.8880** `[0.882, 0.894]` | 0.9230 | 100.0% `[98.1, 100.0]` | **6.00** `[3.5, 9.5]` | **7.11** `[6.43, 7.79]` |
| **Abrupt Drift** | `L0` / `L4` / `L5` | 0.7186 / 0.8953 / 0.8849 | 0.7497 / 0.8714 / 0.8852 | 27.5% / 99.0% / 99.0% | `>36` / 9.00 / 8.50 | 31.42 / 10.74 / **9.77** |
| **Gradual Drift** | `L0` / `L4` / `L5` | 0.7174 / 0.8895 / 0.8857 | 0.7606 / 0.9126 / 0.9111 | 24.5% / 100% / 100% | `>36` / 9.00 / 8.50 | 32.12 / 10.84 / **9.88** |

- **Zero-Oracle Veto Discovery Trade-Off (`L4_veto_discovery`)**: `L4` holds ultra-low false veto rates (`0.33%` lexicographic, `1.63%` pure linear, `0.33%` intransitive, `0.67%` noisy), but observational true-veto recall within `B=36.0` is modest (`11.5%` lexicographic, `9.5%` intransitive/noisy, `13.75%` abrupt drift, `10.75%` gradual drift). Combining explicit Gate 0 owner veto declarations (`L4b`, RMST `6.42`, `-79.2%` vs `L0`) with learned soft preferences (`L4`, RMST `8.15`, `-73.6%` vs `L0`, `-30.5%` vs `L2p`) is therefore the recommended design.
- **Mixed-Pick Prevalence Sweep (`p_mixed_emit in {0.00, 0.25, 0.50, 1.00}`)**:
  - `p = 0.00` (zero mixed picks): `L4` RMST **`11.44`** (med `10.00`, `100%` reach) matches `L3` (`11.61`, med `11.00`) and beats `L0` (`26.49`, `43.0%` reach).
  - `p = 0.25`: `L4` RMST **`7.74`** (med `7.00`) vs `L2p` `12.03` vs `L0` `28.30` (`37.0%`).
  - `p = 0.50`: `L4` RMST **`6.77`** (med `6.00`) vs `L2p` `11.76` vs `L0` `30.92` (`35.0%`).
  - `p = 1.00`: `L4` RMST **`4.85`** (med `4.50`) vs `L2p` `11.60` vs `L0` `35.46` (**`4.0%` reach** — `taste-core.cjs` collapses when mixed picks dominate).

---

## 3. Track 2C: `AD-CTE` Anytime-Valid Debiased Taste Exam (`2,000` Trajectories, `[FORMAL / SIMULATION]`)

1. **Continuous-Peeking Type-I Error ($H_0: \theta = 0.50$, peeking every 2 items, `data/round2_track2c_adcte.json`)**:
   - `taste-test.cjs` rule (`p <= 0.09`): **`14.50%`** (`2.9×` nominal $\alpha = 0.05$).
   - Fixed exact binomial ($\alpha = 0.05$): **`11.05%`**.
   - `AD-CTE` binary Ville $e$-process: **`1.45%`**.
   - **`AD-CTE` graded Kelly $e$-process**: **`0.05%`** (strictly $\le 5\%$).
2. **Strengthened Dual `unsure` Abstention Gaming Audit (`R1-M4`)**:
   - `N_active = 4` (`4 hygiene + 4 random + 12 unsure`): `taste-test.cjs` = **`31.65%`** false-pass vs **`AD-CTE` = `0.00%`**.
   - `N_active = 12` (`4 hygiene + 12 random + 8 unsure`): `taste-test.cjs` = **`17.95%`** false-pass vs **`AD-CTE` = `0.00%`**.
3. **Power Curves & Miscalibrated Forecast Sensitivity (`R2-M5`)**:
   - Under $H_0$ ($\theta = 0.50$), calibrated, overconfident (`q_bias`), and shrunk graded `AD-CTE` all hold **`0.00%`** false-pass rate at both $N = 14$ and $N = 24$ (miscalibrated forecasts never break Ville's Type-I bound).
   - At $\theta = 0.70$, graded `AD-CTE` cuts median stopping $N$ by **`-17.6%`** vs binary $e$-process (`34.0 → 28.0`; `31.0` under `shrunk_overconf`).
   - *Explicit Anytime-Validity Power Trade-Off*: At fixed $N = 14$ / $N = 24$ under $\theta = 0.75$, fixed exact binomial attains `53.65% / 77.10%` power vs `20.65% / 67.25%` (`med = 20.0`) for calibrated graded `AD-CTE` (`33.85% / 70.45%` overconfident; `9.20% / 52.45%` shrunk). At $\theta = 0.80$ ($N = 24$), graded `AD-CTE` reaches **`89.05%`** (`med = 15.0`); at $\theta = 0.85$ ($N = 24$), **`95.70%`** (`med = 13.0`).

---

## 4. Round 2 Self-Refutation Log (Driving Rounds 3 & 4)

1. **Self-Refutation D (Drift Detection & Stationary False Alarms)**: Unstandardized log-loss CUSUM suffered `7.0%` (`pure_linear_misspec`) / `5.5%` (`noisy_owner`) stationary false alarms when effort truncation cut off post-drift windows early. This drove our Round 3–4 redesign into a **per-axis variance-standardized score CUSUM** + **Exact Discrete-Clamped Rule Censoring** test (Track 4A: `0.00%` stationary FA across both clean and noisy controls).
2. **Self-Refutation E (In-Sample `PPI++` Leakage & Sign-Flipped Judge Variance)**: Standard `PPI` ($\lambda = 1$) widened CIs `+30.6%` under noisy sign-flipped judges, and post-review audit (`R1-M4`) revealed that in-sample plug-in $\hat{\lambda}^*$ leaks variance at small $n_h$. Round 4 Track 4C replaced this with **4-fold cross-fitted Student-$t$ `PPI++`** across 3 judge alignment regimes, establishing the exact deployment boundary ($\hat{\rho}_{Y,f} \ge 0.65$ and $n_h \ge 16$).

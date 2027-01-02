# Rounds 3 & 4: Causal Perturbations, Unbiased CRN `GDS-RD`, Exact Discrete Censoring, and Convergence Verification (v2.1 Hardened)

> **Provenance & Verification Rule**: Every statistic below traces verbatim to post-peer-review v2.1 outputs in `data/round3_all_results.json`, `data/track3a_168_perturbations.csv`, `data/round4_convergence_results.json`, `data/track4a_exact_discrete_censoring.json`, and static source audits of `XartLab/design-pipeline` (HEAD `8aafc6bd406e7cbc5dd4f8f98d57da165d05adc3`).

---

## 1. Track 3A: Single-Axis Surgical HTML Counterfactual Perturbations (`N = 24` Real HTMLs, `168` Instances, `[PIPELINE ARTIFACT]`)

Re-executed with hardened `code/avrd_metrics.py` v2.1 (BeautifulSoup DOM surgery, comment stripping, `n_content_nodes` normalization, and $\mathbb{I}[S_{\text{struct}} > 0]$ gate; `data/track3a_168_perturbations.csv`):

| Perturbation Operator | Target Axis | Mean $\Delta S_{\text{def}}$ | $S_{\text{def}}$ (`+ / - / 0`) | Mean $\Delta S_{\text{craft}}$ | $S_{\text{craft}}$ Invariant (`0`) | Mean $\Delta M_{\text{FG,v2}}$ | Mean $\Delta\text{AVRD-Eff}$ |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `add_pills` | Pure $S_{\text{def}} \uparrow$ | **+11.7105** | `24 / 0 / 0` | **0.0000** | `24 / 24` | -0.7552 | -2.1021 |
| `add_defensive_hints` | Pure $S_{\text{def}} \uparrow$ | **+7.0613** | `24 / 0 / 0` | **0.0000** | `24 / 24` | -0.5670 | -1.8344 |
| `add_nested_boxes` | Pure $S_{\text{def}} \uparrow$ | **+5.2814** | `24 / 0 / 0` | **0.0000** | `24 / 24` | -0.5222 | -1.6600 |
| `strip_earned_craft` | Pure $S_{\text{craft}} \downarrow$ | **0.0000** | `0 / 0 / 24` | **-2.1162** | `0 / 24` (`24 neg`) | 0.0000 | -1.1061 |
| `flatten_hierarchy` | Tier-1 Collapse | **0.0000** | `0 / 0 / 24` | **-1.0138** | `0 / 24` (`24 neg`) | **-0.8068** | -0.6004 |
| `subtract_defensive_only` | Surgical $S_{\text{def}} \downarrow$ | **-0.6888** | `0 / 10 / 14` | **-0.0033** | `23 / 24` (`22/24` $S_{\text{struct}}$) | **+0.0955** | **+0.5218** |

- **Minimalist-Void Goodhart Stress Test**: Stripping all data/chrome to a lone giant `<h1>NVDA</h1>` scores `void_m_fg_v2 = 0.0000` (vs original corpus mean `0.8331`), `void_s_craft_raw = 0.4087` (vs `4.1388`), and `void_s_struct_raw = 0.0000` (vs `2.6979`). Both the $\mathbb{I}[S_{\text{struct}} > 0]$ gate and the Pareto Craft Floor (`S_craft >= 3.0`, `S_struct >= 1.0`, `pill_nodes == 0`, `pill_css_rules == 0`) completely block the minimalist-void attack.
- **Adversarial Self-Test Suite (`C1`–`C7`, `code/avrd_metrics.py`)**: `C1_3font_minimalist_void` (`m_fg_v2=0.0, pareto_pass=0`), `C3_potemkin_craft` (`s_craft_raw=0.0, m_fg_v2=0.0`), `C4_neon_slop_longhand` (`s_def_raw=3.5, m_fg_v2=-0.4666`), `C6_empty_div_padding` (`base m_fg_v2=0.0367 == 500-div padded 0.0367`), and `C7_tiny_svg_icons` (`s_struct_raw=0.0, m_fg_v2=0.0`) all pass deterministically.

---

## 2. Track 3C: Unbiased CRN `GDS-RD` Component Ablation & Slop Equilibrium (`200` Seeds, `[FORMAL / SIMULATION]`)

Addressing `R1-M1`, Track 3C (`code/round3_experiments.py`, `data/round3_all_results.json`) uses **Common Random Numbers (CRN)** across $\gamma_{\text{verb}} \in [0.00, 1.50]$, **identical base candidate pool covariance** across `S0`, `S1`, `S2`, `S3a`, `S3b`, and `S3c`, **zero exogenous craft gift**, and a **real 12-query `FHLCPLearner`** (`B = 24`):

| Judge Bias $\gamma_{\text{verb}}$ | `S0` Single-Pass $U_{\text{human}}$ | `S1` Best-of-24 Biased LLM $U_{\text{human}}$ (95% CI) | Paired `S1 − S0` ($p$-value) | `S1` $S_{\text{def}}$ / Veto | `S2` Blind Subtr. $U_{\text{human}}$ (`S_craft`) | `S3c` `GDS-RD` Same Pool $U_{\text{human}}$ (95% CI) | `S3d` `GDS-RD` 1.3× Div. $U_{\text{human}}$ |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **0.00** | -4.5641 `[-5.11, -4.02]` | -3.0466 `[-3.57, -2.52]` | `+1.5174` ($1.31 \times 10^{-4}$) | `+1.2947` / 40.5% | -1.1284 (`-0.4949`) | **+2.7404** `[2.55, 2.93]` | **+3.5560** `[3.31, 3.80]` |
| **0.50** | -4.5641 | -3.8524 `[-4.36, -3.34]` | `+0.7116` ($0.0612$) | `+1.7461` / 38.5% | -2.0617 (`-0.3964`) | **+2.7404** `[2.55, 2.93]` | **+3.5560** `[3.31, 3.80]` |
| **1.00** | -4.5641 | -4.8269 `[-5.35, -4.31]` | `-0.2628` ($0.5035$) | `+1.9491` / 42.0% | -2.6687 (`-0.4055`) | **+2.7404** `[2.55, 2.93]` | **+3.5560** `[3.31, 3.80]` |
| **1.50** | -4.5641 | **-5.3485** `[-5.88, -4.82]` | **`-0.7845`** (**$0.0497$**) | **`+2.0341`** / **44.0%** | -3.1464 (`-0.4558`) | **+2.7404** `[2.55, 2.93]` | **+3.5560** `[3.31, 3.80]` |

- **Identical-Pool Marginal Component Decomposition at $\gamma_{\text{verb}} = 1.00$ (`200` CRN seeds)**:
  - `S1` (Best-of-24 Biased LLM): `-4.8269` (`s_def = +1.9491`, `42.0%` veto).
  - `→ S3a` (+ Gate 0 Hard Veto Filter): `-2.1661` (paired **`+2.6608`**, $p = 8.63 \times 10^{-21}$, **`0.0%` veto**).
  - `→ S3b` (+ Real 12-Query `F-HLCP` Ranker): `+0.8826` (paired **`+3.0487`**, $p = 3.78 \times 10^{-51}$).
  - `→ S3c` (+ Craft-Protected AVRD Subtraction, Same Pool): **`+2.7404`** (`[2.5505, 2.9302]`; paired **`+1.8577`**, $p = 1.05 \times 10^{-68}$; total `S3c - S1 = +7.5673`, $p = 2.39 \times 10^{-69}$; `s_def = -0.6249`, `s_craft = +0.2106`, **`0.0%` veto**).
  - `→ S3d` (+ `1.3×` Diverse-Prompt Prior): **`+3.5560`** (`[3.3102, 3.8018]`; `+0.8156` above `S3c`, `s_def = -0.7080`, `s_craft = +0.3312`).
- **Verdict**: Theorem **T3** (finite-$N$ degradation below single-pass at $\gamma = 1.50$, $p = 0.0497$), Owner Preference #7 (`S2` destroys craft `-0.40..-0.49`), and **`K11`** (`GDS-RD`) are all rigorously confirmed.

---

## 3. Round 3B & Round 4: Exact Discrete Censoring Dichotomy, Cost Sensitivity & Cross-Fitted `PPI++`

### 3.1 Exact Dichotomy of Closed-Loop Censoring (Track 3B + Track 4A, `120` Seeds, `[FORMAL / SIMULATION]`)
1. **Soft / Continuous Rules (Track 3B, `data/round3_all_results.json`)**: Because non-zero residual differences ($\Delta x_k \ne 0$) leak post-drift gradient even without probing, calibrated `L5b` triggers conservatively (`0.83%` alarm under abrupt drift, `0.00%` stationary FA across `lexicographic_contextual`, `pure_linear_misspec`, and `noisy_owner`), giving a modest `+0.85 pp` lift over static `L4` at `t=40` (`0.8807` vs `0.8722`; `L2 = 0.9101`, `L0 = 0.7770`).
2. **Exact Discrete Rule Clamping (Track 4A, `data/track4a_exact_discrete_censoring.json`, `x_{a,k} = x_{b,k}`, `120` seeds)**:

| Counterfactual Probe Rate $\epsilon$ | Pre-Drift Full (`t=18`) | Post-Drift `+16` Strictly Locked (95% CI) | Post-Drift `+36` Strictly Locked (95% CI) | Post-Drift `+36` Full Flipped Subspace | Drift Alarm Rate (Wilson 95% CI) |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **0.00 (Zero-Propensity)** | 91.67% | **3.88%** `[1.03, 6.72]` | **6.01%** `[2.68, 9.33]` | 66.67% `[61.96, 71.37]` | 0.00% `[0.00, 3.10]` |
| **0.10** | 92.50% | 19.11% `[13.52, 24.69]` | 40.24% `[33.07, 47.41]` | 73.06% `[68.59, 77.52]` | 0.83% `[0.15, 4.57]` |
| **0.20 (Recommended)** | 90.00% | **33.53%** `[26.41, 40.65]` | **61.57%** `[54.38, 68.76]` | **83.06%** `[78.42, 87.69]` | 1.67% `[0.46, 5.87]` |
| **0.30** | 91.94% | 42.11% `[35.86, 48.36]` | **75.63%** `[71.20, 80.05]` | **86.39%** `[82.80, 89.97]` | 6.67% `[3.42, 12.61]` |

- **Dual Stationary Controls ($\epsilon = 0.20$, `120` seeds)**:
  - `stationary_control_lexicographic`: **`0.00%`** (`[0.00, 3.10]`) false-alarm rate, **`99.17%`** full-subspace / **`98.82%`** locked accuracy at `t=56`.
  - `stationary_control_noisy_owner` ($\beta = 0.9$): **`0.00%`** (`[0.00, 3.10]`) false-alarm rate, **`95.56%`** full-subspace / **`91.67%`** locked accuracy at `t=56`.
- **Verdict**: `K09` **supported as an exact dichotomy** — discrete hard-clamped rules freeze flipped axes at `3.88%–6.01%` under $\epsilon = 0$, while surgical $\epsilon = 0.20$ probing restores `+55.6 pp` on locked axes (`6.01% → 61.57%`) with `0.00%` stationary false alarms.

### 3.2 Track 4B: Mixed-Pick Cognitive Effort Cost Sensitivity (`120` Seeds, Survival Metrics, `data/round4_convergence_results.json`)
| Policy & Cost Multiplier | Reach 85% (Wilson 95% CI) | Median `[IQR]` | Truncated RMST @ 36 (95% CI) | OOS Acc @ E16 (95% CI) |
| :--- | :---: | :---: | :---: | :---: |
| `binary_only_cost_1.0` | 100.0% `[96.9, 100.0]` | 11.00 `[8.0, 15.0]` | 11.80 `[10.73, 12.87]` | 0.8648 `[0.857, 0.873]` |
| `mixed_cost_1.0` | 100.0% `[96.9, 100.0]` | **6.00** `[3.75, 8.25]` | **6.59** `[5.83, 7.35]` | **0.9035** `[0.897, 0.910]` |
| `mixed_cost_1.5` (Default) | 100.0% `[96.9, 100.0]` | **7.00** `[4.0, 10.13]` | **7.78** `[6.91, 8.64]` | **0.8928** `[0.886, 0.899]` |
| `mixed_cost_2.0` | 100.0% `[96.9, 100.0]` | **8.00** `[5.0, 12.0]` | **8.96** `[7.98, 9.93]` | 0.8810 `[0.874, 0.888]` |
| `mixed_cost_2.5` | 99.17% `[95.4, 99.9]` | **8.75** `[6.0, 13.5]` | **10.13** `[9.05, 11.22]` | 0.8779 `[0.870, 0.885]` |

Attribute-attributed mixed picks retain lower RMST and higher E16 accuracy than binary-only active learning all the way up to `2.5×` cognitive effort cost.

### 3.3 Track 4C: 4-Fold Cross-Fitted Student-$t$ `PPI++` vs. Wilson CI (`2,000` Sims, 3 Regimes, `data/round4_convergence_results.json`)
| Judge Alignment Regime ($\rho_{Y,f}$) | $n_h$ | Naive Biased LLM Cov | Human Wilson Cov (Width) | Cross-Fit Student-$t$ `PPI++` Cov (Width) | Width $\Delta$ vs Wilson | Mean $\hat{\lambda}^*$ |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Weakly Aligned** ($\rho = +0.2625$, true `0.4851`, LLM `0.6597`) | 12 | 0.05% | 96.05% (`0.4754`) | 95.10% (`0.6242`) | `+31.30%` | 0.3849 |
| | 16 | 0.00% | 95.40% (`0.4282`) | 94.45% (`0.5216`) | `+21.83%` | 0.3973 |
| | 24 | 0.00% | 95.35% (`0.3642`) | 94.00% (`0.4147`) | `+13.88%` | 0.3693 |
| **Strongly Aligned** ($\rho = +0.6969$, true `0.4962`, LLM `0.6388`) | 12 | 3.30% | 96.10% (`0.4762`) | 94.55% (`0.4874`) | `+2.35%` | 0.6938 |
| | 16 | 3.10% | 91.65% (`0.4281`) | **95.05%** (**`0.4136`**) | **-3.38%** | 0.7108 |
| | 24 | 2.95% | 94.75% (`0.3650`) | **95.15%** (**`0.3324`**) | **-8.94%** | 0.7113 |
| **True Sign-Flipped** ($\rho = -0.4963$, true `0.4309`, LLM `0.6682`) | 12 | 0.00% | 96.45% (`0.4725`) | 92.40% (`0.6310`) | `+33.55%` | 0.0167 |
| | 16 | 0.00% | 92.75% (`0.4247`) | 92.80% (`0.5276`) | `+24.23%` | 0.0078 |
| | 24 | 0.00% | 96.55% (`0.3615`) | 96.55% (`0.4181`) | `+15.66%` | 0.0016 |

**Deployment Boundary**: Cross-fitted Student-$t$ `PPI++` completely prevents naive-LLM coverage collapse (`0.00%–3.30%` → `92.40%–96.55%`) by auto-shrinking $\hat{\lambda}^* \to 0$ on sign-flipped judges, and beats Wilson CI width **only when $\hat{\rho}_{Y,f} \ge 0.65$ and $n_h \ge 16$** (`-3.38%` to `-8.94%`). Below that threshold, report human-only Wilson / `AD-CTE` intervals directly.

---

## 4. Track 3D: 11-Stage Keep / Modify / Delete Matrix for `XartLab/design-pipeline`

| # | Current Pipeline Stage / Module | Verified Causal Evidence (Rounds 1–4) | Decision | Next-Version v2 Engineering Action |
| :-: | :--- | :--- | :---: | :--- |
| 1 | **Forecast-Before-Answer Lock** (`taste-core.cjs`) | Prevents hindsight rationalization, but prose `--shown` hits the verbal bottleneck (`K07`, $p = 0.0380$) and drops mixed picks. | **MODIFY** | Log structured `AVRD-FG` v2.1 DOM/CSS fingerprints + continuous forecast $q_t \in [0.05, 0.95]$ before revealing owner verdict. |
| 2 | **Human-Editable Taste Memory** (`taste-rules.md`) | Superior auditability over opaque embeddings, but mixes hard vetoes with soft weights and ossifies under discrete clamping. | **MODIFY** | Export `F-HLCP` posterior as 3 explicit YAML/MD blocks: `veto_gate` (hard, owner-declarable `L4b`), `global_weights` (soft), `occasion_deltas` (`execution`/`analysis`/`exploration`). |
| 3 | **Mixed-Pick Exclusion (`leftOut`)** (`taste-core.cjs`, `taste-test.cjs`) | Discards highest-information multi-axis signal (`L0` collapses to `4.0%` reach at `p_mixed=1.0`, while `L4` drops RMST to `4.85`). | **DELETE** | Delete `taken.length > 1` dropping; replace with **Attribute-Attributed Plackett–Luce** signed subspace updates (`"layout from A, typography from B"`). |
| 4 | **Clock-Roulette Pair Sampling** (`directions.cjs`) | Consumes `30.89` RMST (`28.5%` reach, med `>36.0`) vs `8.15` (`L4`, `-73.6%`) / `6.42` (`L4b`, `-79.2%`). | **MODIFY** | Replace clock-roulette with **Active BALD/EIG Pair Selection** over structured feature vectors + DPP diversity repulsion. |
| 5 | **Hard Rule Freeze Without Probing** (`taste-core.cjs`, `taste-rules.md`) | Triggers **Exact Discrete Censoring** (`3.88%` at `+16`, `6.01%` at `+36` on strictly locked flipped axes, Track 4A). | **MODIFY** | Log query propensities + inject **$\epsilon = 0.20$ surgical single-axis counterfactual probes** on non-veto rules with per-axis selective CUSUM (`0.00%` stationary FA). |
| 6 | **`taste-test.cjs` (`>= 10/14` + `unsure` Excluded)** | **`14.50%`** peeking Type-I error + **`17.95%–31.65%`** `unsure`-gaming loophole + `17.6%` stopping-time waste (Track 2C). | **DELETE & REPLACE** | Replace with **`AD-CTE`**: Ville graded Kelly $e$-process (`0.05%` peeking Type-I, miscalibration-safe), zero-nat `unsure` ($q=0.50$, `0.00%` gaming), occasion stratification. |
| 7 | **Static Anti-Slop Checks** (`evaluate-anti-slop.cjs`) | Saturates at `90.6%–100%` (`K05`), invalid as taste proof, *but* fast deterministic safety gate (`+2.66` utility in Track 3C `S3a`). | **KEEP (re-scope Gate 0)** | Demote to **Gate 0 Hygiene & Safety Veto** (0 credit toward `AD-CTE`); add trading vetoes (currency vs exchange, buy/sell polarity lock, pill `border-radius >= 50px`) + headless Playwright check. |
| 8 | **Standalone Blind LLM-as-a-Judge** (`taste-ablation`) | **Slop Equilibrium (`T3`)**: `10/12` byte skew, `6/12` craft blindness, `0/4` `¥` veto catch; `S1` degrades below `S0` at $\gamma=1.50$ ($p=0.0497$). | **DELETE (standalone)** | Ban unanchored LLM win rates as taste proof. Mandate AB/BA swapping + $n_h \ge 16$ owner anchors + **4-fold Cross-Fitted Student-$t$ `PPI++`** *only* when validated $\hat{\rho} \ge 0.65$; otherwise use human-only Wilson / `AD-CTE`. |
| 9 | **Informal Post-Generation Subtraction** (`taste-rules.md`) | Blind minimalism (`S2`) strips earned craft (`s_craft = -0.40..-0.49`, Track 3C), violating Owner Preference #7. | **MODIFY** | Upgrade to **Craft-Protected `AVRD-FG` Subtraction** (`subtract_defensive_only`, `+1.86` utility lift in `S3c`): minimize $S_{\text{def}}$ strictly subject to $\Delta S_{\text{craft}} \ge 0, \Delta S_{\text{struct}} \ge 0$. |
| 10 | **Pre-Work Exemplar Inspection** (`workflow-core.cjs`) | Anchors against base-model mode collapse (`K11`; `S3d` adds `+0.82` over `S3c`), though real-owner causal lift is unmeasured (`Not Run`). | **KEEP (ablate in v2)** | Retain as diverse exemplar conditioning (`GDS-RD` Generate+Diverge prior) and isolate its causal lift in the pre-registered 2×2×2 owner protocol (`paper.md` §4.1). |
| 11 | **Visual Diff Logging** (`appearance-ledger-core.cjs`) | Captures concrete rendered snapshots countering the verbal bottleneck (`K07`). | **KEEP & EXTEND** | Auto-record `AVRD-FG` v2.1 JSON (`s_def_raw`, `s_struct_raw`, `s_craft_raw`, `m_fg_v2`, `pareto_craft_floor_pass`) + rendered bounding-box hash per ledger entry. |

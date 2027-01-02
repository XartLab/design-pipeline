# Round 1: Empirical Anatomy, Self-Refutation, and Round 2 Pre-Registration (v2.1 Hardened)

> **Provenance & Verification Rule**: Every number in this document traces verbatim to verified local executions over the four empirical corpora (`UICrit`, `WebDevJudge`, `XartLab/design-pipeline/docs/research/taste-ablation-2026-12-10`, and `KATANAview`) saved in `data/round1_summary.json`, `data/round1_partB_forensics.json`, `data/taste_ablation_12_pairs_avrd_v2.csv`, `data/taste_ablation_24_avrd_v2.csv`, `data/webdevjudge_avrd_v2.csv`, `data/katanaview_48_panels_audit.csv`, and `data/katanaview_48_coupling_and_hints_v2.csv`. **No real human owner survey or verdict dataset exists for `KATANAview`; zero owner verdicts were fabricated or simulated with an LLM.**

---

## 1. Corpus Inventory & Provenance Separation

| Corpus | Provenance Tag | Verified Scope | Target Outcomes Audited | Excluded / Unavailable |
| :--- | :--- | :--- | :--- | :--- |
| **UICrit** (*Enhancing Automated Design Evaluation with a UICritique Dataset*, 2024; `https://arxiv.org/abs/2407.08850`) | `[PUBLIC HUMAN DATA]` | 2,980 clean ratings across 1,000 Rico mobile UI screens; 11,341 critique comments (8,390 human-only, 1,058 LLM-only, 1,893 both) | Aesthetics, usability, design quality (1–7), learnability, efficiency (1–4); comment taxonomy & word counts | 1 malformed row dropped (`2,981 → 2,980`) |
| **WebDevJudge** (Li et al., ICLR 2026; DOI `10.48550/arxiv.2510.18560`) | `[PUBLIC HUMAN DATA]` + `[PIPELINE ARTIFACT]` | 654 human pairwise preference labels (`model_a` 269 vs `model_b` 276 = `49.36%` non-ties, 109 ties); 105 unique generated HTML web apps spanning 502 automated GUI-agent unit tasks | Functional unit pass rate (mean `0.557`); DOM/CSS defensive chrome vs earned craft proxies; pairwise label symmetry | None |
| **`XartLab/design-pipeline`** (HEAD `8aafc6bd406e7cbc5dd4f8f98d57da165d05adc3`, PRs `#592`–`#595`, `taste-ablation-2026-12-10`) | `[PIPELINE ARTIFACT]` + `[STATIC CODE AUDIT]` | 24 standalone HTML artifacts (3 scenarios × 4 runs × 2 arms: `taste` vs `bare`); 12 blind Opus pairwise verdicts; full JS/CJS pipeline source (`taste-core.cjs`, `taste-test.cjs`, `directions.cjs`, `evaluate-anti-slop.cjs`) | Pairwise winner slot/arm/bytes/DOM deltas (exact Clopper–Pearson 95% CIs + BH $q$-values); check pass rates; algorithmic mechanics | **Zero real human owner verdicts** (all 12 verdicts are LLM-as-judge) |
| **`KATANAview`** (`src/panels/`, `src/styles/`, `src/ui/`) | `[STATIC CODE AUDIT]` | 48 UI panels (`153,177` non-test LOC), 86 CSS stylesheets | Static counts of pills/badges, hints/tooltips, menus/popovers, buttons, static store vs live drag sync, `tabular-nums`, `flash_anim` | Live browser runtime telemetry / owner click logs unavailable (**zero product files modified**) |
| `OSF w85a4` (HTTP 403), `Mendeley bcym2dt3kw` (HTTP 404) | Excluded | Blocked upstream | N/A — permanently excluded | Permanently excluded |

---

## 2. Round 1 Pre-Registered Test Results (Hypotheses `K01`–`K12`)

### 2.1 `K04` — Interpersonal & Contextual Variance of Taste (`UICrit`, `[PUBLIC HUMAN DATA]`)
- **Inter-rater reliability across all 2,980 ratings / 1,000 screens (`ICC(1,1)`, one-way random effects)**:
  - `aesthetics_rating`: **`ICC = 0.0188`** (95% CI `[-0.0172, 0.0538]`; mean `5.747`, SD `1.086`)
  - `design_quality_rating`: **`ICC = 0.0220`** (95% CI `[-0.0113, 0.0583]`; mean `5.816`, SD `1.019`)
  - `usability_rating`: **`ICC = 0.0455`** (95% CI `[0.0110, 0.0859]`; mean `5.815`, SD `1.064`)
  - `learnability`: `ICC = -0.0112` (`[-0.0484, 0.0271]`; mean `3.009`, SD `0.611`)
  - `efficency`: `ICC = -0.0017` (`[-0.0370, 0.0334]`; mean `3.019`, SD `0.651`)
- **Dimensional geometry (PCA on 5 rating axes)**: PC1 explains **`79.80%`** and PC2 explains **`10.93%`** (`6.04% / 2.51% / 0.72%` for PC3–PC5), separating general halo from aesthetics vs functional efficiency/learnability.
- **Asymmetric two-stage discordance**: Among discordant screens, **`49`** exhibit high efficiency with low aesthetics versus only **`3`** exhibiting high aesthetics with low efficiency — a **`16.3:1`** asymmetry consistent with a functional/hygiene floor preceding aesthetic craft.
- **Verdict**: `K04` **supported empirically** (with Self-Refutation A's range-restriction nuance below).

### 2.2 `K02` — Two-Axis Separation of Defensive Noise vs. Earned Craft (`UICrit` & `WebDevJudge`)
- **`UICrit` screen-level HC3-robust OLS (`N = 1,000` screens, controlling for `n_comments`)**:
  - **Pill/border defensive chrome (`pill_border`)** carries the largest negative partial coefficient across all three 1–7 scores:
    - `design_quality` ($R^2 = 0.1208$): **$\beta = -0.4076$**, $\text{SE} = 0.0882$, **$p = 3.79 \times 10^{-6}$**
    - `aesthetics` ($R^2 = 0.0754$): $\beta = -0.3793$, $\text{SE} = 0.0965$, $p = 8.44 \times 10^{-5}$
    - `usability` ($R^2 = 0.1377$): $\beta = -0.3812$, $\text{SE} = 0.0901$, $p = 2.31 \times 10^{-5}$
  - **Total critique count (`n_comments`)**: `design_quality` $\beta = -0.1023, \text{SE} = 0.0286, p = 3.42 \times 10^{-4}$.
  - **Generic clutter (`clutter`)**: `design_quality` $\beta = -0.0964, \text{SE} = 0.0419, p = 0.0215$; `aesthetics` $\beta = -0.0952, \text{SE} = 0.0458, p = 0.0379$.
  - **Missing affordance (`affordance`)**: `design_quality` $\beta = -0.0896, \text{SE} = 0.0341, p = 0.0086$; `aesthetics` $\beta = -0.0749, \text{SE} = 0.0352, p = 0.0334$.
  - *Methodological Caveat (`R1-M5`)*: Because critique comments are co-authored alongside Likert scores (endogenous regressors) and 1–7 ratings are right-compressed near `5.8/7`, `UICrit` OLS provides correlational triangulation rather than standalone causal proof; causal orthogonality is established independently via 168 surgical HTML perturbations in Round 3 Track 3A.
- **`WebDevJudge` (`N = 105` AI-generated HTML apps, `[PIPELINE ARTIFACT]`)**:
  - Earned interaction craft (`event_bindings`) correlates positively with automated task pass rate (v1 extractor Spearman $r = +0.2545, p = 0.0088$; hardened v2.1 extractor `data/webdevjudge_avrd_v2.csv`: **$r = +0.2128, p = 0.0293$**).
  - `tabular-nums` appears in only **1 of 105** AI-generated web apps (**`0.95%`**), documenting widespread base-model omission of quantitative typography craft.
- **Verdict**: `K02` **supported** observationally; causally verified in Round 3 Track 3A.

### 2.3 `K03` — Optimal-Band Non-Monotonicity (`WebDevJudge`, **REFUTED / INCONCLUSIVE**)
- Simonsohn's (2018) Two-Lines U-shape test on `WebDevJudge` (`N = 105` apps):
  - **`n_controls`**: breakpoint = `11.0`; left slope $s_1 = +0.0104$ ($p = 0.3908, n_1 = 80$), right slope $s_2 = -0.0048$ ($p = 0.4855, n_2 = 29$). **Refuted**.
  - **`log(1 + n_nodes)`**: breakpoint = `4.208` ($\approx 66$ nodes); left slope $s_1 = +0.1288$ ($p = 0.1507, n_1 = 58$), right slope $s_2 = -0.2042$ ($p = 0.0594, n_2 = 47$). **Inconclusive** (fails two-sided $\alpha = 0.05$).
- **Verdict**: `K03` **refuted on `n_controls` / inconclusive on `log(1+n_nodes)`**. Complexity tolerance is not a universal scalar constant; it is governed by signal-to-chrome separation (`AVRD-FG` v2.1) and occasion.

### 2.4 `K01` — Cartographic Figure–Ground Margin `m_fg_dom` v1 (**FALSIFIED → REFINED TO `AVRD-FG` v2.1**)
- On `WebDevJudge` (`N = 105`), v1 `m_fg_dom` had zero correlation with pass rate (Spearman $r = +0.0045, p = 0.9639$).
- On `taste-ablation` (`N = 12` blind Opus pairs), the Opus winner had *lower* v1 `m_fg_dom` in `10/12` pairs because (1) v1 `css_borders` conflated structural 1px data-table grid dividers with decorative box-in-box cards, and (2) blind Opus itself preferred verbose, chrome-heavy HTMLs (`K06`).
- **Verdict**: v1 construct **falsified**, directly triggering the `AVRD-FG` v2 / v2.1 three-way decomposition (`S_def`, `S_struct`, `S_craft`) in Round 2.

### 2.5 `K05` — Hygiene-Floor Ceiling Saturation (`design-pipeline` Artifacts)
- Static anti-slop checks in `taste-ablation-2026-12-10` saturate at **`90.6%–100%`** across both `taste` and `bare` arms (`total_pills = 0.0`, `css_tabular = 1.0` in both arms), confirming binary hygiene checks cannot discriminate experiential taste.
- Across `taste` vs `bare` (`n = 12` each), `taste` significantly lifts `aria_nodes` (`5.917` vs `2.500`, Cohen's $d = +1.157, p = 0.0132$) and `css_animations` (`1.333` vs `0.000`, $d = +0.915, p = 0.0365$), driving an overall `AVRD-FG` v2.1 earned-craft lift (`s_craft_raw`: `4.8418` vs `4.2334`, $d = +1.055, p = 0.0086$).
- **Verdict**: `K05` **supported**.

### 2.6 `K06` — Automated Judge Confounding & the Slop Equilibrium (`T3`)
1. **`UICrit` Human vs. LLM Critique Audit (`n = 8,390` human vs `1,058` LLM, `[PUBLIC HUMAN DATA]`)**:
   - Generic clutter over-indexing: LLM **`18.15%`** vs human **`5.38%`** (**`OR = 3.903`**, **$p = 4.74 \times 10^{-54}$**).
   - Alignment/typography under-indexing: LLM **`28.36%`** vs human **`44.82%`** (**`OR = 0.487`**, **$p = 3.03 \times 10^{-24}$**).
   - Interactive affordance under-indexing: LLM **`19.38%`** vs human **`38.50%`** (**`OR = 0.384`**, **$p = 5.67 \times 10^{-34}$**).
   - Verbosity ratio: **`1.074`** (mean `67.0` vs `62.4` words).
2. **`taste-ablation-2026-12-10` Blind Opus Pairwise Forensics (`N = 12` pairs, `[PIPELINE ARTIFACT]`, `data/taste_ablation_12_pairs_avrd_v2.csv`)**:

| Pairwise Winner Metric (`win − lose`) | Non-Tie Wins (`k/n`) | Ties | Win Share (Clopper–Pearson 95% CI) | Mean $\Delta$ | Exact Two-Sided $p$ | BH $q$ ($M=6$) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `delta_bytes > 0` (HTML Verbosity) | **10 / 12** | 0 | **83.3%** `[51.6%, 97.9%]` | `+2,123.25 B` | **0.0386** | 0.2314 |
| `delta_s_def > 0` (Defensive Noise v2.1) | **8 / 11** | 1 | **72.7%** `[39.0%, 94.0%]` | `+0.4478` | 0.2266 | 0.5781 |
| `delta_s_struct > 0` (Structural Ink) | 6 / 8 | 4 | 75.0% `[34.9%, 96.8%]` | `+0.9792` | 0.2891 | 0.5781 |
| `delta_m_fg_v2 > 0` (Figure–Ground Margin) | 4 / 12 | 0 | 33.3% `[9.9%, 65.1%]` | `-0.1795` | 0.3877 | 0.5815 |
| `win_slot == 'A'` (Overall Position Skew) | 7 / 12 | 0 | 58.3% `[27.7%, 84.8%]` | `0.5833` | 0.7744 | 0.9293 |
| `delta_s_craft > 0` (Earned Craft v2.1) | **6 / 12** | 0 | **50.0%** `[21.1%, 78.9%]` | `+0.1016` | **1.0000** | 1.0000 |

   - **Safety-veto blindness**: `has_yuan_symbol = 0.333` (`4/12`) in *both* `taste` and `bare` arms — Chinese Yuan `¥` symbols appeared on US equities (`NVDA`/`AAPL`) in all 4 `watchlist` pairs, and blind Opus caught **`0/4` (`0%`)**.
   - **Small-$N$ Multiplicity Caveat (`R1-M5`)**: At $N = 12$, only `delta_bytes > 0` reaches nominal $p = 0.0386$, and no single pairwise Opus metric survives Benjamini–Hochberg FDR $< 0.05$ across $M = 6$ tests ($q_{\text{BH}} \ge 0.2314$). These 12 pairs therefore serve as **directional exploratory evidence** triangulating with high-powered `UICrit` ($N = 9,448$ critiques, $p < 10^{-23}$).
3. **Human Ground-Truth Control (`WebDevJudge`, `[PUBLIC HUMAN DATA]`)**: Human pairwise labels show zero slot bias (`model_a = 269/545` non-ties = `49.36%`, binomial $p = 0.7972$).
- **Verdict**: `K06` **supported** (with explicit small-$N$ caveat on `taste-ablation`).

### 2.7 `K07` — Verbal Bottleneck (`UICrit`)
- Under 5-fold `GroupKFold` grouped by `rico_id` (`N = 2,980`), task prompt text alone achieves **$R^2 = 0.0771$** predicting `design_quality_rating`, rising to **$R^2 = 0.3060$** when grounded visual critique features are added (extended to DOM/CSS features vs prose on `WebDevJudge` in Round 2).

### 2.8 `K12` — `KATANAview` Chrome-Tax & Pill Concentration (`[STATIC CODE AUDIT]`)
- Across all **48 panels (`153,177` non-test LOC, `86` CSS files)** (`data/katanaview_48_panels_audit.csv`, `data/katanaview_48_coupling_and_hints_v2.csv`):
  - Totals: **`2,122`** raw chrome tax, **`106`** TSX pills/badges, **`739`** buttons, **`500`** menus/popovers, **`1,321`** v1 regex hints (`1,150` v2 distinct hints: `662` `title=` + `31` `<Tooltip>` + `457` empty/placeholder hints), **`34`** `flash_anim` cues across **`7/48`** panels (`watchlist` 11, `order-book` 10, `kit` 4, `book-delta` 4, `chart` 2, `journal` 2, `analysis` 1).
  - **Exact 10-vs-15 Panel Split (`R2-M4` fix)**:
    - Top-10 `chrome_tax_raw` panels (`chart` 561, `kit` 228, `ledger-tables` 152, `replay-trading` 124, `watchlist` 112, `journal` 96, `analysis` 87, `run-center` 85, `dom` 64, `rebalance` 62) hold **`1,571 / 2,122` (`74.03%`)** of chrome tax and **`82 / 106` (`77.36%`)** of TSX pills.
    - All **10 pill-bearing panels** (`chart` 36, `analysis` 32, `watchlist` 8, `data-status` 7, `script-screener` 7, `heatmap` 6, `ledger-tables` 4, `screener` 3, `kit` 2, `backtest` 1) hold **`106 / 106` (`100.0%`)** of TSX pills and **`1,301 / 2,122` (`61.31%`)** of chrome tax.
    - Overlap = **5 panels** (`chart`, `analysis`, `watchlist`, `ledger-tables`, `kit`); Priority Union = **15 panels** (`31.25%` of app).

---

## 3. Round 1 Self-Refutation Log

1. **Self-Refutation A (Task Nesting vs. Rater Subjectivity in `UICrit`)**: Restricting to the `19` exact identical `(rico_id, task)` pairs (`38` rows) still yields near-zero agreement (`ICC_same_task`: `aesthetics = 0.0743`, `design_quality = 0.1783`, `usability = 0.0182`). Both rater idiosyncrasy *and* upper-end restriction of range (`mean 5.75–5.82 / 7`) depress absolute-rating ICC, motivating forced pairwise / trade-off comparisons (`F-HLCP` & `AD-CTE`).
2. **Self-Refutation B (`KATANAview` Store Plumbing & `tabular-nums` Regex Correction)**: Initial naive hook regexes missed `@tanstack/react-store` and global stylesheets. Re-auditing imports and all `86` CSS files revealed **`47/48`** panels bind to static shared stores (`only packs` lacks static store refs; all `48/48` share panel shell infrastructure) and **`64/86`** CSS files already enforce `tabular-nums` (with only `1/86` CSS file containing a single pill rule). The real deficit is **live drag/crosshair coupling** (`6/48 = 12.5%`, Round 2) plus concentrated TSX pills (`106`) and defensive hints (`1,150` v2).
3. **Self-Refutation C (`order-ticket` Hex Color Audit)**: Round 1 keyword regex missed hex color overrides. Round 2 exact CSS hex/`rgb()` parsing (`inspect_css_colors()`) confirmed all 4 `taste` `order-ticket` files (`w28`, `w41`, `w49`, `w63`) injected blue accents (`1–2` hues each) and 3 injected burnt-orange/rust accents (`#c2410c`/`#b8551c`), whereas `w70_bare` and `w80_bare` retained zero blue hues.

# Research Project G — A Computational Theory of Taste

**Experimental Object**: [`XartLab/design-pipeline`](https://github.com/XartLab/design-pipeline) (HEAD `8aafc6bd406e7cbc5dd4f8f98d57da165d05adc3`, PRs `#592`–`#595`)  
**Target Product Context**: `KATANAview` (ATAS X-inspired personal algorithmic trading platform; **zero product code modified**)  
**Edition**: v2.1 (Post-Independent-Peer-Review Hardened — all `R1-M1..M6` and `R2-M1..M5` revisions implemented and verified)

> **Epistemic Integrity Notice**: Zero real human verdicts from the `KATANAview` owner exist in this study; **no LLM was used to impersonate the owner**, and real-owner causal ablations remain explicitly marked **Not Run** (pre-registered protocol in `paper.md` §4.1). Every finding is tagged by provenance: `[PUBLIC HUMAN DATA]`, `[PIPELINE ARTIFACT]`, `[STATIC CODE AUDIT]`, or `[FORMAL / SIMULATION]`.

---

## Folder Contents & Reading Order

| File / Directory | Description |
| :--- | :--- |
| **`paper.md`** | Standalone v2.1 research paper: 4 original theoretical/algorithmic pillars (`AVRD-FG` v2.1, `M_FG,v2` + Pareto Craft Floor, Judge–Generator Slop Equilibrium + `GDS-RD`, `F-HLCP` + `AD-CTE` + Cross-Fitted Student-$t$ `PPI++`), 4-round empirical & simulation evidence, 11-stage `design-pipeline` Keep/Modify/Delete blueprint, ROI-ranked `KATANAview` refactoring roadmap, and 67 verbatim-verified references. |
| **`01_hypothesis_ledger.md`** | 8-axis problem map, full traceability of 36 cross-disciplinary hypotheses (`H01`–`H36` across 9 fields) narrowed via 3 adversarial debate panels into 12 locked core hypotheses (`K01`–`K12`) with pre-registered falsification criteria. |
| **`02_round1_empirical_anatomy.md`** | Round 1 empirical forensics across `UICrit` (`N=2,980`), `WebDevJudge` (`N=654` pairs / `105` apps), `taste-ablation-2026-12-10` (`24` HTMLs / `12` Opus pairs), and `KATANAview` (`48` panels / `153,177` LOC), including 3 self-refutations. |
| **`03_round2_theory_and_algorithms.md`** | Round 2 `AVRD-FG` v2.1 decomposition, `F-HLCP` 200-seed survival-metric benchmark (zero-oracle `L4`, declared-veto `L4b`, fair hierarchical `L2p`, mixed-pick prevalence sweep), `AD-CTE` 2,000-sim exam audit, and self-refutations. |
| **`04_round3_4_causal_pipeline_and_convergence.md`** | Round 3–4 causal perturbations (`168` real HTML counterfactuals), unbiased CRN `GDS-RD` component ablation (`S0`–`S3d`), exact discrete rule-censoring dichotomy (`Track 4A`), mixed-pick cost sensitivity (`Track 4B`), 4-fold cross-fitted Student-$t$ `PPI++` 3-regime crossover (`Track 4C`), and 11-stage pipeline matrix. |
| **`05_peer_review_and_rebuttal.md`** | Point-by-point audit and verified remediation log for all 11 independent adversarial peer-review revisions (`R1-M1..M6`, `R2-M1..M5`). |
| **`prototype/katanaview_taste_proofsheet.html`** | Single-file, zero-dependency offline draggable `KATANAview` proof-sheet comparing `Bare AI Slop`, `Blind Minimalist`, and `AVRD-FG Earned Craft`, with live `getComputedStyle` telemetry, `(symbol, channelId)` synchronized chart/DOM/ticket drag + keyboard controls, and interactive `F-HLCP` + `AD-CTE` Mini-Lab with valid YAML rule export. |
| **`code/`** | Fully reproducible Python suite (`avrd_metrics.py`, `fhlcp_learner.py`, `adcte_exam.py`, `round3_experiments.py`, `round4_convergence_and_sensitivity.py`, `generate_figures.py`, `run_all.py`). |
| **`data/`** | 15 curated v2.1 empirical and simulation datasets (`.csv` and `.json`). |
| **`assets/`** | 6 publication-grade PNG + SVG figure pairs (`fig1`–`fig6`) generated directly from `data/`. |

---

## Quick-Start Reproducibility

```bash
# Fast verification (~15s): validates all 15 datasets, runs AVRD-FG v2.1 adversarial
# tests C1..C7 + smoke benchmarks for zero-oracle F-HLCP and cross-fitted AD-CTE/PPI++,
# and regenerates all 6 PNG+SVG figures directly from data/
python3 -u code/run_all.py --mode verify

# Full Monte Carlo reproduction (~25 min): re-runs Rounds 2, 3, and 4 from scratch
python3 -u code/run_all.py --mode full
```

To inspect the interactive trading interface proof-sheet and `F-HLCP` / `AD-CTE` Mini-Lab, open `prototype/katanaview_taste_proofsheet.html` directly in any local browser (zero internet or external CDN dependencies).

---

## Headline Verified Findings (v2.1)

1. **Taste Geometry (`K02`, `K04`)**: Human UI ratings have near-zero population consensus (`UICrit` aesthetics `ICC(1,1) = 0.0188 [-0.0172, 0.0538]`), `16.3:1` efficiency-before-aesthetics discordance, and heavy human penalties on pill/border chrome ($\beta = -0.4076, p = 3.79 \times 10^{-6}$, `[PUBLIC HUMAN DATA]`). `AVRD-FG` v2.1 achieves exact `24/24` causal separation between defensive noise ($S_{\text{def}}$) and earned craft ($S_{\text{craft}}$) across `168` real HTML perturbations while blocking Minimalist-Void Goodhart attacks (`m_fg_v2 = 0.0`, `pareto_pass = 0`).
2. **Slop Equilibrium & `GDS-RD` (`T3`, `K06`, `K11`)**: In `UICrit`, LLMs over-flag generic clutter (`OR = 3.903, p = 4.74 \times 10^{-54}`) while missing alignment (`OR = 0.487`) and affordance (`OR = 0.384`); in `taste-ablation` (`N = 12` exploratory), blind Opus favors larger bytes (`10/12`, $p = 0.0386$, $q_{\text{BH}} = 0.2314$) while flipping coins on `s_craft_raw` (`6/12`, $p = 1.00$) and catching `0/4` `¥` currency vetoes. Under unbiased CRN (`200` seeds), Best-of-24 biased LLM selection drops significantly below single-pass at $\gamma = 1.50$ (`-5.3485` vs `-4.5641`, $p = 0.0497$), whereas identical-pool `GDS-RD` (`S3c`) hits `+2.7404` (`+7.57` over `S1`, $p = 2.39 \times 10^{-69}$, `0.0%` veto).
3. **Few-Shot Learning & Exact Discrete Censoring (`K08`, `K09`)**: Zero-oracle `F-HLCP` (`L4`) cuts truncated RMST to 85% accuracy by **`-73.6%`** vs `taste-core.cjs` (`8.15` vs `30.89`) and **`-30.5%`** vs fair hierarchical `L2p` (`11.72`), while declared-veto `L4b` reaches `6.42` (`-79.2%`) and mixed-pick advantage persists up to `2.5×` cognitive cost. Under exact discrete rule clamping, $\epsilon = 0$ stalls strictly locked drifted axes at `3.88% (+16) / 6.01% (+36)`; surgical $\epsilon = 0.20$ probing restores `61.57%` (`83.06%` full subspace) with **`0.00%`** stationary false alarms across clean and noisy controls.
4. **Anytime-Valid Exam & `PPI++` Boundary (`K10`)**: `AD-CTE` cuts continuous-peeking Type-I error from `14.50%` to **`0.05%`**, eliminates `17.95%–31.65%` `unsure` gaming (**`0.00%`**), and stays Type-I safe (`0.00%`) under forecast miscalibration. True 4-fold cross-fitted Student-$t$ `PPI++` rescues naive-LLM coverage collapse (`0.00%–3.30%` → `92.40%–96.55%`) and beats Wilson CI width (`-3.38%` to `-8.94%`) **only when $\hat{\rho}_{Y,f} \ge 0.65$ and $n_h \ge 16$**.
5. **`KATANAview` Audit (`K12`)**: Across `48` panels (`153,177` LOC), `47/48` bind to static stores yet only `6/48` (`12.5%`) sync live drag/crosshair state; top-10 chrome panels hold `74.03%` (`1,571/2,122`) of chrome tax, all 10 pill panels hold `100%` (`106/106`) of TSX pills (`union = 15` panels), and `7/48` panels have tick `flash_anim` cues.

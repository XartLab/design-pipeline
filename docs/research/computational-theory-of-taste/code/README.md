# Reproducible Codebase — Computational Theory of Taste (v2.1)

All scripts are self-contained, use standard scientific Python (`numpy`, `pandas`, `scipy`, `matplotlib`, `beautifulsoup4`), and default to relative paths (`../data/` and `../assets/`).

## Quick Verification (~45 seconds)

```bash
python3 -u code/run_all.py --mode verify
```

Verifies all 15 curated datasets in `../data/`, runs deterministic adversarial self-tests (`C1`–`C7`) of `AVRD-FG` v2.1, executes smoke benchmarks for zero-oracle `F-HLCP` and 4-fold cross-fitted `AD-CTE` / Student-$t$ `PPI++`, and regenerates all 6 publication figure pairs (`PNG` + `SVG`) under `../assets/`.

## Full Monte Carlo Reproduction (~25 minutes)

```bash
python3 -u code/run_all.py --mode full
```

## Modules

| File | Role |
| :--- | :--- |
| `avrd_metrics.py` | Attention-Bounded Visual Rate-Distortion (`AVRD-FG` v2.1), exact `M_FG,v2` with $\mathbb{I}[S_{\text{struct}} > 0]$ gate, Pareto Craft Floor, 6 single-axis BeautifulSoup HTML counterfactual perturbation operators, CSS hex/`rgb()` color forensics, and adversarial self-test suite `C1`–`C7`. |
| `fhlcp_learner.py` | Factored Hierarchical Lexicographic-Contextual Preference Learner (`F-HLCP` v2.1): zero-oracle Beta-Bernoulli veto discovery (`L4`) + declared-veto ablation (`L4b`), fair hierarchical active comparator (`L2p`), attribute-attributed mixed-pick Plackett–Luce, right-censoring-safe survival metrics (`RMST`, median `[IQR]`, Wilson reach %), mixed-prevalence sweep, and human-editable YAML export. |
| `adcte_exam.py` | Anytime-Valid Debiased Counterfactual Taste Exam (`AD-CTE` v2.1): Ville-guaranteed graded Kelly $e$-process, zero-nat `unsure` mapping ($q = 0.50$), forecast miscalibration sweep (`q_bias`), hygiene-gate separation, and 4-fold cross-fitted Student-$t$ `PPI++` vs Wilson score CI. |
| `round3_experiments.py` | Track 3A (`168` surgical HTML perturbations + Minimalist-Void Goodhart stress test), Track 3B (soft-rule calibrated score-CUSUM drift), and Track 3C (unbiased CRN `GDS-RD` component ablation `S0`–`S3d` with identical base pool covariance, zero exogenous craft gift, and real 12-query `F-HLCP`). |
| `round4_convergence_and_sensitivity.py` | Track 4A (exact discrete-clamped rule censoring on strictly locked flipped axes + dual clean/noisy stationary controls), Track 4B (mixed-pick cognitive effort cost sensitivity `1.0×`–`2.5×`), and Track 4C (3-regime 4-fold cross-fitted Student-$t$ `PPI++` vs Wilson CI crossover). |
| `generate_figures.py` | Generates all 6 publication-grade PNG + SVG figure pairs under `../assets/` strictly from `../data/`. |
| `run_all.py` | Unified `--mode verify` and `--mode full` reproducibility runner. |

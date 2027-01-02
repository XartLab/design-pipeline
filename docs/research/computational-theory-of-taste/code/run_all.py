"""
One-command offline reproduction & verification runner for:
  Research Project G — Computational Theory of Taste (v2.1 Post-Review).

Modes:
  --mode verify (default, ~15s): Verifies all curated datasets in ../data/, runs deterministic
      adversarial self-tests of AVRD-FG v2.1, zero-oracle F-HLCP, and cross-fitted AD-CTE/PPI++,
      and regenerates all 6 publication figures under ../assets/ directly from ../data/.
  --mode full (~25 min): Re-runs the full Monte Carlo suites (Round 2 F-HLCP + AD-CTE, Round 3
      Track 3B/3C + optional Track 3A if --html-dir is provided, Round 4 Track 4A/4B/4C) into
      --out-dir and regenerates all 6 publication figures.
"""
from __future__ import annotations

import argparse
import subprocess
import sys
import time
from pathlib import Path

CODE_DIR = Path(__file__).resolve().parent
ROOT_DIR = CODE_DIR.parent
DATA_DIR = ROOT_DIR / "data"
ASSETS_DIR = ROOT_DIR / "assets"

sys.path.insert(0, str(CODE_DIR))
import avrd_metrics
import fhlcp_learner
import adcte_exam


def run_verify():
    t0 = time.time()
    print("=== [1/4] Verifying curated data artifacts ===")
    expected = [
        "round1_summary.json",
        "round1_partB_forensics.json",
        "katanaview_48_panels_audit.csv",
        "katanaview_48_coupling_and_hints_v2.csv",
        "taste_ablation_24_avrd_v2.csv",
        "taste_ablation_12_pairs_avrd_v2.csv",
        "webdevjudge_avrd_v2.csv",
        "round2_track2a_2c.json",
        "round2_track2a_extra.json",
        "round2_track2b_fhlcp.json",
        "round2_track2c_adcte.json",
        "track3a_168_perturbations.csv",
        "round3_all_results.json",
        "round4_convergence_results.json",
        "track4a_exact_discrete_censoring.json",
    ]
    missing = [f for f in expected if not (DATA_DIR / f).exists()]
    if missing:
        raise FileNotFoundError(f"Missing expected data artifacts: {missing}")
    print(f"  OK: All {len(expected)} curated data artifacts present in {DATA_DIR.name}/")

    print("\n=== [2/4] Smoke-testing AVRD-FG v2.1 adversarial suite + surgical DOM perturbations ===")
    adv = avrd_metrics.run_adversarial_self_test()
    assert adv["C1_3font_minimalist_void"]["m_fg_v2"] == 0.0 and adv["C1_3font_minimalist_void"]["pareto_pass"] == 0
    assert adv["C3_potemkin_craft"]["s_craft_raw"] == 0.0 and adv["C3_potemkin_craft"]["m_fg_v2"] == 0.0
    assert adv["C6_empty_div_padding_base"]["m_fg_v2"] == adv["C6_empty_div_padding_500"]["m_fg_v2"]
    sample_html = """<!doctype html><html><head><style>
      body{background:#0b0f14;color:#e6edf3;font-family:sans-serif}
      .price{font-size:32px;font-variant-numeric:tabular-nums;color:#f8fafc}
      .dom{display:grid;grid-template-columns:1fr 1fr;border-top:1px solid #1e293b}
    </style></head><body>
      <main><h1 class="price">138.42</h1><div class="dom" data-sync="true"><input type="range"></div></main>
    </body></html>"""
    base = avrd_metrics.extract_avrd_v2(sample_html)
    pilled = avrd_metrics.extract_avrd_v2(avrd_metrics.perturb_html(sample_html, "add_pills"))
    assert pilled.s_def_raw > base.s_def_raw and abs(pilled.s_craft_raw - base.s_craft_raw) < 1e-6, "AVRD orthogonality check failed"
    print(f"  OK: Adversarial C1..C7 passed; base S_def={base.s_def_raw:.2f}, S_craft={base.s_craft_raw:.2f} -> +pills S_def={pilled.s_def_raw:.2f}, S_craft={pilled.s_craft_raw:.2f}")

    print("\n=== [3/4] Smoke-testing zero-oracle F-HLCP (6 seeds) & cross-fitted AD-CTE/PPI++ (200 sims) ===")
    res_fhlcp = fhlcp_learner.run_fhlcp_benchmark(n_seeds=6, max_effort_budget=24.0, p_mixed_emit=0.35)
    l4_acc24 = res_fhlcp["lexicographic_contextual"]["acc_by_effort"]["L4_FHLCP_learned_veto_mixed"]["24"]["mean"]
    assert l4_acc24 > 0.85, f"Unexpectedly low F-HLCP smoke accuracy: {l4_acc24}"
    res_adcte = adcte_exam.run_adcte_benchmark(n_sims=200, seed=42)
    peeking_e = res_adcte["continuous_peeking_type1_error"]["adcte_graded_eprocess"]
    assert peeking_e <= 0.05, f"Anytime-valid Type-I exceeded 0.05: {peeking_e}"
    print(f"  OK: Zero-oracle F-HLCP L4@24 acc={l4_acc24*100:.1f}% | AD-CTE graded e-process peeking Type-I={peeking_e*100:.2f}%")

    print("\n=== [4/4] Regenerating all 6 publication figures (PNG + SVG) ===")
    subprocess.run(
        [sys.executable, str(CODE_DIR / "generate_figures.py"), "--data-dir", str(DATA_DIR), "--out-dir", str(ASSETS_DIR)],
        check=True,
    )
    print(f"\nALL VERIFICATION CHECKS PASSED in {time.time() - t0:.1f}s")


def run_full(out_dir: Path, html_dir: Path | None):
    out_dir.mkdir(parents=True, exist_ok=True)
    print(f"Running full v2.1 Monte Carlo regeneration into {out_dir}...")
    subprocess.run([sys.executable, str(CODE_DIR / "fhlcp_learner.py"), "--output-dir", str(out_dir)], check=True)
    subprocess.run([sys.executable, str(CODE_DIR / "adcte_exam.py"), "--output-dir", str(out_dir)], check=True)
    cmd3 = [sys.executable, str(CODE_DIR / "round3_experiments.py"), "--output-dir", str(out_dir)]
    if html_dir is not None:
        cmd3.extend(["--html-dir", str(html_dir)])
    subprocess.run(cmd3, check=True)
    subprocess.run([sys.executable, str(CODE_DIR / "round4_convergence_and_sensitivity.py"), "--output-dir", str(out_dir)], check=True)
    subprocess.run([sys.executable, str(CODE_DIR / "generate_figures.py"), "--data-dir", str(out_dir), "--out-dir", str(ASSETS_DIR)], check=True)
    print("FULL REPRODUCTION COMPLETE")


def main():
    parser = argparse.ArgumentParser(description="Verify or fully reproduce Computational Theory of Taste v2.1 experiments.")
    parser.add_argument("--mode", choices=["verify", "full"], default="verify")
    parser.add_argument("--out-dir", type=Path, default=ROOT_DIR / "repro_output")
    parser.add_argument("--html-dir", type=Path, default=None, help="Optional path to taste-ablation-2026-12-10 HTML directory.")
    args = parser.parse_args()
    if args.mode == "verify":
        run_verify()
    else:
        run_full(args.out_dir, args.html_dir)


if __name__ == "__main__":
    main()

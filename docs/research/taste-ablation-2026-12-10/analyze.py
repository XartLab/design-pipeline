"""按 plan.md 的判定规则出结果。用法：python3 -I analyze.py"""
import json, math, sys
from pathlib import Path
from statistics import mean, pvariance, variance

data = Path(__file__).resolve().parent / 'data'
def load(name):
    return json.loads((data / name).read_text(encoding='utf-8'))

m = load('map.json')
measures = load('measure.json')
if len(m) != 24 or measures.keys() != m.keys():
    raise ValueError('Expected the same 24 case IDs in map.json and measure.json')
rows = []
for wid, v in m.items():
    r = measures[wid]
    if r['scenario'] != v['scenario']:
        raise ValueError(f'Scenario mismatch for {wid}')
    rows.append({**v, 'wid': wid, 'score': r['score'], 'checks': r['checks'], 'contract': r['contract']})

scen = ['order-ticket', 'watchlist', 'param-explorer']
out = {'cells': {}, 'checks': {}}
ds, ses, sig = [], [], []
for s in scen:
    t = [r['score'] for r in rows if r['scenario'] == s and r['arm'] == 'taste']
    b = [r['score'] for r in rows if r['scenario'] == s and r['arm'] == 'bare']
    vt = variance(t) if len(t) > 1 else 0.0
    vb = variance(b) if len(b) > 1 else 0.0
    d = mean(t) - mean(b)
    se2 = vt / len(t) + vb / len(b)
    ds.append(d); ses.append(se2); sig.append((vt + vb) / 2)
    out['cells'][s] = {'taste': t, 'bare': b, 'mean_taste': round(mean(t), 1), 'mean_bare': round(mean(b), 1), 'diff': round(d, 1)}
    # 每条检查的通过数
    keys = sorted({k for r in rows if r['scenario'] == s for k in r['checks']})
    out['checks'][s] = {k: {a: sum(1 for r in rows if r['scenario'] == s and r['arm'] == a and r['checks'].get(k)) for a in ('bare', 'taste')} for k in keys}

D = mean(ds)
SE = math.sqrt(sum(ses)) / len(scen)
z = D / SE if SE > 0 else float('inf') if D else 0.0
p = math.erfc(abs(z) / math.sqrt(2)) if SE > 0 else (0.0 if D else 1.0)
sigma = math.sqrt(mean(sig)) if sig else 0
n_needed = math.ceil(2 * sigma ** 2 * (1.959964 + 0.841621) ** 2 / (len(scen) * 5 ** 2)) if sigma else None
out['quant'] = {'D': round(D, 2), 'SE': round(SE, 2), 'z': round(z, 2) if math.isfinite(z) else z, 'p': round(p, 4), 'pooled_sigma': round(sigma, 2), 'n_per_cell_for_5pt': max(3, n_needed) if n_needed else None}

# 盲评
j = load('judge_results.json')
if len(j) != 12:
    raise ValueError('Expected 12 blind comparisons')
wins = sum(1 for x in j if x['overall_arm'] == 'taste')
losses = sum(1 for x in j if x['overall_arm'] == 'bare')
ties = sum(1 for x in j if x['overall_arm'] == 'tie')
n = wins + losses
def binom_two_sided(k, n):
    if n == 0:
        return 1.0
    pk = [math.comb(n, i) / 2 ** n for i in range(n + 1)]
    return min(1.0, sum(x for x in pk if x <= pk[k] + 1e-12))
dims = {}
for x in j:
    for dim, arm in x['dims_arm'].items():
        dims.setdefault(dim, {'taste': 0, 'bare': 0, 'tie': 0})[arm] += 1
out['judge'] = {'taste_wins': wins, 'bare_wins': losses, 'ties': ties, 'p': round(binom_two_sided(wins, n), 4), 'dims': dims}

q, jd = out['quant'], out.get('judge')
if jd and q['p'] < 0.05 and q['D'] > 0 and jd['taste_wins'] + jd['bare_wins'] >= 12 and jd['taste_wins'] > jd['bare_wins']:
    verdict = '初步支持'
elif jd and q['p'] < 0.05 and q['D'] < 0 and jd['taste_wins'] + jd['bare_wins'] >= 12 and jd['bare_wins'] > jd['taste_wins']:
    verdict = '初步反对'
else:
    verdict = '待定'
out['verdict'] = verdict
sys.stdout.buffer.write((json.dumps(out, ensure_ascii=False, indent=1) + '\n').encode('utf-8'))

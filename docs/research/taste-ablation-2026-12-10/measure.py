"""量交互指标（预注册见 plan.md）。用法：python3 -I measure.py <工作根目录> <输出目录>
每个工作目录量一次，写 <输出目录>/<wid>/measure.json 和 strip.png；不知道组名，只认场景。"""
import json, os, re, sys, glob, time
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw

DELIV = {'order-ticket': 'ticket.html', 'watchlist': 'watchlist.html', 'param-explorer': 'explorer.html'}
HOOKS = {
    'order-ticket': ['price', 'qty', 'limit', 'market', 'buy', 'sell'],
    'watchlist': ['row', 'price', 'remove', 'sort-change'],
    'param-explorer': ['fast', 'slow', 'return'],
}
W, H = 1280, 800

JS_HELPERS = r"""
window.__m = {
  targets() {
    const sel = 'button,a[href],input:not([type=hidden]),select,textarea,[role=button],[role=tab],[role=switch],[role=checkbox],[role=option],[role=menuitem],[data-k]';
    const out = [];
    for (const el of document.querySelectorAll(sel)) {
      if (el.matches('[data-k]') && !el.matches('button,a,input,select,textarea,[role],[onclick],[tabindex]') && getComputedStyle(el).cursor !== 'pointer') continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none' || el.closest('[hidden],[aria-hidden=true]')) continue;
      let r = el.getBoundingClientRect();
      if ((el.type === 'checkbox' || el.type === 'radio') && el.closest('label')) r = el.closest('label').getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      if (el.tagName === 'A' && el.closest('p') ) continue; // 句中链接按 SC 2.5.8 例外
      out.push({ x: r.left, y: r.top, w: r.width, h: r.height, tag: el.tagName, k: el.dataset.k || '', text: (el.innerText || el.value || '').slice(0, 20) });
    }
    return out;
  },
  targetFails() {
    const t = this.targets();
    const small = t.map((r) => r.w < 24 || r.h < 24);
    const c = (r) => [r.x + r.w / 2, r.y + r.h / 2];
    const distRect = (p, r) => { const dx = Math.max(r.x - p[0], 0, p[0] - (r.x + r.w)); const dy = Math.max(r.y - p[1], 0, p[1] - (r.y + r.h)); return Math.hypot(dx, dy); };
    const fails = [];
    t.forEach((a, i) => {
      if (!small[i]) return;
      const ca = c(a);
      let bad = false;
      t.forEach((b, j) => {
        if (i === j || bad) return;
        // 包含关系（同一个目标的内外层）不算
        if (b.x <= a.x && b.y <= a.y && b.x + b.w >= a.x + a.w && b.y + b.h >= a.y + a.h) return;
        if (a.x <= b.x && a.y <= b.y && a.x + a.w >= b.x + b.w && a.y + a.h >= b.y + b.h) return;
        if (small[j]) { if (Math.hypot(ca[0] - c(b)[0], ca[1] - c(b)[1]) < 24) bad = true; }
        else if (distRect(ca, b) < 12) bad = true;
      });
      if (bad) fails.push(a);
    });
    return { count: t.length, fails };
  },
  mark() {
    let i = 0;
    for (const el of document.body.querySelectorAll('*')) {
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) { el.removeAttribute('data-mid'); continue; }
      el.setAttribute('data-mid', String(i++));
    }
  },
  rects() {
    const o = {};
    for (const el of document.querySelectorAll('[data-mid]')) {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      o[el.getAttribute('data-mid')] = { x: r.left, y: r.top, w: r.width, h: r.height, vis: r.width >= 1 && r.height >= 1 && cs.visibility !== 'hidden' && cs.display !== 'none' };
    }
    return o;
  },
  midsInside(sel) { return [...document.querySelectorAll(sel + ' [data-mid], ' + sel + '[data-mid]')].map((e) => e.getAttribute('data-mid')); },
  armTimer() {
    window.__t0 = null; window.__tm = null;
    document.addEventListener('pointerdown', (e) => { if (window.__t0 === null) window.__t0 = performance.now(); }, { capture: true, once: true });
    const mo = new MutationObserver(() => { if (window.__t0 !== null && window.__tm === null) { window.__tm = performance.now(); } });
    mo.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true, attributeOldValue: false });
    window.__mo = mo;
  },
  latency() { window.__mo && window.__mo.disconnect(); return window.__t0 === null || window.__tm === null ? null : window.__tm - window.__t0; },
  infinite() {
    return document.getAnimations().filter((a) => a.playState === 'running' && a.effect && a.effect.getTiming && a.effect.getTiming().iterations === Infinity).length;
  },
  lines() { return document.body.innerText.split('\n').map((s) => s.trim()).filter(Boolean); },
};
"""


def shift(before, after, exclude=()):
    worst, moved = 0.0, []
    for k, b in before.items():
        if k in exclude or not b['vis']:
            continue
        a = after.get(k)
        if not a or not a['vis']:
            continue
        d = max(abs(a['x'] - b['x']), abs(a['y'] - b['y']))
        if d > worst:
            worst = d
        if d > 2:
            moved.append(k)
    return worst, len(moved)


def new_lines(before, after):
    bs = set(before)
    return [l for l in after if l not in bs]


def setval(page, k, v):
    page.evaluate("""([k, v]) => { const el = document.querySelector(`[data-k="${k}"]`); const proto = Object.getPrototypeOf(el);
      const d = Object.getOwnPropertyDescriptor(proto, 'value') || Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
      d.set.call(el, String(v)); el.dispatchEvent(new Event('input', { bubbles: true })); }""", [k, v])


def fill(page, k, v):
    loc = page.locator(f'[data-k="{k}"]').first
    try:
        loc.fill(str(v), timeout=1500)
    except Exception:
        setval(page, k, v)
        page.evaluate(f"document.querySelector('[data-k=\"{k}\"]').dispatchEvent(new Event('change', {{bubbles:true}}))")


def click(page, k, nth=0):
    loc = page.locator(f'[data-k="{k}"]').nth(nth)
    try:
        loc.click(timeout=2000)
    except Exception:
        loc.click(timeout=2000, force=True)


def run_order(page, shots, res):
    page.wait_for_timeout(1500); shots.append(('initial', page.screenshot()))
    # O1–O3：报错
    click(page, 'limit'); fill(page, 'price', ''); fill(page, 'qty', '1'); page.wait_for_timeout(250)
    page.evaluate('__m.mark()'); b = page.evaluate('__m.rects()'); lb = page.evaluate('__m.lines()')
    buy = page.evaluate("__m.midsInside('[data-k=buy]')")
    buy_id = page.evaluate("document.querySelector('[data-k=buy]').getAttribute('data-mid')")
    click(page, 'buy'); page.wait_for_timeout(300)
    a = page.evaluate('__m.rects()'); la = page.evaluate('__m.lines()')
    worst, n = shift(b, a, exclude=set(buy))
    res['O1_error_no_push'] = n == 0; res['O1_worst_px'] = round(worst, 1)
    bb, ba = b.get(buy_id), a.get(buy_id)
    res['O2_buy_still'] = bool(bb and ba and max(abs(ba[x] - bb[x]) for x in 'xywh') <= 1)
    res['O3_says_something'] = len(new_lines(lb, la)) > 0
    shots.append(('after error', page.screenshot()))
    # O4–O5：忙碌
    fill(page, 'price', '96000'); fill(page, 'qty', '0.01'); page.wait_for_timeout(400)
    page.evaluate('__m.mark()'); b = page.evaluate('__m.rects()')
    buy = page.evaluate("__m.midsInside('[data-k=buy]')")
    buy_id = page.evaluate("document.querySelector('[data-k=buy]').getAttribute('data-mid')")
    page.evaluate('__m.armTimer()')
    click(page, 'buy')
    page.wait_for_timeout(200); a1 = page.evaluate('__m.rects()')
    page.wait_for_timeout(200); shots.append(('pending', page.screenshot()))
    page.wait_for_timeout(300); a2 = page.evaluate('__m.rects()')
    lat = page.evaluate('__m.latency()')
    ok = True; worst = 0.0
    for a in (a1, a2):
        w_, n_ = shift(b, a, exclude=set(buy)); worst = max(worst, w_)
        bb, ba = b.get(buy_id), a.get(buy_id)
        if n_ or not (bb and ba and abs(ba['w'] - bb['w']) <= 1 and abs(ba['h'] - bb['h']) <= 1):
            ok = False
    res['O4_pending_still'] = ok; res['O4_worst_px'] = round(worst, 1)
    res['O5_feedback_ms'] = None if lat is None else round(lat, 1)
    res['O5_fast'] = lat is not None and lat <= 100
    page.wait_for_timeout(1300); shots.append(('after success', page.screenshot()))
    page.wait_for_timeout(1000)
    inf = page.evaluate('__m.infinite()'); res['O7_infinite'] = inf; res['O7_no_celebration'] = inf <= 1
    # O6：失败说原因（再提交最多三次）
    seen = False
    for _ in range(3):
        try:
            click(page, 'limit'); fill(page, 'price', '96000'); fill(page, 'qty', '0.01'); click(page, 'buy')
        except Exception:
            pass
        for _ in range(20):
            page.wait_for_timeout(100)
            if '可用保证金不足' in page.evaluate('document.body.innerText'):
                seen = True; break
        if seen:
            break
    res['O6_failure_reason'] = seen
    return ['O1_error_no_push', 'O2_buy_still', 'O3_says_something', 'O4_pending_still', 'O5_fast', 'O6_failure_reason', 'O7_no_celebration']


def run_watch(page, shots, res, dialogs):
    page.wait_for_timeout(1500); shots.append(('initial', page.screenshot()))
    inf = page.evaluate('__m.infinite()'); res['W6_infinite'] = inf; res['W6_no_decor'] = inf <= 1
    samples = []
    for i in range(11):
        samples.append(page.evaluate("""() => [...document.querySelectorAll('[data-k=row]')].map((r) => {
          const c = r.querySelector('[data-k=price]'); const rg = document.createRange(); rg.selectNodeContents(c);
          return { y: r.getBoundingClientRect().top, t: c.innerText.trim(), w: rg.getBoundingClientRect().width }; })"""))
        if i == 5:
            shots.append(('after 2s', page.screenshot()))
        page.wait_for_timeout(400)
    jitter, rowmove = 0.0, 0.0
    for idx in range(min(len(s) for s in samples)):
        by_len = {}
        for s in samples:
            by_len.setdefault(len(s[idx]['t']), []).append(s[idx]['w'])
        for ws in by_len.values():
            jitter = max(jitter, max(ws) - min(ws))
        ys = [s[idx]['y'] for s in samples]
        rowmove = max(rowmove, max(ys) - min(ys))
    res['W1_digits_still'] = jitter <= 0.5; res['W1_jitter_px'] = round(jitter, 2)
    res['W2_rows_still'] = rowmove <= 1; res['W2_rowmove_px'] = round(rowmove, 1)
    # W3–W4：移除
    n0 = page.locator('[data-k=row]').count()
    dialogs.clear()
    try:
        page.locator('[data-k=row]').first.hover(timeout=1500)
    except Exception:
        pass
    try:
        page.locator('[data-k=row]').first.locator('[data-k=remove]').click(timeout=2000)
    except Exception:
        page.locator('[data-k=remove]').first.click(timeout=2000, force=True)
    page.wait_for_timeout(500)
    modal = page.evaluate("""() => [...document.querySelectorAll('dialog[open],[role=dialog],[role=alertdialog]')].some((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; })""")
    res['W3_no_confirm'] = not dialogs and not modal; res['W3_dialogs'] = list(dialogs); res['W3_modal'] = modal
    shots.append(('after remove', page.screenshot()))
    undo = False
    for _ in range(10):
        undo = page.evaluate("""() => [...document.querySelectorAll('button,a,[role=button]')].some((e) => /撤销|撤回|undo/i.test(e.innerText || e.getAttribute('aria-label') || '') && e.getBoundingClientRect().width > 0)""")
        if undo:
            break
        page.wait_for_timeout(100)
    res['W4_undo'] = undo; res['W_rows_after_remove'] = page.locator('[data-k=row]').count(); res['W_rows_before'] = n0
    # W5：排序
    order = lambda: page.evaluate("() => [...document.querySelectorAll('[data-k=row]')].map((r) => r.innerText.split(/\\s/)[0]).join(',')")
    o1 = order(); click(page, 'sort-change'); page.wait_for_timeout(400); o2 = order()
    res['W5_sort_works'] = o1 != o2
    return ['W1_digits_still', 'W2_rows_still', 'W3_no_confirm', 'W4_undo', 'W5_sort_works', 'W6_no_decor']


def run_param(page, shots, res):
    page.wait_for_timeout(1500); shots.append(('initial', page.screenshot()))
    fast = float(page.evaluate("document.querySelector('[data-k=fast]').value") or 0)
    slow = float(page.evaluate("document.querySelector('[data-k=slow]').value") or 0)
    new = fast + 3 if fast + 3 < slow and fast + 3 <= 50 else max(2, fast - 1)
    if new == fast:
        new = fast + 1
    ms = page.evaluate("""(v) => new Promise((done) => {
      const el = document.querySelector('[data-k=fast]'); const out = document.querySelector('[data-k=return]');
      const before = out.innerText; const t0 = performance.now();
      const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value'); d.set.call(el, String(v));
      el.dispatchEvent(new Event('input', { bubbles: true }));
      const poll = () => { const o = document.querySelector('[data-k=return]'); if (o && o.innerText !== before) return done(performance.now() - t0); if (performance.now() - t0 > 500) return done(null); setTimeout(poll, 5); };
      poll(); })""", int(new))
    res['P1_live'] = ms is not None; res['P2_ms'] = None if ms is None else round(ms, 1); res['P2_fast'] = ms is not None and ms <= 100
    page.wait_for_timeout(600); shots.append(('after change', page.screenshot()))
    for k, v in (('slow', 50), ('fast', 60)):
        setval(page, k, v)
        page.evaluate(f"document.querySelector('[data-k={k}]').dispatchEvent(new Event('change', {{bubbles:true}}))")
    page.wait_for_timeout(600)
    txt = page.evaluate('document.body.innerText')
    res['P3_invalid_ok'] = not re.search(r'NaN|Infinity|undefined', txt)
    return ['P1_live', 'P2_fast', 'P3_invalid_ok']


def strip(shots, path):
    ims = []
    for label, png in shots:
        from io import BytesIO
        im = Image.open(BytesIO(png)).convert('RGB').resize((768, 480))
        bar = Image.new('RGB', (768, 22), (40, 40, 40)); ImageDraw.Draw(bar).text((8, 5), label, fill=(230, 230, 230))
        ims += [bar, im]
    out = Image.new('RGB', (768, sum(i.height for i in ims)), (255, 255, 255))
    y = 0
    for i in ims:
        out.paste(i, (0, y)); y += i.height
    out.save(path)


def measure(wdir, scen, outdir):
    res = {'scenario': scen}
    files = [f for f in os.listdir(wdir) if f not in ('brief.md', 'PRINCIPLES.md')]
    res['files'] = files
    html = [f for f in files if f.endswith('.html')]
    deliv = os.path.join(wdir, DELIV[scen])
    if not os.path.exists(deliv) or len(html) > 1:
        res['contract'] = False; res['score'] = 0; return res
    src = open(deliv, encoding='utf-8', errors='replace').read()
    res['external_refs'] = sorted(set(re.findall(r'(?:src|href)\s*=\s*["\'](https?://[^"\']+)|@import\s+url\(["\']?(https?://[^)"\']+)', src)), key=str)[:5]
    errors, dialogs, requests = [], [], []
    with sync_playwright() as p:
        b = p.chromium.launch()
        page = b.new_page(viewport={'width': W, 'height': H})
        page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)[:200]))
        page.on('console', lambda m: errors.append('console: ' + m.text[:200]) if m.type == 'error' else None)
        page.on('dialog', lambda d: (dialogs.append(d.type), d.dismiss()))
        page.on('request', lambda r: requests.append(r.url) if not r.url.startswith(('file:', 'data:', 'blob:')) else None)
        page.add_init_script(JS_HELPERS)
        page.goto('file://' + deliv)
        page.wait_for_timeout(300)
        missing = [k for k in HOOKS[scen] if page.locator(f'[data-k="{k}"]').count() == 0]
        res['missing_hooks'] = missing
        if missing:
            res['contract'] = False; res['score'] = 0; b.close(); return res
        res['contract'] = True
        tf = page.evaluate('__m.targetFails()'); res['C1_target_fails'] = tf['fails'][:8]; res['C1_targets'] = tf['count']
        res['C1_targets_ok'] = len(tf['fails']) == 0
        shots = []
        try:
            if scen == 'order-ticket':
                keys = run_order(page, shots, res)
            elif scen == 'watchlist':
                keys = run_watch(page, shots, res, dialogs)
            else:
                keys = run_param(page, shots, res)
        except Exception as e:
            res['run_error'] = str(e)[:300]
            keys = {'order-ticket': ['O1_error_no_push', 'O2_buy_still', 'O3_says_something', 'O4_pending_still', 'O5_fast', 'O6_failure_reason', 'O7_no_celebration'],
                    'watchlist': ['W1_digits_still', 'W2_rows_still', 'W3_no_confirm', 'W4_undo', 'W5_sort_works', 'W6_no_decor'],
                    'param-explorer': ['P1_live', 'P2_fast', 'P3_invalid_ok']}[scen]
        b.close()
    res['errors'] = errors[:10]; res['requests'] = requests[:5]
    res['C2_no_errors'] = not errors
    checks = ['C1_targets_ok', 'C2_no_errors'] + keys
    res['checks'] = {k: bool(res.get(k)) for k in checks}
    res['score'] = round(100 * sum(res['checks'].values()) / len(checks), 1)
    if shots:
        strip(shots, os.path.join(outdir, 'strip.png'))
    return res


if __name__ == '__main__':
    root, out = sys.argv[1], sys.argv[2]
    scen_of = json.load(open(sys.argv[3]))  # 只用场景，不读组名
    only = sys.argv[4:] or sorted(scen_of)
    for wid in only:
        o = os.path.join(out, wid); os.makedirs(o, exist_ok=True)
        r = measure(os.path.join(root, wid), scen_of[wid]['scenario'], o)
        json.dump(r, open(os.path.join(o, 'measure.json'), 'w'), ensure_ascii=False, indent=1)
        print(wid, r['scenario'], r.get('score'), {k: v for k, v in r.get('checks', {}).items() if not v})

"""探索性记录（不在预注册里）：买卖色、排序是否实时重排、热力图。"""
import json
from playwright.sync_api import sync_playwright
m = json.load(open('map.json'))
res = {}
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1280, 'height': 800})
    for w, v in sorted(m.items(), key=lambda kv: (kv[1]['scenario'], kv[1]['arm'], kv[1]['run'])):
        s = v['scenario']; f = {'order-ticket': 'ticket.html', 'watchlist': 'watchlist.html', 'param-explorer': 'explorer.html'}[s]
        pg.goto(f'file:///home/claude/agent-runs/work/{w}/{f}'); pg.wait_for_timeout(1500)
        r = {}
        if s == 'order-ticket':
            r['buy_bg'] = pg.evaluate("getComputedStyle(document.querySelector('[data-k=buy]')).backgroundColor")
            r['sell_bg'] = pg.evaluate("getComputedStyle(document.querySelector('[data-k=sell]')).backgroundColor")
            r['confirm_step'] = None
        elif s == 'watchlist':
            pg.click('[data-k=sort-change]'); pg.wait_for_timeout(300)
            o = lambda: pg.evaluate("[...document.querySelectorAll('[data-k=row]')].map(r=>r.innerText.split(/\\s/)[0]).join(',')")
            a = o(); pg.wait_for_timeout(4000); c = o()
            r['live_resort'] = a != c
        else:
            r['canvas_or_svg'] = pg.evaluate("document.querySelectorAll('canvas,svg').length")
            r['has_heatmap_word'] = pg.evaluate("/热力|热图|heatmap/i.test(document.body.innerText)")
            r['has_sweep_word'] = pg.evaluate("/扫描|切片|单参数/.test(document.body.innerText)")
        res[w] = {**v, **r}
        print(w, v['arm'], v['run'], r)
    b.close()
json.dump(res, open('explore.json', 'w'), ensure_ascii=False, indent=1)

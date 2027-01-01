# Chart pack

Nineteen charts the reader can move, in six looks, from one JSON file each. Pick the chart by the
question, pick the look by where it will be read, then say what is weak about the result.

In this skill:

```sh
node "$SKILL_ROOT/tools/chart-pack/chart-pack.cjs" gallery --out charts.html          # all of them, to choose from
node "$SKILL_ROOT/tools/chart-pack/chart-pack.cjs" gallery --spec chart.json --out looks.html   # your data in every look
node "$SKILL_ROOT/tools/chart-pack/chart-pack.cjs" render --spec chart.json --out chart.html
node "$SKILL_ROOT/tools/chart-pack/chart-pack.cjs" kit --out <project>/chart-pack     # for a project without this skill
```

When the owner has not named a look, show `gallery --spec` and let them pick in the page. Record the
answer and its reason with `taste verdict` (`taste-rules.md`), so the next chart starts there.

Without Node, for example in a Gemini or other notebook sandbox, copy `chart.html` from the kit or from
the repository's `docs/chart-pack/`. Edit the JSON at its top and open it; a wrong spec lists its problems
in the page. Python only has to replace that JSON:

```python
import json, re
page = open("chart.html", encoding="utf-8").read()
data = json.dumps(spec, ensure_ascii=False).replace("<", "\\u003c")
page = re.sub(r'(id="spec">).*?(</script>)', lambda m: m[1] + data + m[2], page, count=1, flags=re.S)
open("my-chart.html", "w", encoding="utf-8").write(page)
```

In a project that received the kit (`chart-pack.js`, this file and two fonts, no dependencies):

```js
import { mount } from "./chart-pack.js"; // @font-face first: "Inter", and "EB Garamond" for the paper look
const remove = mount(element, spec); // throws with every problem in the spec; call remove() to take it away
```

## Which chart

| The reader asks | `type` | `data` items |
| --- | --- | --- |
| Which day stands out, over weeks or months | `days` | `x` (ISO date or name), `y`, optional `low` and `high` |
| Which days of a year were active | `calendar` | `x` (ISO date), `y` |
| When in the day or week does it happen | `clock` | `name`, `value`; 3 to 60 slots in order |
| When do we reach the goal | `forecast` | `x` (`2026-04`, no gaps), `y`; plus `goal` |
| Which few carry the total | `rungs` | `name`, `value`; none negative, use `bridge` for losses |
| What is the whole made of | `hundred` (a strip), `dial` (a ring) | `name`, `value`; 2 to 6 parts |
| Which one first, and how has it moved | `picks` | `name`, `value`, `values`, optional `note`; plus `times` |
| Where do two groups differ | `pairs` | `name`, `a`, `b`; plus `series: ["after", "before"]` |
| At which step do we lose people | `funnel` | `name`, `value`; never rising |
| How did this number become that one | `bridge` | `name`, `value`; the first is the start, the rest are changes. The end is added for you: leave it out |
| Who works with whom | `links` | `from`, `to`, `value`; up to 18 members |
| How does each group hold up over time | `matrix` | `name`, `values` (`null` for not yet); plus `times` |
| Which effects are real | `interval` | `name`, `value`, `low`, `high`; optional `reference` |
| Is it usual, or a few cases | `spread` | `name`, `values` (one number per record) |
| What is behind this part of the distribution | `evidence` | `value`, `text` (the record in its own words) |
| Which steps do several routes share | `paths` | `name`, `steps`; the same number of steps in each |
| Which words carry the weight | `tokens` | `text`, `value`; 4 to 240 words in order |
| Who leads, and when did it change | `multiples` | `name`, `values`; plus `times` |

When two fit, take the one that shows the answer without moving anything. Use `hundred` for a page
and `dial` beside text. A single number needs no chart. Candles, order books and live data belong to a
charting engine, see `xy-charting.md`.

## Which look

| `theme` | Made of | For |
| --- | --- | --- |
| `cutout` | oat paper, coloured cut pieces with a hand-printed grid, rough edges | stories, openers, a chart people remember |
| `paper` | ivory paper, serif headline, hatched marks, fine threads | essays, explainers |
| `report` | beige board with an inset panel, solid greens | reports, reviews |
| `journal` | white, thin axes, one blue | papers, methods |
| `night` | near-black card, marks woven from small lit cells, a row of three facts | consoles, dashboards |
| `poster` | one deep blue, ivory threads, very large type | covers, a page with one chart |

A project with its own `DESIGN.md` keeps its tokens: override the `--cp-*` custom properties on
`.chart-pack.<theme>` and leave the shapes alone. Do not put every look on one page; alternate at most a
light and a dark one, and give the page one lead chart.

## The spec

```json
{
  "type": "funnel", "theme": "night", "lang": "zh",
  "title": "注册流程在哪一步丢的人最多？",
  "unit": " 人",
  "source": "后台注册日志，2026-12",
  "data": [{ "name": "看到页面", "value": 12840 }, { "name": "开始注册", "value": 8060 }],
  "handoff": { "weakest": "…", "gaveUp": "…", "unsure": "…" }
}
```

- `title` is the question. The large figure under it is the answer, worked out from the data.
- `source` says where the numbers come from. Invented numbers need `"sample": true`, which the page shows.
- `at` sets where the control starts; without it the chart starts on the answer (the largest loss, the
  busiest day, the widest gap; the average for `rungs`).
- `unit` is put right behind the number, so write the space yourself: `" 人"`, `"%"`.
- Leave a missing record out. Never write 0 for it.

## Before handing it over

A finished-looking chart gets checked less, by its maker and by its reader. So look for what is wrong
with it while it is open, and write three lines into `handoff`. They go to the owner with the page and
are not printed on it.

1. `weakest`: the part most likely to mislead or to be redone.
2. `gaveUp`: what was left out so that one thing could lead.
3. `unsure`: a number, a label or a choice that was not checked.

“Nothing” is not an answer; look again. Then run the audit `render` names, open the page at both
widths and move it with the pointer and the arrow keys.

Without Node there is no audit and nothing prints `handoff`: write the three lines in your answer, and
say that the page was not opened if you could not open it. References to other files of this skill can
be skipped there.

## Where it comes from

Written for this skill. The looks and shapes were studied from Anthropic's published figures,
lieflat-charts and the public previews of illos.dev; no code, asset, logo or name of theirs is in it.
What was taken and left is in the repository's `docs/research/chart-pack-study.md`.

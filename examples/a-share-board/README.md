# A 股看盘

顶上四页：**盘前、盘中、盘后**三张工作台，和**开盘半小时**那 47 张图。

三张工作台用的是 [KatanaUI](https://github.com/XartLab/KatanaUI) 的组件，一屏六七格，每格二到四个页签：

- 盘前：今天看什么、竞价强度和云图、外盘和美股带谁、昨天涨停的今天开得怎样、公告提醒、今天几点有事。
- 盘中：钱往哪走、题材涨停、连板梯队和涨停原因、封得牢吗、谁刚动、炸板跌停、量够不够。顶上的时间条拖到哪，整屏就回到那一分钟。
- 盘后：板块轮动（拖日期看它们怎么转）、谁带谁（拖门槛）、明天轮到谁、情绪周期、梯队、龙虎榜、早上看对了吗。
- 点题材，整屏只看它；点股票，右边换成它的日 K、分时、封单和同题材。每格右上角可以放大，Esc 缩回。按 `/` 搜股票、题材或涨停原因。

“钱往哪走”的连线是按流出流进的比例推算的，不是真实的逐笔去向。“明天盯”记在浏览器本地。宽过 2200 的窗口整屏等比放大。

谁带谁的方块点数：三个点靠得住，两个点只算像，没有就可能是碰巧。

## 开盘半小时

开盘半小时的看盘页，按看盘的人在问什么来分：今天能做吗、哪个题材强、还能接力吗、封得牢吗、钱去哪了、谁在买、现在谁在动、挑哪只；点开任何一只股票，看第 9 个问题：这只股票怎么回事。直接打开 `index.html` 就能用，不用安装。

**行情、股票、席位和消息全部是编的。**

- 每只股票是一个一直存在的方块。换看法时它飞到新位置，点一下它长大成卡片，按 Esc 缩回去，再按一次回到封面。
- 有滑块的图，右边是“拧一下”：拖滑块、点档位，或者直接拖图上的白线，看门槛放在哪结论还成立。点“看大盘”收起来。
- 板块联动、搜一下、公司底细可以直接点一行，也可以选中图以后按上下键。
- 数字键 1 到 8 换问题。选中图以后，左右键在股票之间走，回车打开。底部时间条可以拖，所有看法一起回到那一分钟。
- 右上角可以换三种样子、重放开盘、关掉动效。系统设了“减少动态效果”时，打开后不自动重放。

| 文件 | 内容 |
| --- | --- |
| `data.js` | 编的行情 |
| `motion.js` | 弹簧、画布和分段开关 |
| `market.js` | 每只股票要用的数 |
| `formula.js` | 选股公式和回测，只算数，有测试 |
| `history.js` | 编的 260 天日线 |
| `views.js`、`views-more.js`、`views-gap.js` | 各种看法和股票卡片 |
| `views-pages.js` | 公式选股、策略回测、早报、交割单、期指持仓、历史牛股，以及左边一栏的按钮 |
| `views-link.js` | 板块联动、事件、席位题材、期货热度、搜一下、公司底细，和它们的滑块 |
| `knobs.js` | 滑块：拖一下，整张图和右边的数字、曲线一起变 |
| `home.js` | 打开时的封面 |
| `app.js` | 画面循环和操作 |
| `desk/` | 三张工作台的源码：`data.ts` 是数，`pre` `live` `post` `rotate` 是各页，`parts.tsx` 是公用的格子、表和右栏 |
| `desk.js`、`desk.css` | 由 `desk/` 打包出来的，不要手改 |

一个看法是一个对象：`say` 给出标题里的答案，`lay` 给出每只股票的位置，`draw` 画其余的图。看过去的看法再加 `own`，给出方块该用的数值，不然方块会显示今天的涨跌。要接住点击就加 `tap`、`hot` 和 `key`，要滑块就在 `KNOBS` 里加一项。加看法时往 `V` 里放一个，再把名字写进 `views-more.js` 的 `NAV`。

## 改工作台

`desk/` 要放进 KatanaUI 的检出里打包（KatanaUI 没有发到 npm，这次用的是[这个提交](https://github.com/XartLab/KatanaUI/tree/0a7c496320d7f3825c9ec6474a6b4d33807aa7ec)，记在 `sources.lock.json`，`reviewedRevision: 0a7c496320d7f3825c9ec6474a6b4d33807aa7ec`）：

```bash
git clone https://github.com/XartLab/KatanaUI && cd KatanaUI && git checkout 0a7c496320d7f3825c9ec6474a6b4d33807aa7ec && pnpm install
cp -r <design-pipeline>/examples/a-share-board/desk packages/react/ashare-desk
cd packages/react && node_modules/.bin/vp build -c ashare-desk/vite.config.mts
cp ashare-desk/out/desk.{js,css} <design-pipeline>/examples/a-share-board/
```

打包结果里的开源代码（KatanaUI、React、Radix、Motion、TanStack、Lucide 等）和它们的许可全文在 `desk.LICENSES.txt`。

## 公式怎么写

通达信那种写法，一行一个条件，全都符合才算。中间变量用 `:=`，例如 `DIF:=EMA(C,12)-EMA(C,26);CROSS(DIF,EMA(DIF,9))`。

- 价格：`O` `H` `L` `C` `V`
- 函数：`MA` `EMA` `SMA` `SUM` `STD` `HHV` `LLV` `REF` `COUNT` `EVERY` `EXIST` `CROSS` `IF` `MAX` `MIN` `ABS`
- 连接：`AND` `OR` `NOT`
- 历史不够长、算不出来的日子一律不算符合，前面加 `NOT` 也一样。

每个问题要什么数据，见 [A 股看盘：每个问题用什么数据回答](../../docs/research/a-share-data-questions.md)。

## 改完先量排版

`interaction.json` 会点开三张工作台的每个页签、滚动每个列表，查文字被切、半列、大片空白和点不开的页签。CI 用同一份配置跑：`node --test tests/a-share-board-layout.test.cjs`。

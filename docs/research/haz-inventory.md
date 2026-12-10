# Haz（@diegohaz）2026 年帖子全量清单

日期：2026-12-10。整理：Claude，在主人的 Chrome 里逐条看过。来源：x.com/diegohaz、他的「文章」页、codepen.io/diegohaz。
编号 H-xx 与 `problem-matrix.md` 第五节一致；类别（算 / 量 / 人判）的定义也同那份矩阵。

## 范围与方法

- 时间：2026-01-01 至 2026-12-10。用 X 搜索按月列出：`from:diegohaz -filter:replies`（原创，含引用）与 `from:diegohaz to:diegohaz`（他在自己帖子串下的补充，CodePen 链接都在这里）。不含转发和他回复别人的帖子。
- 计数：原创 216 条，串内补充 108 条，共 324 条。其中 UI / 设计 58 条，开发流程观点 12 条，其余是 AI 模型对比、订阅额度、开源维护、个人生活。
- 长文 1 篇：《Why Every Developer Should Become a Designer in the Age of AI》（2026-01-24）。CodePen 公开作品 6 个，源码全部读过。
- 看的深度（每条在表里标注）：
  - 逐帧：视频 5 条，读到每一步的数字和公式；
  - 取帧：视频 22 条，每条 2 到 6 帧；
  - 源码：3 条，读 CodePen 源码代替视频；
  - 只看正文和缩略图：5 条；
  - 图片：17 张全部看过。
- 搜索可能漏帖：X 搜索结果不保证完整。2026-11-12 以后的部分与主页时间线逐条对过，没有缺失；更早的只有搜索这一个来源。

## 一、设计帖

| id | 日期 | 帖子 | 看的深度 | 规则 | 类别 |
|---|---|---|---|---|---|
| H-01 | 11-28 | [药丸按钮](https://x.com/diegohaz/status/2126399656791822658) | 逐帧 | 圆角端平均吃掉 r²(1−π/4)/半高；半高 py+0.5lh；1lh 图标外侧 margin py−px；间距 max(py, px−(lh−cap)/2) | 算（`cornerLoss`、`pillInsets`） |
| H-02 | 12-03, 11-18 | [悬停菜单](https://x.com/diegohaz/status/2128298193737965651)、[维基百科悬停卡片](https://x.com/diegohaz/status/2122755663663071612) | 全文、取帧 | 三条指针路径对四种做法，只有安全多边形全过；停留 50 ms 后响应。维基百科那条叫"安全五边形"，就是指针加卡片四角 | 算（`hoverIntent` safe-zone） |
| H-03 | 11-30, 11-02, 02-02 | [嵌套圆角三步](https://x.com/diegohaz/status/2127073853612462480)（有旁白）、[同心圆角何时不用](https://x.com/diegohaz/status/2117004745047228730)、[同心圆角图](https://x.com/diegohaz/status/2018131527016837289) | 逐帧 | ① 同心：内 = 外 − 内边距；② 边框也算距离：内 = 外 − 边框 − 内边距；③ 例外：距离 d 变大时，内圆角不低于外圆角的一半，d 到外圆角的两倍时改用按钮自己的圆角（图上从约 1.25R 开始线性升到自身圆角）。11-02 的版本写的是"距离约 16px 起控件用自己的圆角" | 算 |
| H-04 | 12-08 | [导航链接间的空隙](https://x.com/diegohaz/status/2129995311670051095) | 取帧 | gap 属于列表不属于链接，悬停闪断、点击无效。视频里量的是"死区 16 / 216 px"，修好后"0 / 272 px"。修法：除第一个外每个链接加 `::before`，块向 `inset-block-end:100%; block-size: var(--gap)`，行向 `inset-inline-end:100%; inline-size: var(--gap)` | 量 |
| H-05 | 11-27 | [关闭按钮别藏在悬停后面](https://x.com/diegohaz/status/2125994238680940591) | 取帧 | 破坏性操作常显；标签用 min-width 留位；只开菜单的按钮可以悬停才出现 | 量 |
| H-06 | 11-25 | [别用 align-items:center 居中图标](https://x.com/diegohaz/status/2125355755851153836) | 逐帧 | `align-items:start`；图标 margin-block (1lh−s)/2，与第一行对齐；margin-inline (1cap−s)/2，把图标当成 cap 宽；px = py+(1lh−1cap)/2，gap = px。不同尺寸的图标（勾、头像、圆点）中心落在同一条竖线上 | 算 |
| H-07 | 11-22 | [侧边栏切换别乱跳](https://x.com/diegohaz/status/2124186265461707055) | 取帧 | 折叠前后切换按钮不动（视频标出会跳 102px）；标签外弯曲线半径 14；过渡 240ms | 量 |
| H-08 | 01-17, 11-23, 01-13, 01-18 | [CSS 🤝 Math 图](https://x.com/diegohaz/status/2012202785551327265)、CodePen「CSS 🤝🏽 Math」、[修一个按钮](https://x.com/diegohaz/status/2124543392705364262)、[更好的按钮](https://x.com/diegohaz/status/2011100717445234702)、[按钮合集](https://x.com/diegohaz/status/2012566365983617198) | 逐帧、源码、图 | 只设 py；px = py + (1lh − 1cap)/2，让四周看得见的空白相等（16px 字、py 8 时顶部实际 14 ≠ 两侧 16；改后 28 = 28）；1lh 图标 margin-inline py−px，图标距上、下、端点都是 py。按钮要同时支持纯文字、文字加图标、纯图标三种（11-23 串内补充），纯图标时是正方形 | 算 |
| H-09 | 01-14, 09-03 | [更好的徽章](https://x.com/diegohaz/status/2011463377672135032)、[彩色徽章自适应背景](https://x.com/diegohaz/status/2095229118556123197) | 图 | 依次做：底色混入背景、文字着色、加图标、用负的 margin-inline-start 把图标拉回。用 color-mix 和相对色语法，让徽章在任意底色（偏移、反色、品牌、成功）上都可读 | 量 |
| H-10 | 11-04 | [复选框对比度](https://x.com/diegohaz/status/2117930076243185814) | 全文、取帧 | WCAG 要求的 3:1 针对边界而不是填充，所以把对比度放在边缘上：边缘 3.88:1，填充 3.29:1；每种底色都用同一个品牌填充 | 量 |
| H-11 | 01-16, 02-05 | [复选框卡片图](https://x.com/diegohaz/status/2011840049260970373)、[复选框卡片视频](https://x.com/diegohaz/status/2019386787244962256) | 图、只看缩略图 | 状态：未选、选中（描边加浅底色）、禁用、带尾部图标、勾在末端；带描述的大卡片 | 量（各状态尺寸不变）+ 人判 |
| H-12 | 12-10, 02-06 | [勾选缺角卡片](https://x.com/diegohaz/status/2130820943236730979)、[现代 CSS 图](https://x.com/diegohaz/status/2019751466169229542) | 取帧、图 | r = check/2 + gap，c = r·√2，`border-shape: polygon(round r, 0 c, c 2c, 2c c, c 0, …)`，切口随字号缩放。02-06 的三种写法：border-radius、`corner-shape: scoop`（半径 r+gap）、带 shoulder 的 `border-shape: shape()`（shoulder = 0.2r） | 算 |
| H-13 | 12-07, 02-03, 11-16 | [文件夹标签](https://x.com/diegohaz/status/2129685221671113043)、CodePen「Folder tabs in plain CSS」、[圆角过渡](https://x.com/diegohaz/status/2018569968514937305)、[标签详解](https://x.com/diegohaz/status/2122014119511703753) | 源码、取帧 | 选中标签两侧各一个半径大小的盒子，里面一个 radial-gradient 画外弯曲线；选中标签下探 1px 盖住面板边；第一个标签被选中时面板那个角变直角、去掉那侧曲线（`:has()`）并做过渡；每个色标软化 0.2px 抗锯齿 | 算（`reverseCurvature` 已有）+ 量 |
| H-14 | 11-17 | [可滚动标签](https://x.com/diegohaz/status/2122396486835020227) | 全文、取帧 | 触屏：有更多内容时边缘淡出（mask 加 scroll-driven 动画）。桌面：箭头按需出现；滚到头时指针还悬停在箭头上，就保持禁用、低不透明度，指针移开再去掉，免得误点下层。键盘焦点用 scroll-padding 跳过箭头和淡出区 | 量 |
| H-15 | 11-19 | [激活导航项](https://x.com/diegohaz/status/2123177631499628775) | 全文、取帧 | 低对比背景认不出、字重变化几乎没人注意、背景加对比对低视力仍不够；要加高对比指示条，不放右侧（和滚动条抢位）、不贴左侧（混进屏幕边框），两侧留空 | 量 |
| H-16 | 10-22 | [视图过渡导航](https://x.com/diegohaz/status/2113018164116144303) | 取帧 | 字重变化不引起布局位移，视频逐个标出各标签宽度不变 | 量（`reserve`、`audit.state-room` 已有） |
| H-17 | 11-24, 10-21, 10-28 | [9 类导航](https://x.com/diegohaz/status/2124999623639212305)、[进度导航](https://x.com/diegohaz/status/2112771973839470719)、[目录样式](https://x.com/diegohaz/status/2115240178256425084) | 取帧、图 | 导轨式、编号式、目录随滚动指示、平滑导轨曲线、进度条与步骤状态（完成 / 当前 / 锁定 / 计数） | 人判 |
| H-18 | 10-31 | [subgrid 修表单](https://x.com/diegohaz/status/2116348857781260557) | 取帧 | 接近原则：标签离自己的字段要比离下一个字段近（视频里 12px 对 28px）；用 subgrid 让标签列按 max-content 对齐、右对齐贴近字段；帮助文字和错误信息与字段对齐 | 量 |
| H-19 | 10-26 | [文本框配方](https://x.com/diegohaz/status/2114406485077721446) | 取帧 | 前后插槽（含交互式选择按钮）；在 16 种底色上（含 RTL、错误、密码）都保持自身颜色可读 | 量 |
| H-20 | 02-15 | [让用户选任意颜色](https://x.com/diegohaz/status/2022736752184598858) 及两条串内图片 | 取帧、图 | 代码块随任意底色重算语法色和高亮行，带高对比模式；用相对色语法 | 量 |
| H-21 | 02-12 | [纯黑底白字不可及](https://x.com/diegohaz/status/2021730840305430945) | 正文 | 纯白字配纯黑底对很多人不可及；最好提供选项，至少不要满对比 | 量 |
| H-22 | 11-03 | [面包屑](https://x.com/diegohaz/status/2117598184541421998) | 取帧 | 多种分隔符、图标、选择按钮、截断；悬停盒子用负外边距撑出去，让文字和下方标题左对齐；悬停有盒子的项时隐藏相邻分隔符 | 量 |
| H-23 | 11-01 | [外链图标](https://x.com/diegohaz/status/2116622805710074220) | 取帧 | 图标不能单独掉到一行：`::after` 的内容用 word joiner `\2060`，再加 mask 图标和 `padding-inline-start: 1em`，让盒子里有一个字符 | 量（与 `audit.last-line` 同类） |
| H-24 | 12-04 | [kbd 键帽](https://x.com/diegohaz/status/2128838954762019083)、CodePen「A keyboard key in pure CSS」 | 源码 | 一个 `--face` 派生全部颜色：light = clamp(0, (l−0.65)·100, 1)；lip = l − 0.08 − 0.09·light；dish = l + 0.08 − 0.03·light；文字用 `contrast-color()`；底边 max(1px, 0.2em)；圆角 0.27em 0.27em 0.4em 0.4em；任意字号成立 | 算 + 人判 |
| H-25 | 11-15 | [修一个 Claude 生成的界面](https://x.com/diegohaz/status/2121696559955919147)（73 万浏览） | 逐帧 | 图标到卡片上边、左边相等（11.2 / 11.2）；图标与文字间距太小（6）；展开箭头上 12、右 16 不等；悬停底色；展开从 0ms 改为 300ms 缓出；按钮的可访问名称和描述；暗色、对比度滑杆和主题色 | 量 + 人判 |
| H-26 | CodePen, 02-01 | 「Animated segmented control」、[投影](https://x.com/diegohaz/status/2017768979230769496) | 源码、图 | anchor positioning 做悬停和选中两块指示，inset 过渡 250ms cubic-bezier(0.4, 0, 0.2, 1)；选中项加一点投影 | 人判 |
| H-27 | CodePen | 「Plus-minus CSS-only transition」 | 源码 | 旋转 180° 和 background-size 同时过渡，后者时长是前者的 1/5 | 人判 |
| H-28 | 01-28 | [corner-shape](https://x.com/diegohaz/status/2016364636875186658) | 取帧 | `corner-shape: bevel round` 做斜切分隔的分段导航 | 人判 |
| H-29 | 01-30 | [CSS anchors 动画](https://x.com/diegohaz/status/2017158381879128280) | 只看缩略图 | 不用动画库，用锚点定位做过渡 | 人判 |
| H-30 | 12-09 | [背景图案](https://x.com/diegohaz/status/2130463029305151597) | 取帧 | 点阵、网格，危险区用斜纹 | 人判 |
| H-31 | 11-12, 11-13 | [简单列表](https://x.com/diegohaz/status/2120859335597216202)、[设计细节](https://x.com/diegohaz/status/2121266830912479614) | 只看缩略图、取帧 | 导轨线、嵌套分支的彩色曲线、多种标记（点、短线、勾、转圈、编号）；标记到文字 12px，依据接近原则 | 人判 + 量 |
| H-32 | 10-27 | [Tooltip](https://x.com/diegohaz/status/2114820702729535657) | 取帧 | 头像组"+3"的提示；复制后原地显示"Copied"，字段下方再加一行说明 | 人判（`chooseFeedback` 已有） |
| H-33 | 01-19 | [删除按钮](https://x.com/diegohaz/status/2012943028034437440) | 图 | 红底还是红字（投票） | 人判 |
| H-34 | 01-21, 11-12 | [按钮 API](https://x.com/diegohaz/status/2013676337995604192)、[串内补充](https://x.com/diegohaz/status/2120882015675244871) | 图、正文 | ButtonIcon / ButtonLabel / ButtonDescription 组合；样式变体用 `$` 前缀属性避免冲突，底层是 Ariakit 的 `render` | 人判 |
| H-35 | 08-15 | [悬停卡片可访问性](https://x.com/diegohaz/status/2088340796474843628) | 正文 | 焦点不会自动进悬停卡片，内容应能通过页面导航访问；卡片打开后可放开链接的原生长按 | 人判 |
| H-36 | 05-15, 11-02 | [cursor](https://x.com/diegohaz/status/2055267895962124625)、[串内补充](https://x.com/diegohaz/status/2117249235389223251) | 正文 | 网站上长得像按钮的元素多数应是链接或提交按钮，用 `cursor: pointer`；下拉按钮用默认光标 | 量 |
| H-37 | 09-08 | [按下内缩 1px](https://x.com/diegohaz/status/2097278674626031885) | 正文 | 想要 `scale: calc(100% − 1px)`，让任何尺寸的按钮按下时都内缩 1px（每个轴 scale = 1 − 1/尺寸） | 算 |
| H-38 | 12-10 | [键帽动画与按键音](https://x.com/diegohaz/status/2130771931834233030) | 只看缩略图 | 给视频用的键帽动画和按键音；串内补充说用波形暗示有声音，观众会自己开声音 | 人判（影片侧） |

## 二、开发流程观点（不进矩阵，供 Nightshift / 工具链参考）

| 日期 | 帖子 | 要点 |
|---|---|---|
| 11-26 | [代码质量](https://x.com/diegohaz/status/2125672856642338954) | 代码库就是 agent 的输入；容易出 bug 的写法会被照抄放大；快而好的测试、lint、性能检查让 agent 自己验证。串内补充：没重写过的老代码，大多是几个月前的弱模型写的 |
| 11-14 | [规划与实现分模型](https://x.com/diegohaz/status/2121413131297542500) | 强模型规划、便宜模型实现不够，很多问题只在实现时出现，要强模型才看得出 |
| 11-09 | [Ariakit 适合 agent](https://x.com/diegohaz/status/2119785780100890809) | 底层原语能在库外修 bug、加功能（每个 bug 报告都附 workaround）；代价是 API 面大、容易误用，靠文档防；3 年 43 个版本没有破坏性变更 |
| 11-23 | [只给上下文不给代码](https://x.com/diegohaz/status/2124583126446063637) | 帖子不贴代码，给的是上下文让人交给 agent 去做；年底推 Ariakit Plus 配方，可复制粘贴，也可经 MCP 给 agent |
| 10-06 | [视觉回归太贵](https://x.com/diegohaz/status/2107182286500188532) | 应在本地或 CI 里比对，只上传变化的截图（与 pixelgate 同方向） |
| 10-04 | [瓶颈是 CI](https://x.com/diegohaz/status/2106563026514219279) | 人不再是瓶颈，CI 才是 |
| 08-08 | [happy-dom 加 Playwright](https://x.com/diegohaz/status/2085767254801559856) | 同一组件测试两份：happy-dom 快 6 倍用于开发回路，Playwright 是权威，每个任务结束跑一次 |
| 01-10 | [先写测试](https://x.com/diegohaz/status/2009894736732271022) | 人写测试、AI 实现；发现不一致先讨论再改 |
| 04-30 | [基准测试驱动优化](https://x.com/diegohaz/status/2049869296210235568) | 全覆盖测试加 vitest bench，让 agent 在测试保持通过的前提下用子 agent 探索优化 |
| 02-21 | [@apply 是反模式](https://x.com/diegohaz/status/2025230145033044107) | 复杂 utility 用 @apply 会让 CSS 膨胀到几百 kB，拖慢运行时渲染 |
| 11-05 | [用 AI 提 issue](https://x.com/diegohaz/status/2118335245447496001) | 让 agent 按 bug 模板填写，并用浏览器做最小复现 |
| 09-18, 08-05, 01-24 | [AI 不擅长设计](https://x.com/diegohaz/status/2100735880537497634)、[设计是人的优势](https://x.com/diegohaz/status/2085028724018184584)、长文 | 设计是以人为中心塑造项目；AI 擅长架构、不擅长设计，GPT 更差 |

## 三、没有展开的帖子

约 250 条：AI 模型和订阅的比较与吐槽（最多）、开源维护与供应链安全、Tailwind 和 CSS 框架讨论、Firefox / Safari 引擎、个人生活。逐条看过正文，没有设计规则。

## 对已有内容的修正

- H-03 已落地（change `nested-radius-steps`）：`nestedRadius` 取代 `innerRadius`，`audit.nested-radius` 在间距超过外圆角一半时读声明的 `own`。
- H-06 和 H-08 已落地（change `even-box-insets`）：`boxInsets` 由 py 推出 px、gap 和图标的两个 margin；1lh 图标时与 `pillInsets` 的 iconEdge、gap 一致，测试里互相核对。
- H-02 有维基百科那条视频作为第二个独立例子，支持已经做好的安全多边形。

## 下一步（#469）

- 算：已全部落地。H-12 `checkNotch`、H-24 `keycap`、H-37 `pressScale`（change `haz-computed-rules`）。键帽源码的回退文字色在 l 0.57–0.65 之间对比度不足 4.5:1，写进了 math-first-rules。
- 量：已全部落地（change `haz-measured-audits`）。新检查 `audit.dead-zone`（H-04）、`audit.boundary-contrast`（H-10、H-15）、`audit.focus-obscured`（H-14）、`audit.label-proximity`（H-18）、`audit.cursor`（H-36）、`audit.even-inset`（H-06、H-08 的渲染后测量）；`thresholds.contrastMax`（H-21）和对齐组的 `measure: "text"`（H-22）加在现有检查上。落地时发现两处：Haz 的死区修法（用 `::before` 把间隙交给下一项）会让 `audit.control-gap` 按热区判为相贴，已在 Precedence 里按可见间距判；Chrome 的聚焦滚动对已在视野内的条目不理会 scroll-padding，条目仍会停在箭头下面，要在 focusin 时 `scrollIntoView({ inline: "nearest" })`。

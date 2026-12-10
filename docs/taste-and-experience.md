# 品味是可以讲出道理的

XartLab 产品的品味与体验 · 一次实验 · 第一版 · 2026-12-10

试验场是 KatanaUI；验证有效的部分收回本仓库，给以后所有产品用（KATANAview、Nightshift、白铃等）。
各产品自己的规范（如 KatanaUI 文档站「设计决策」）管「什么时候用什么」；本文管那些选法背后的「为什么」。
两者冲突时，先照本文的理由判断，再回去改那条规范。

## 这份东西为什么这样写

Anthropic 给 Claude 写宪章时，首要读者是 Claude 本人：讲它的处境，讲每条价值背后的理由，让它在没见过的情况下也能做对。
他们的看法是，规则在没预料到的场合容易用错，按原则判断才能泛化；同时也承认清晰的规则有好处：可预测、透明、违反了容易查。

我们的处境很像。造我们产品的主要是模型：Claude、Haiku worker、Codex。人只有一个，注意力有限。
所以本文的首要读者是这些模型，其次才是人。写法照这个来：

- 每一条都讲为什么，不只讲做什么；
- 能算的变成硬线，交给检查（测试、lint、令牌限制），不靠记忆；
- 算不了的讲清楚怎么判断，交给人和 Opus 看；
- 原则互相冲突时，有先后。

## 这是一次实验

本文不是定论，是一次探索。KatanaUI 是试验场：原则先在它身上试，用检查和对照实验去量。
被证实的留下，并收回本仓库；被证伪的就删掉，不留着装样子。

- **H1**：把本文放进模型的上下文，产出会更好。量法：同一任务带和不带各跑几次，能算的与视觉分开比（#462）。
  第一轮（2026-12-10，Haiku，3 个场景 × 2 组 × 4 次）判为**待定**：盲评带本文的组 8 胜 4 负，没到显著；能算的检查两组都接近满分。这一轮还暴露了本文两处写法问题，已改。见 [research/taste-ablation-2026-12-10](research/taste-ablation-2026-12-10/README.md)。
- **H2**：控制感和可逆性会把焦虑的起点往后推，让同样的未知变成好奇。量法：看用户在可撤销的地方是不是真的多试了；指标还没定。
- **H3**：能算的规则做成检查，就能挡住体验的回归。量法：故意改坏要变红，平时快速门禁仍在 60 秒内（XartLab/KatanaUI#378）。

下面每一条原则，都请当成实验中的规则来读。

## 一句话

产品的工作是处理不确定性：**用户控制不了的，系统吸收；用户能探索的，切小、可撤销地交给他。**
前一半降低预期性焦虑，后一半让人生出好奇心。

## 四个透镜，一条链

物理让界面**可预测**，心理决定**注意力**花在哪，人机交互把这两者变成**能算**的定律，好奇心是最上面一层：
前三层把用户控制不了的不确定性吸收掉之后，剩下的不确定性才会变成探索的兴趣，而不是焦虑。

### 物理：让界面可预测

身体在真实世界里已经学会了质量、惯性、连续和因果。界面遵守这些规律，用户就不用重新学；违反了，用户就得拿注意力去补。

- **拟行为，不拟外观。** 拟物要模仿的是可供性、反馈和物理时间（弹簧、阻尼、按下下沉），不是木纹和皮革。
- **弹簧代替「时长 + 曲线」。** 弹簧动画可以中途打断，并接住手势的速度；固定时长的动画在被打断时会跳（Apple WWDC 2018「Designing Fluid Interfaces」）。
- **物体恒存。** 东西从哪来回哪去，不凭空出现、不凭空消失；同一个东西换位置时，眼睛能跟住它。
- **直接操纵。** 内容跟手 1:1，到边界有阻力而不是硬停（Shneiderman 1983）。
- **动有因。** 每一次动都要能回答「谁让它动的」：用户的手、数据到了、系统状态变了。没有原因的动是噪音。

### 心理：注意力是最贵的资源

- **工作记忆约 4 块**（Cowan 2001）。同屏需要对照着记的信息，超过这个数就要换表达。
- **前注意加工**（Treisman 1980）：颜色、运动、大小的差异不用找就会跳出来。这条通道只给真正值得打断的东西用。
- **变化盲视**（Rensink 等 1997）：视野边缘的变化，人大概率看不见。关键变化不能只在边缘静默更新。
- **中心与边缘**（Weiser & Brown，平静技术）：好的系统让信息在注意力中心和边缘之间流动，需要时进中心，不需要时退回边缘、但仍然在。
- **未完成的事占着心智。** 有研究发现，为未完成的目标定好计划，能减少它对其他任务的干扰（Masicampo & Baumeister 2011）。这就是我们做 Nightshift、白铃和「外置前额叶」的心理学依据：开着的线程由系统接住，人才放得下。
- **响应时间三档**（Miller 1968；Card 等 1991；Nielsen 1993）：0.1 秒内感觉是瞬时的；1 秒内思路不断；超过 10 秒，注意力就走了。

### 人机交互：把前两者变成能算的

- **两道鸿沟**（Norman）：执行鸿沟是「我该怎么做」，评估鸿沟是「刚才发生了什么」。每个操作都要把这两道缩短。
- **Fitts 定律**：指向目标的时间 MT = a + b·log₂(D/W + 1)（MacKenzie 1992 的 Shannon 形式），目标越小、越远，越难点中。
- **Hick–Hyman 定律**：决策时间随选项数按对数增长。
- **KLM / GOMS**（Card、Moran & Newell 1983）：按键级别预测熟练用户完成任务的时间。下单、切换品种、打开工作区这类核心流程可以直接算出来，并且不许回归变慢。
- **信息觅食**（Pirolli & Card 1999）：用户像觅食一样沿着「信息气味」找东西。入口标签要让人闻得出里面有什么。
- **混合主动**（Horvitz 1999）：用期望效用决定该不该打断用户、该不该替他做。这是注意力路由（KATANAview ADR 0057）可以直接拿来建模的框架。

### 好奇心：工具是用来扩展思考的

- **增强，不是替代。** Engelbart（1962）的「增强人类智力」与 Licklider（1960）的「人机共生」：工具的价值在于让人想得更远。
- **抽象阶梯**（Bret Victor 2011）：在参数空间里上下移动：看一次具体运行 → 扫一个参数 → 扫整个空间。策略研究、回测参数探索的交互就该这样做。
- **即时连接**（Bret Victor 2012，Inventing on Principle）：改了东西马上看到结果，想法和作品之间没有等待。
- **心流**（Csikszentmihalyi）：挑战和能力相当、反馈即时的时候，人最投入。

## 焦虑与好奇是同一种不确定性

Loewenstein（1994）的信息缺口理论认为，好奇心来自「我知道的」和「我想知道的」之间的缺口。
Berlyne 的研究显示，新奇、复杂程度与兴趣之间是倒 U 形：太少会无聊，太多会难受。

我们的工作假设（不是文献结论，需要验证）：**同一个缺口，用户觉得自己补得上（有控制感、试错便宜），就是好奇；补不上，就是焦虑。**
控制感和可逆性会把倒 U 的右半边往右推，让人能承受更大的未知。

落到设计上：

- **系统吸收。** 后台在跑什么、哪些线程还开着、什么时候该看什么：系统接住，并如实显示，不让用户惦记。
- **交给用户的部分，切小、可撤销。** 渐进式披露；先预览后提交；what-if；纸面交易与沙盒；撤销。可逆的操作（移除、关闭、清空、改设置）不弹确认：立刻生效，同时就地出现「撤销」，至少留 5 秒。只在列表空了时给「恢复默认」不算撤销。不可逆的（下单、撤单、实盘开关）才拦。我们对 agent 的要求也一样。
- **缺口要小、能补上。** 一次只开一个问题，并给出下一步的气味。

怎么知道做对了：用户在可逆的地方愿意多试，在不可逆的地方停得下来。（具体指标待定，见「还不知道的」。）

## 交易产品多一层：人的偏差

- **损失厌恶**（Kahneman & Tversky 1979）：亏损带来的痛，比同样金额的盈利带来的快乐更强。
- **处置效应**（Shefrin & Statman 1985）：赚了早卖，亏了死扛。
- **过度交易**（Barber & Odean 2000）：交易越频繁的个人投资者，扣除成本后的收益越差。

我们的立场：核心决策由交易系统和 AI 来做，人的心理是需要被补偿的短板，不是可以利用的弱点。设计要帮用户去掉偏差，而不是放大偏差：

- 盯盘时，盈亏不是屏幕上最大的数；计划与执行的偏离应该比当下盈亏更显眼。
- 价格、盈亏、下单确认不加按下的「重量感」和庆祝效果（KatanaUI 已经这样做）。
- 不做让人多交易的东西：连胜动画、排行榜、彩带。

## 冲突时的先后

和 Claude 宪章的写法一样：整体权衡，排在前面的通常压过后面的，但不是机械的一票否决。

1. **不伤人**：钱、订单、数值、状态都正确、真实。
2. **可预测**：不跳、不骗、动有因。
3. **注意力**：只把该看的放到中心。
4. **效率**：少步、目标近、反馈快。
5. **愉悦与好奇**：手感好，探索有乐趣。

例子：价格闪烁是为了注意力，但它不能让数字的宽度跳动，因为可预测排在前面；一个漂亮的过渡是为了愉悦，但它不能让下单慢 300 毫秒。

这个顺序是这次新定的，用户可以否决。

## 什么交给数学，什么交给品味

能算的，变成硬线，交给检查。这些检查也是实验的仪器，H3 就靠它们来量。状态一栏指试验场 KatanaUI：

| 规则 | 数值或做法 | 状态 |
| --- | --- | --- |
| 状态切换不跳 | 忙碌前后宽高差 0；报错出现时兄弟元素单帧位移 ≤ 2px；提交按钮不挪 | KatanaUI 已有（state-geometry 测试） |
| 动效只用令牌 | 时长与曲线只取 motion 令牌 | KatanaUI 已有（motion 棘轮） |
| 可点目标的最小尺寸 | 至少 24×24 CSS px，或四周留够间距（WCAG 2.2 SC 2.5.8） | 待做 |
| 交互延迟预算 | 100ms 内有反馈；1s 内出结果或进度；可能超过 10s 的转后台 | 待做 |
| 语义色分得开 | 涨跌色、状态色两两色差超过阈值，并在色觉异常模拟下仍然分得开；靠明度差和 ▲▼、正负号来分，不为此改掉市场惯用的红绿色相 | 待做，阈值待定 |
| 同层选项数 | 菜单、工具栏同一层超过上限就分组（Hick） | 待定 |
| 同屏对照组数 | ≤ 4 组（Cowan） | 待定，先进审查清单 |
| 核心流程步数 | 用 KLM 估时，回归不许变慢 | 待做 |

算不了的，交给判断：节奏、克制、密度的分寸、像不像精密仪器。由人和 Opus 看，不用 Haiku。
验收分两份报：几何与时序一份，视觉手感一份。门禁的结果不代表视觉验收。

## 写给造它的模型

当现有规则没覆盖你遇到的情况，用这几个问题判断：

- 这里有哪些不确定性是用户控制不了的？系统接住了吗？显示得诚实吗？
- 这个操作能撤销吗？能撤销就别问；不能撤销，就停下来让人确认。
- 这个东西该在中心还是边缘？它值得打断用户吗？
- 每一次动都有原因吗？原因是什么？
- 用户看到它，会想多试一下，还是想关掉？
- 它是在帮用户克服偏差，还是在利用偏差？

如果一条规则在某个场合明显违背了它背后的理由，按理由做，并在 PR 里写明为什么。

## 还不知道的

- 好奇心怎么测量：撤销率、预览后提交的比例、探索深度，哪个能代表它？
- 注意力路由的打断成本怎么定参数。
- 本文作为 agent 的上下文到底有没有用：要做消融（同样的任务，有本文和没本文各跑一遍，比较产出），不能只靠感觉。
- Hick 上限、色差阈值要用实验定，不照抄别人的常数。

## 来源

- Anthropic, [Claude's new constitution](https://www.anthropic.com/news/claude-new-constitution) (2026)
- Apple, Designing Fluid Interfaces, WWDC 2018
- Barber, B. & Odean, T. (2000). Trading Is Hazardous to Your Wealth. *Journal of Finance*
- Berlyne, D. E. (1960). *Conflict, Arousal, and Curiosity*
- Card, S., Moran, T. & Newell, A. (1983). *The Psychology of Human-Computer Interaction*
- Card, S., Robertson, G. & Mackinlay, J. (1991). The Information Visualizer. *CHI '91*
- Cowan, N. (2001). The magical number 4 in short-term memory. *Behavioral and Brain Sciences*
- Csikszentmihalyi, M. (1990). *Flow*
- Engelbart, D. (1962). *Augmenting Human Intellect: A Conceptual Framework*
- Fitts, P. (1954). The information capacity of the human motor system
- Hick, W. E. (1952); Hyman, R. (1953)
- Horvitz, E. (1999). Principles of Mixed-Initiative User Interfaces. *CHI '99*
- Kahneman, D. & Tversky, A. (1979). Prospect Theory. *Econometrica*
- Licklider, J. C. R. (1960). Man-Computer Symbiosis
- Loewenstein, G. (1994). The Psychology of Curiosity. *Psychological Bulletin*
- Masicampo, E. J. & Baumeister, R. F. (2011). Consider It Done! *Journal of Personality and Social Psychology*
- Miller, R. B. (1968). Response time in man-computer conversational transactions
- Nielsen, J. (1993). *Usability Engineering*
- Norman, D. (2013). *The Design of Everyday Things*, revised edition
- Pirolli, P. & Card, S. (1999). Information Foraging. *Psychological Review*
- Rensink, R., O'Regan, J. K. & Clark, J. (1997). To See or Not to See. *Psychological Science*
- Shefrin, H. & Statman, M. (1985). The Disposition to Sell Winners Too Early and Ride Losers Too Long. *Journal of Finance*
- Shneiderman, B. (1983). Direct Manipulation. *IEEE Computer*
- Treisman, A. & Gelade, G. (1980). A Feature-Integration Theory of Attention. *Cognitive Psychology*
- Victor, B. (2011). Up and Down the Ladder of Abstraction; (2012). Inventing on Principle
- W3C, WCAG 2.2, Success Criterion 2.5.8 Target Size (Minimum)
- Weiser, M. & Brown, J. S. (1995). Designing Calm Technology

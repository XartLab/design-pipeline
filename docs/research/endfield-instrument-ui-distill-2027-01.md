# 工业仪器感界面：手法、提示词和素材（终末地参考蒸馏）

2027-01-02。目的是以后做界面和数据图直接照着做，不用再看一遍视频。

## 怎么读这份数

- 长度一律按 1920×1080 画布给；别的画布按短边等比缩放。
- **量**：从画面里量的，后面写第几秒。**估**：看出来的，没有量。
- 能匿名看到的 B 站视频最高 640×360，量的时候放大到 1080，所以小于约 6 px 的线宽和点径误差有 ±3 px。
- 颜色是压缩过的视频像素，用来定关系（谁亮谁暗、差几档），别当品牌色抄。
- 素材代码在 `XartLab/style-assets`（私有）的 `packs/endfield`：`contour-field`、`contour-relief`、`dust-field`、`tape-ruler`、`instrument-ring`、`light-beam`、`halftone-band`。

## 底色和颜色（先定这个）

| 角色 | 值 | 来源 |
| --- | --- | --- |
| 地图底（近黑偏暖） | `#100E0B` | 量，[地图](https://www.bilibili.com/video/BV1Hw411x7pH) 第 21 秒 |
| 仪表盘内底 | `#0C0C0B` | 量，同一视频第 2.9 秒 |
| 低处等高线（灰） | `#4A4641` | 量，第 2.9 秒 |
| 山脊亮部（琥珀） | `#D9AD57`，中间调 `#B48E40` | 量，第 2.9 秒 |
| 强调黄（实心块） | `#FFF82A` | 量，第 2.9 秒底部黄弧 |
| 当前位置光柱 | `#ECE84E` | 量，第 2.9 秒 |
| 污染点阵（暗紫） | `#3C3348`，视觉上读作紫 | 量，第 21 秒；点小，取样会被底色拉暗 |
| 平面页小色条 | 品红 `#FF01A4`、青 `#02FEC7`、黄 `#FFF700` | 量，[平面制作](https://www.bilibili.com/video/BV18q826bE53) 第 365.7 秒 |

一屏里黄只给一类东西：现在在哪、现在能点什么。琥珀是地形的高度，不是强调色。紫只表示异常区域。

## 手法

### 1. 发光等高线

- **长什么样**：近黑地形上一圈圈细线，低处是冷灰，越高越暖、越亮，到山顶变琥珀。
- **怎么做**：
  1. 要一个高度场（真实数据，或几层值噪声叠加）。
  2. 按等间隔高度取等值线。量：第 2.9 秒山坡上相邻线在屏幕上隔 25–35 px，缓坡处 50 px 以上。
  3. 线宽 2–3 px（量，受 360p 限制）。每第 5 条加粗到 1.8 倍是地图惯例（估，原画面看不出计曲线）。
  4. 线色按高度插值：`#4A4641` → `#B48E40` → `#D9AD57`。不透明度 0.45 → 0.9（估）。
  5. 发光只给上三分之一的线：同一路径描两遍，下面一遍线宽 ×4、高斯模糊 6 px、不透明度 0.35（估）。
- **代表什么数据**：一个连续量在二维上的分布（成交量随价格×时间、资金强度、延迟分布）。线挤在一起就是变化陡。
- **别用在**：离散类别、少于约 30×30 个取样的稀疏数据（线是插值插出来的，读者会当真）；需要读精确值而没有标注数值的场合。
- **来源**：[地图与菜单](https://www.bilibili.com/video/BV1Hw411x7pH) 2.9 / 21 秒；[Unity 复刻](https://www.bilibili.com/video/BV19B4y167bv) 10.8–40.9 秒（黄到青的高度渐变、整体泛光）；[AE 的 E3D 做法](https://www.bilibili.com/video/BV1MBzKBFEm9) 86–185 秒（条纹贴图加 alpha 阈值贴到山体上）、235–260 秒（改色出白线版）；[PS 做平面纹理](https://www.bilibili.com/video/BV1WqydBrERP) 35–95 秒（云彩 → 模糊 → 色调分离取边 → 图像描摹加粗）。

### 2. 山脊边缘光

- **长什么样**：山体轮廓有一道软的亮边，边里面很快变暗。立体感几乎全靠它，不靠面的明暗。
- **怎么做**：
  1. 按等轴或低机位投影画地形，从远到近画。
  2. 每一行剖面线下方填不透明的暗色（画家算法遮挡后面的线）。
  3. 找天际线（该屏幕列上第一次露出的点）和背光面轮廓，沿它描线：线心 3 px `#F2D084`（估），外面一层宽 18–40 px 的模糊，颜色 `#D9AD57`，不透明度 0.5（量：第 2.9 秒亮边向内约 40–80 px 过渡到黑）。
  4. 亮度随海拔：峰顶 1.0，半山 0.4，谷底 0。
- **代表什么数据**：局部极大值。亮边本身就是"这里是高点"的标记，不用另画点。
- **别用在**：浅色底；数据里高点不重要的图。
- **来源**：[地图](https://www.bilibili.com/video/BV1Hw411x7pH) 2.9、20–23 秒。

### 3. 往下沉进黑里

- **长什么样**：山体下半部、画面四周都化进底色，没有裁切边。
- **怎么做**：地形颜色按高度乘一个系数 `smoothstep(0, 0.45, h)`（估）；整幅再叠径向暗角，半径 0.75×短边处开始压到 0.6（估）。线和面用同一个系数，别只压面。
- **代表什么数据**：低于阈值的部分自动退场，注意力留给高值。
- **别用在**：低值同样要读的图（亏损、缺口、延迟低谷）。
- **来源**：[地图](https://www.bilibili.com/video/BV1Hw411x7pH) 20–23 秒。

### 4. 污染区点阵粒子

- **长什么样**：一片区域铺着很小的紫点，点排在一张倾斜的规则网格上，边缘稀疏破碎，盖在地形上面。
- **怎么做**：
  1. 规则点阵，沿行点距 8–9 px、行距约 17 px，行方向倾斜约 40–50°（量，第 21 秒做频谱得出；受 360p 限制）。
  2. 点径 2.5–3 px（估）。颜色 `#7A5FC0`、不透明度 0.35–0.75（估，视频取样到的是压暗后的 `#3C3348`）。
  3. 区域由一个强度场决定：强度 < 阈值不画；阈值附近按概率丢点，得到破边；区域内亮度跟强度走。
  4. 动效：点不动位置，只让亮度慢慢流过（周期 2–3 秒，估）。
- **代表什么数据**：有边界的异常区域（风控区间、流动性空洞、故障影响面）。点的亮度是强度。
- **别用在**：当背景装饰。没有对应的区域数据就不画。
- **来源**：[地图](https://www.bilibili.com/video/BV1Hw411x7pH) 20–26 秒右下。

### 5. 当前位置光柱

- **长什么样**：一个黄圈加实心点，上面一根往上淡出的黄色细柱，脚下有一团黄雾。
- **怎么做**（量，第 2.9、21 秒）：
  - 地面圈直径 38 px、描边 5 px、中心点直径 12 px。
  - 柱长约 220 px，底宽 6 px，往上收到 3 px 并淡到 0。
  - 圈上方一个白色小三角指示朝向，边长约 36 px。
  - 光晕半径 60–90 px，`#ECE84E`，中心不透明度 0.3（估）。
- **代表什么数据**："现在"：最新价、当前节点、光标锁定行。全图只有一根。
- **别用在**：多个同级目标。三根柱子就没有"当前"了。
- **来源**：[地图](https://www.bilibili.com/video/BV1Hw411x7pH) 2.9 / 21 秒。另见 [纯代码做的帝江号](https://www.bilibili.com/video/BV1ME4V6QEjy) 51.7 秒的竖直能量柱。

### 6. 刻度尺

- **长什么样**：顶部一条横尺，短线密、长线疏，两端淡出，中间下方一个方位字母。
- **怎么做**（量，第 21 秒）：
  - 总宽约画布的 1/3（650 px）。
  - 小刻度间隔 8 px、高 6 px；每 5 格一个大刻度（40 px）、高 11 px；线宽 2 px。
  - 灰白 `#8A8A86`，大刻度不透明度 1、小刻度 0.55（估）；两端各 15% 线性淡出。
  - 读数标签 20 px 粗窄体，在尺下方 8 px，跟随值走，尺动标记不动。
- **代表什么数据**：一个一维游标值（价格、时间、角度、进度）。刻度必须对应真实单位。
- **别用在**：当分隔线使。没有单位和读数的刻度是装饰。
- **来源**：[地图](https://www.bilibili.com/video/BV1Hw411x7pH) 20–23 秒顶部。

### 7. 圆形仪表环

- **长什么样**：占满高度的一个圆：最外是暗色宽环，上面几段白粗弧、内侧几段黄细弧、几个指向圆心的空心三角，圆内放地图。
- **怎么做**（量，第 2.9 秒）：
  - 白弧半径约 495 px（直径 ≈ 0.92×画高）、宽 10–12 px、分段长 28–47°、段间 3° 左右。
  - 黄细弧半径约 450 px、宽 5–6 px。
  - 空心三角边长 52 px、高 45 px、描边 4 px，尖朝圆心。
  - 发丝线圈 2 px、不透明度 0.25（估）。
  - 底部一段实心黄弓形放唯一主操作。
  - 略带透视（近似椭圆），不是正圆（看出来的）。
- **代表什么数据**：弧长 = 占比或区间，三角 = 阈值或目标值，环上读数 = 总量。
- **别用在**：当相框。弧的起止角不代表任何东西时就是装饰。
- **来源**：[菜单](https://www.bilibili.com/video/BV1Hw411x7pH) 1.5–3.6 秒。
- **开场顺序**（量，1.2–2.0 秒，第二次 26.15–26.9 秒一致）：背景 0.1 s 内虚化压暗 → 三角和短弧在 35% 半径处出现 → 0.2 s 内扩到满半径（ease-out，估）→ 两侧面板带运动模糊从外侧滑入 → 圆内内容亮起 → 页脚标识最后。总长 0.6–0.75 s。

### 8. 散落十字和小点

- **长什么样**：空处零星几个小 `+` / `×` 和更小的点。
- **怎么做**：十字臂长合计 22 px、线宽 2 px、灰 `#8A8A86` 不透明度 0.5；一屏 6–10 个（量，第 2.9 秒）。随视差平移，幅度是地图的 0.3–0.5 倍（估）。
- **代表什么数据**：应当落在格点交点或事件位置上（每个十字一个事件，或坐标网的交点）。
- **别用在**：随机撒。随机十字是最典型的假仪器感。
- **来源**：[地图](https://www.bilibili.com/video/BV1Hw411x7pH) 2.9 / 21 秒；[登录页](https://www.bilibili.com/video/BV1mxzpB3EKp) 42.5 秒（四角对称的黄十字框住标题）。

### 9. 方块错位过场

- **长什么样**：画面分成大方格，各格先后切到下一个画面，切换中的格子是发暗、错位或模糊的副本。
- **怎么做**（量，第 19.1–19.7 秒）：
  - 1080p 下 7 列 × 5 行，每格约 274×216 px。
  - 总长约 0.6 s。每格起始时间随机铺在前 0.35 s，单格 0.2–0.25 s（估）。
  - 单格过程：变暗到 40% → 露出下一画面（偏移 10–30 px、模糊）→ 归位。
- **代表什么数据**：整屏换视图（菜单→地图）。
- **别用在**：同一视图内的数据刷新；一分钟会发生好几次的切换。
- **来源**：[地图](https://www.bilibili.com/video/BV1Hw411x7pH) 19.1–19.7 秒。

### 10. 逐帧错位拖影

- **长什么样**：主体被切成很多窄竖条，条之间上下错开、纵向拉长，两三帧后归位。
- **怎么做**（量，第 10.2–10.4 秒）：总长约 0.3 s；竖条宽 6–30 px；纵向偏移 20–120 px（估）；背景同时横向模糊。只动主体层，文字层不动。
- **代表什么数据**：对象换了（切换角色/标的/会话）。
- **别用在**：数值跳动；需要持续读数的区域。
- **来源**：[编队页](https://www.bilibili.com/video/BV1Hw411x7pH) 10.2、13.9 秒；鹰角 PV 里的 pixel sorting、RGB 分离、data mosh 见[动效分析](https://www.bilibili.com/video/BV1tuVV6DEqy) 36–95 秒。

### 11. 黄色底条和斜切块

- **长什么样**：一条通栏黄带横穿画面，标题压在上面；或一块斜切的黄色平行四边形垫在主体后面。
- **怎么做**：
  - 通栏带高约 30 px（量，[登录页](https://www.bilibili.com/video/BV1mxzpB3EKp) 42.5 秒），两端叠几段不同长度的浅黄短条（像缓冲区）。
  - 斜切角约 60°（估，[测试版对比](https://www.bilibili.com/video/BV1dvwAeYEg1) 71–78 秒）。
  - 入场顺序：带先到 → +0.3 s 标题 → +0.4 s 四角方块标记扩开 → 菜单图标 → 十字（量，登录页 38.5–42.5 秒）。
- **代表什么数据**：当前选中项、当前阶段。
- **别用在**：每张卡都来一条。一屏一条。
- **来源**：同上；[动态壁纸](https://www.bilibili.com/video/BV1JtfmB1E4h) 21.9 秒。

### 12. 平面栅格和 `//` 前缀

- **长什么样**：浅纸色上极淡方格加 45° 斜线；章节标题前缀 `//`，方括号包住词组。
- **怎么做**：
  - 底 `#EBEAE4`（估）；格距 64 px、线 1 px、不透明度 0.08（估）。
  - 标题 `// NAME`，斜杠和字同高同重；上方一行 15 px 全大写小字 `// SERIES: NAME`。
  - 右侧一块实心黄竖牌，竖排章节名（量，[帝江号](https://www.bilibili.com/video/BV1ME4V6QEjy) 14.1 秒：宽约 300 px、在 x=0.8 处）。
- **代表什么数据**：`//` 后面跟层级路径（`//市场/盘口`），方格是版面基线网。
- **别用在**：深色数据区里铺斜线底纹，会和数据线抢。
- **来源**：[帝江号](https://www.bilibili.com/video/BV1ME4V6QEjy) 4.7–14 秒；[平面制作](https://www.bilibili.com/video/BV18q826bE53) 175–365 秒；[编队页](https://www.bilibili.com/video/BV1Hw411x7pH) 10.2 秒左上 `//编队`。

### 13. 品红青黄小色条

- **长什么样**：标题块左缘一根很细的三段竖条。
- **怎么做**：宽 12–16 px、三段等高、总高等于标题块（估宽，色值量）：`#FF01A4` / `#02FEC7` / `#FFF700`。左边再衬一条 6 px 中灰。
- **代表什么数据**：可以编码三类固定类别；不编码就只当签名，全页一处。
- **别用在**：深色数据图里当第四第五种颜色。
- **来源**：[平面制作](https://www.bilibili.com/video/BV18q826bE53) 333.9、365.7 秒。

### 14. 宽窄字配比

- **长什么样**：一个很大的几何粗体标题，旁边是很小很疏的全大写说明；数字用等宽体。
- **怎么做**：标题字高 165 px 对说明 15 px，约 11:1（量，[帝江号](https://www.bilibili.com/video/BV1ME4V6QEjy) 14.1 秒）。中文名在英文下一行、字高约 0.6 倍。说明字距 +0.15em（估）。大数字用等宽数字，单位小一半、灰色。
- **代表什么数据**：一屏一个主读数。
- **别用在**：表格正文。15 px 以下全大写长句读不动。
- **来源**：同上；[登录页](https://www.bilibili.com/video/BV1mxzpB3EKp) 42.5 秒标题组。

### 15. 遥测条带和读数列

- **长什么样**：右侧一列"灰小标签在上、大等宽数字在下"，正在变化的那个数字变黄；底部一条细进度条，上面立一根阈值线。
- **怎么做**（量自画面比例，[帝江号](https://www.bilibili.com/video/BV1ME4V6QEjy) 51.7、89.3 秒）：
  - 标签 14 px 灰 50%；数字 48–54 px 等宽；单位 16 px。组间距 60 px，右对齐。
  - 进度条高 10 px、黄；轨道深灰；阈值处一根 2 px 竖线超出上下各 10 px，下面写 `阈值 50`。
  - 左上角：`阶段 02 / 04` 小字、阶段名 44 px、状态黄字。右上角 4 段短横表示第几阶段。
- **代表什么数据**：当前值、阈值、阶段。这是最直接能用的一组。
- **别用在**：超过 6 个读数的列；那是表格。
- **来源**：同上；[动态壁纸](https://www.bilibili.com/video/BV1JtfmB1E4h) 21.9 秒的"名称 + 条 + MAX + 当前值"行。

## 从仪器和地图学来的画法

只取画法和信息组织。

| 来源 | 取什么 | 用法 |
| --- | --- | --- |
| [USGS 地形图制图规范](https://www.usgs.gov/ngp-standards-and-specifications/us-topo-cartographic-specifications-elevation) | 每第 5 条等高线加粗（计曲线），只在计曲线上标数值；洼地用带齿线区别于高地 | 有计曲线读者才能数出数值。数据地形每 5 级一条粗线加读数；负值用虚线或带齿线 |
| [Tanaka 受光等高线](https://manifold.net/doc/mfd9/example__tanaka_contours.htm)、[改进版论文](https://doi.org/10.1559/152304001782173709) | 设一个光源（常用 315°）：朝光的线段用亮色，背光用暗色，越垂直于光线越粗 | 不做 3D 也能读出凹凸；适合只能用平面 SVG 的地方 |
| [DSN Now](https://eyes.nasa.gov/apps/dsn-now/dsn.html) | 每面天线一个对象，点开看它正在和谁通信；页面说明数据每 5 秒更新、来自实时链路而不是排程表，测试信号的假目标名也解释清楚 | 链路类数据：节点 + 有方向的流动动画 + 数值；动画只在真有数据时出现，写明刷新间隔和数据来源 |
| [Open MCT 用户手册](https://nasa.github.io/openmct/static/files/Open_MCT_Users_Guide.pdf)（第 52–57 页，只看到检索摘要） | 两种条带图：同轴叠加（overlay）和同时间轴分轨堆叠（stacked） | 量纲相同就叠加，不同就分轨、共用时间轴和游标 |
| [Horizon graph 研究](http://vis.berkeley.edu/papers/horizon/) | 把折线按数值切成几层带子叠起来，负值镜像到同一侧，用更小高度放更多条 | 多标的遥测条带：每条高 24–32 px、2–3 层同色系深浅（估） |

## 公开实现和许可证

只记录，不抄代码。许可证 2027-01-02 用 GitHub API 查的。

| 项目 | 许可 | 用来参考什么 |
| --- | --- | --- |
| [d3-contour](https://github.com/d3/d3-contour) | ISC | marching squares 取等值线，可直接当依赖 |
| [uPlot](https://github.com/leeoniya/uPlot) | MIT | 高频遥测条带 |
| [cubism](https://github.com/square/cubism) | GitHub 识别不出（NOASSERTION），用前看仓库 LICENSE | horizon 条带的交互 |
| [Open MCT](https://github.com/nasa/openmct) | GitHub 识别不出（NOASSERTION） | 任务控制的版面组织 |
| [riatelab/tanaka](https://github.com/riatelab/tanaka) | GitHub 未识别到许可 | 受光等高线算法说明 |
| [three.quarks](https://github.com/Alchemist0823/three.quarks) | MIT | three.js 粒子系统 |
| [threex.terrain](https://github.com/jeromeetienne/threex.terrain) | MIT（2018 后没更新） | 高度场地形 |
| [icaruszezen/endfield-ui](https://github.com/icaruszezen/endfield-ui)、[missionhub-oss/endfield-ui](https://github.com/missionhub-oss/endfield-ui) | MIT | 组件怎么命名和分层；前者文档写明部分控件依赖官方图片，那些图片不能带走 |
| [hhikr/endfield-ui-skill](https://github.com/hhikr/endfield-ui-skill) | PolyForm Noncommercial 1.0.0 | 只能看，不能进商用产物 |
| Shadertoy 上的等高线着色器 | 条款页本次打不开（403），每个作品单独看页首声明 | 只看思路 |

## 推特 / X

没有登录。搜索只能找到少量公开帖子，下面读到的是帖子文字（经公开的 oEmbed 接口），图和视频没看。

- [Sabo Sugi：three.js 地形着色演示，附源码链接](https://x.com/sabosugi/status/2049933132032246065)（2026-04-30）
- [Garrett Johnson：在椭球瓦片上画等高线和经纬线，附演示](https://x.com/garrettkjohnson/status/1927208798730543183)
- [Lens：自制终末地风格 UI 主题](https://x.com/lens_the_martyr/status/1880412922670903639)（2025-01-18）
- [终末地 UI 新旧版本对比图](https://x.com/aaak_Ellie/status/1953672238194131043)（2025-08-08）

## 别人怎么让 AI 做这种风格

看到的做法有两类：图像模型用风格 LoRA（[tensor.art](https://tensor.art/models/1058745850391435274/Endfield-Style-Endfield-AN)、[civitai](https://civitai.red/models/3009611/endfield-style)，都没下载也没试）；代码代理用一份技能文件约束（上表三个仓库）。后者里值得学的几条，用自己的话说：强调色只许三种含义（当前位置、可点、醒目提醒）且只做填充；一个视口只用一到两种工业纹样；等高线用噪声高度场加 marching squares 生成，不手画同心椭圆；动效用快出稳停的曲线，如 `cubic-bezier(0.22, 1, 0.36, 1)`。

## 提示词

下面是按本文手法自己写的，直接复制。还没有在图像模型上跑过出图验证。

### 图像模型

1. 中：`正俯偏斜 35° 的地形仪表画面，近黑暖底 #100E0B。山体只靠细等高线和山脊一道软琥珀边缘光表现，线从低处冷灰到高处琥珀，山脚融进黑里。画面只有一个当前位置：黄色小圈加一根向上淡出的细光柱。顶部一条带大小刻度和读数的横尺。平视界面层，不要文字乱码，不要紫蓝霓虹，不要网格地板。16:9。`
2. EN: `Top-down tilted terrain instrument display, warm near-black ground. Relief is drawn only by thin contour lines and one soft amber rim light along ridges; lines go from cool grey in valleys to amber at peaks, slopes dissolve into black. Exactly one yellow position marker with a thin fading vertical beam. A ruler with major and minor ticks and a numeric readout at the top. A small patch of tiny violet dots on a tilted regular lattice marks one hazard zone. No neon cyberpunk, no lens flare, no fake text. 16:9.`
3. EN（浅色版式）: `Off-white engineering-drawing layout, faint square grid, a single full-width yellow band with a heavy geometric headline on it, tiny wide-tracked uppercase captions, one thin magenta-cyan-yellow three-segment bar at the left of the title block, black and grey only otherwise.`

### 代码模型

1. 中：`用 SVG 画数据地形：输入是二维数组 values 和刻度范围。用 marching squares 按固定间隔取等值线，每第 5 级加粗并标数值；按行从远到近做等轴投影，行下方用底色填充遮挡；线色按值从 #4A4641 插到 #D9AD57；只给天际线描模糊亮边。颜色、间隔、倾角都是参数，同样输入必须得到同样输出。不画任何不对应数据的点、线、框。`
2. EN: `Write a GLSL ES 3.0 fragment function contourRelief(uv, heightSampler) that ray-marches a height field under a tilted camera, draws anti-aliased isolines with fwidth, thickens every 5th, adds a rim term from the horizon crossing, and fades by smoothstep on height. No textures besides the height sampler, no time-based noise, uniforms for interval, line width in pixels and the two line colours.`
3. 中：`做一个读数列组件：灰色小标签在上、等宽大数字在下、右对齐；只有正在变化的那一项变黄，600 ms 后退回白色；进度条带一根阈值竖线和阈值读数。数值换位时用等宽数字滚动，开启减少动态效果时直接换。`

### 动效

1. 中：`打开地图面板：背景 100 ms 内虚化压暗；空心三角和短弧在 35% 半径处出现，200 ms 内用 cubic-bezier(0.22,1,0.36,1) 扩到满半径；两侧面板从外侧带运动模糊滑入 150 ms；圆内数据最后亮起。总长不超过 700 ms，期间可以点击跳过。`
2. EN: `View switch as a block mosaic: split the frame into a 7×5 grid; each cell starts at a seeded random time within the first 350 ms, dips to 40% brightness, reveals the next view with a 20 px offset and blur, then settles. 600 ms total, transform and opacity only, plain crossfade under prefers-reduced-motion.`
3. 中：`全宽黄带先从左到右铺开（200 ms），300 ms 后标题落位，再过 400 ms 四角方块标记向外扩到位，十字最后出现。只在进入页面时放一次。`

## 常见做砸

| 做砸的样子 | 为什么不像 | 改法 |
| --- | --- | --- |
| 只有配色像：黑底黄字，版面还是普通卡片网格 | 这套东西的主体是地形、环、尺这些能读数的图形 | 先找数据里的空间关系，用它当画面主体 |
| 一堆发光方块浮在黑底上 | 原画面的面板有透视、有主次、有一个中心 | 一屏一个主体，面板围着它排 |
| 装饰网点、十字、编号随机撒 | 一眼假；读者会去找含义然后找不到 | 每个记号对应一条数据，否则删 |
| 满屏荧光黄 | 黄失去"现在/可点"的意思 | 黄只做当前位置和主操作，单屏实心黄一块 |
| 刻度没有读数、环没有单位 | 仪器感来自能读出数 | 刻度、读数、单位三个一起出现 |
| 所有线一样亮的等高线 | 变成壁纸纹理，没有高低 | 按高度给亮度，计曲线加粗，山脊加边缘光 |
| 整屏泛光 | 细线糊掉 | 只给高处的线和当前位置发光 |
| 开场动画每次都放 | 高频操作被拖慢 | 只在进入时放，可打断 |

## 还没看到的

- 只看到 640×360（未登录），细线宽度、点径、字号的误差在 ±3 px；没有高清帧。
- 缓动曲线没法从 0.1 秒间隔的抽帧里量出来，文中曲线都是估的。
- 没有进游戏看过；菜单和地图来自 2024 年前后的技术测试版，公测版界面换过（[一二测对比](https://www.bilibili.com/video/BV1dvwAeYEg1)第 98–113 秒能看到新版菜单和地图）。
- 活动 UI 留档（[BV1GTnM6AEX9](https://www.bilibili.com/video/BV1GTnM6AEX9)、[BV1oL2LzgE2a](https://www.bilibili.com/video/BV1oL2LzgE2a)、[BV1FSUjz9E6x](https://www.bilibili.com/video/BV1FSUjz9E6x)）和公测、2.0 PV 只看了 20 格联系表：多是活动主题皮肤和剧情画面，没有提炼出仪器类手法。
- [黑流树海研究](https://www.bilibili.com/video/BV12eKG6FE4p)讲的是另一套有机风格，没收。
- X 的搜索页进不去，帖子里的图和视频没看；Shadertoy 条款页 403；Open MCT 手册和 Tanaka 的 PDF 没能读正文。

// The guide owns the situations and examples. The build supplies the installed
// invocations, public skill IDs and provenance. The agent never imports this page.
const CommandGuide = (() => {
  "use strict";
  const groups = [
    { label: "开始设计前", intro: "厘清目标，选出值得试的方向。", entries: [
      { name: "ask", title: "选择合适的技能", original: "Ask Emil", when: "能描述遇到的问题，但不知道对应哪个技能。",
        purpose: "从你的原话里找到最合适的入口，只有两种目标确实不同才追问。", related: "craft prototype",
        comparison: ["工具栏不顺手，先把整个界面检查一遍。","具体到相邻提示反复等待，先用 Design Engineering 处理同一组控件。","知道下一步要做的决定，就能少读一套无关的规范。"] },
      { name: "product", title: "梳理任务路径", when: "用户要跨过多个确认步骤才能完成操作。",
        purpose: "核对每一步的目的和代价，识别多余步骤与必须保留的保护。", related: "copy prototype",
        comparison: ["点移除 → 等待确认框 → 再点一次移除。","从自选移除后保留撤销。永久删除仍需要明确确认。","可恢复的操作适合把选择留在完成之后。"] },
      { name: "prototype", title: "比较交互方案", original: "Prototyping", when: "几个菜单方案只停留在文字描述。",
        purpose: "用同一组内容实现可切换的原型，比较操作路径和反馈时机。", related: "directions components",
        comparison: ["两个菜单方案分开讲，内容不同，难以取舍。","在同一张订单上切换行内操作与收纳菜单，比较常用操作距离和误触。","只有任务和数据一致，交互本身的代价才容易看清。"] },
      { name: "directions", title: "比较设计方向", when: "同一页只有三套换色方案。",
        purpose: "用相同内容比较三个层次、密度或交互思路不同的方向。", related: "prototype foundations",
        comparison: ["同一个首屏换三套配色。","同一件商品分别以材质近景、规格比较和使用场景开场。","先决定第一眼要回答什么，再决定它的风格。"] },
      { name: "pick-library", title: "选择组件库", original: "Pick a UI Library", when: "一个命令面板需要搜索、快捷键和键盘导航。",
        purpose: "先核对已有库能覆盖的行为，再比较候选方案的缺口和接入成本。", related: "components touch",
        comparison: ["为一个带搜索的弹窗引入整套新 UI 库。","先试用现有弹层和列表，列出欠缺的焦点管理、分组与快捷键能力。","复用成熟的交互原语能保住原来的主题和键盘习惯。"] },
      { name: "research", title: "做之前先看别人怎么做", original: "Researching UI", when: "要做命令面板，但不知道做得好的产品怎么处理空状态、键盘和排序。",
        purpose: "打开真实产品、开源实现和无障碍规范，用同一张清单逐个测量，最后只给一条带数值的建议。", related: "pick-library prototype",
        comparison: ["搜“最佳命令面板”的文章，把几篇的说法取个平均。","打开三个产品和一个开源实现，量出输入前的内容、开合时长和焦点去向，说明哪些是惯例、哪些各有取舍。","凭记忆写下的数值不算数，每条发现都要写明是量到的、读源码读到的，还是文档写的。"] },
      { name: "name-it", title: "识别动画做法", original: "Animation Vocabulary", when: "只能描述文字像波浪一样依次出现。",
        purpose: "把现象拆成触发方式、运动属性、间隔和结束状态。", related: "choreograph motion",
        comparison: ["逐个播放文字动画，速度调快一点。","用 stagger 描述错峰，让下一行在上一行停下前起步。","错峰描述的是多个起点的关系，调短单个动画的时长改变不了这种关系。"] },
      { name: "words", title: "还原设计术语", when: "知道某种布局的样子，却叫不出名字。",
        purpose: "给出准确术语和可复现的描述，说明它与相近模式的区别。", related: "type foundations",
        comparison: ["这两行字看起来有点歪。","这里需要基线对齐。让不同字号的文字落在同一条基线上。","按字框居中时，字号一变，正文和数字看起来就像分属两行。"] },
      { name: "eng-words", title: "解释工程术语", when: "输入时连续发请求，不确定该用节流还是防抖。",
        purpose: "用触发时序讲清术语，并指出哪个机制能解决当前问题。", related: "forms perf",
        comparison: ["输入和滚动都每隔一段时间执行一次。","输入框等用户暂停后搜索，滚动位置则按固定上限更新。","防抖留最后一次意图，节流保留连续反馈。"] },
    ] },
    { label: "构建界面", intro: "新建组件，或在现有代码里完善一个交互。", entries: [
      { name: "craft", title: "设计工程", original: "Design Engineering", when: "控件不顺手，却说不准原因时，从这里开始。只改曲线时用「单个元素的动效」。",
        purpose: "决定哪些操作需要反馈，哪些等待可以省掉。处理按下状态、工具提示和浮层起点，评审时说清改动前后与原因。", related: "motion touch" },
      { name: "build", title: "新建组件", when: "一份静态报价或一张组件草图。",
        purpose: "把数据和事件接到实际页面，操作后能看到调用方更新。", related: "components type" },
      { name: "components", title: "扩展已有组件", when: "表格能显示行情，加排序后却选错了行。",
        purpose: "沿用已有行事件，补齐排序、重置、加载和重试等状态。", related: "build break" },
      { name: "states", title: "逐个状态调试", original: "State Machine", when: "加载、空和出错状态，要等接口变慢或失败才看得到。", purpose: "把一个组件的每个状态用模拟数据渲染到临时页面，配一个切换器逐个调整。", related: "components break", comparison: ["改完出错提示，再断网刷新一次确认。","临时页上列出加载、空、出错和成功四个状态，用切换器逐个查看。","状态摆在一起，才看得出哪一个被漏掉。"] },
      { name: "from-design", title: "按设计稿实现", original: "Build Design", when: "手上有 Figma 文件或设计图，要做成和它一致的界面。", purpose: "从设计源读取数值，用项目已有的 token 和组件实现，再和设计逐项比对。", related: "build components", comparison: ["看着设计图估一个间距和字号。","从设计文件读出数值，对应到项目已有的 token，做完并排比对并列出偏差。","设计没有画出来的改动属于偏差，由你决定是否保留。"] },
      { name: "forms", title: "表单与搜索", when: "回车选字却提交了表单，旧搜索结果还会覆盖新结果。",
        purpose: "分开处理输入法、提交和异步返回，失败后保留草稿并允许重试。", related: "touch copy" },
      { name: "toast", title: "通知与进度", original: "Ask Sonner", when: "一次上传留下三条提示，用户分不清哪条有效。",
        purpose: "同一操作更新同一条通知，区分进行中、成功和可重试的失败。", related: "forms copy" },
      { name: "touch", title: "点击与键盘操作", when: "点图标容易碰到相邻按钮，关掉弹窗又丢了焦点。",
        purpose: "检查真实命中区域和键盘路径，恢复下一个可用的焦点目标。", related: "measure polish" },
      { name: "polish", title: "交互细节", when: "菜单展开方向不自然，鼠标移入时控件闪动。",
        purpose: "校正菜单起点、悬停区域和按下反馈，验证快速重复操作。", related: "craft motion" },
      { name: "copy", title: "界面文案", when: "删除操作和取消操作都写着含糊的“确定”。",
        purpose: "让按钮写清动作和对象，说明后果，并让错误提示给出恢复方式。", related: "product toast" },
    ] },
    { label: "任务与层级", intro: "从用户此刻要做的事出发，决定什么突出、怎么组织、改不改。", entries: [
      { name: "rank", title: "按任务排主次", when: "同一个成员页，邀请和批量改权限得到的都是同一条建议。",
        purpose: "为每个任务写清对象、动手前要看清的、提交和事后凭证，再决定什么突出、什么退后。", related: "foundations walk",
        comparison: ["把邀请按钮加粗。","邀请时突出邮箱、角色和邀请按钮。批量改权限时突出选中数量和目标角色，行内操作退后。","主次跟着任务走，同一个页面换了任务就该换一种排法。"] },
      { name: "structure", title: "比较任务结构", when: "三个方案只是按钮改了名字，操作顺序完全一样。",
        purpose: "固定任务、数据和提交规则，换组织方式，先淘汰会改错对象或重复提交的方案。", related: "prototype directions",
        comparison: ["把提交改名为发送，算作第二个方案。","同样六个文件，比较行内处理、先审异常和勾选后批量提交，切换筛选后各自会提交哪几项。","换了组织方式才算新方案，会做错事的方案再好看也先淘汰。"] },
      { name: "decode", title: "反推参考界面", when: "照着参考图抄了字号和颜色，放到自己的任务上主次全乱。",
        purpose: "读出参考先让人看到什么、分了几级、强调色给了谁，再用本项目的变量重述。", related: "borrow words",
        comparison: ["照着参考把标题改成 28 像素，按钮换成同样的蓝色。","模糊后先看到金额、状态和唯一的实心按钮，文字只分三级。把这三个决定搬到自己的页面。","参考值得带走的是它的取舍，尺寸和颜色属于它自己的任务。"] },
      { name: "reflow", title: "表格上手机", when: "十列表格在手机上要么挤成一团，要么藏掉了必须看的字段。",
        purpose: "按行的用法选择保留列并在区域内横滚、一行一卡或进入详情，保住列名、筛选和选中范围。", related: "mobile touch",
        comparison: ["手机上隐藏后六列，页面不再溢出。","需要跨行比较的价格和状态保留成列并在表格内横滚，逐条处理的审批改成一行一卡并保留字段名。","先看这些行是拿来比较还是逐条处理，再决定它在窄屏上的形状。"] },
      { name: "walk", title: "走查每个任务", when: "截图看着没问题，重试却把已经成功的成员又提交了一次。",
        purpose: "用真实输入走完每个任务，核对改了谁、发了几次、输入是否保留、按钮是否点得到。", related: "measure break",
        comparison: ["打开页面截一张图，看起来没问题。","勾选三人、切换筛选、应用、让其中一人失败再重试，核对记录里每个人只出现一次。","改对了人、只发一次、输入还在，这些要走一遍才看得出来。"] },
      { name: "tune", title: "局部微调或保持原样", when: "为了显得做了优化，不断加粗、加色、加动画。",
        purpose: "针对一个具体观察只改一个原因，同条件复测，无效就撤回。已经清楚的页面不动。", related: "lever prototype",
        comparison: ["标题、按钮和状态各加粗一级。","窄屏上两个同名成员分不清，只把邮箱前缀留全，同数据同宽度复测后保留。其余不动。","每次只为一个看得见的问题改一处，没有问题就不改。"] },
    ] },
    { label: "动效与手势", intro: "决定哪些元素需要动，如何起步、衔接和停下。", entries: [
      { name: "motion", title: "单个元素的动效", original: "Animate", when: "弹窗出现得很生硬，或者拿不准一个图标是否值得动。",
        purpose: "先判断要不要动，再根据触发位置和使用频率选择起点、曲线与时长。", related: "craft interrupt" },
      { name: "choreograph", title: "动效编排", original: "Choreograph", when: "多个元素各自动得很顺，放在一起却像在排队，或者互相抢注意力。",
        purpose: "先找出主动作，再决定哪些元素同时移动，哪些错开，哪些保持静止。", related: "motion interrupt" },
      { name: "gestures", title: "拖动与手势", original: "Gestures", when: "拖拽不跟手，取消后还会触发操作。",
        purpose: "跟随指针位置，处理松开、回弹和取消，并保留键盘入口。", related: "apple interrupt" },
      { name: "apple", title: "连续交互", original: "Apple Design", when: "面板回弹时，用户必须等动画结束才能再次拖动。",
        purpose: "让交互从当前位置接续，保留手势的速度和方向。", related: "gestures interrupt",
        comparison: ["手松开后，卡片以固定速度从头播放。","从释放点沿当前速度继续，反向拖动时在当前位置接住卡片。","眼睛会沿着手指刚才的速度预测下一个位置。"] },
      { name: "effects", title: "实现视觉效果", when: "波形加上辉光后，邻近峰值糊在一起。",
        purpose: "比较可用的绘制方式，保留信号细节并检查渲染成本和降级效果。", related: "review color",
        comparison: ["整条波形先模糊再提亮，相邻波峰融成一片。","保留一条清晰的信号线，只把低亮度的副本当作辉光。","光感来自边缘周围的亮度变化，峰值需要一个清晰的中心。"] },
      { name: "interrupt", title: "可打断动画", original: "Interrupt UI", when: "抽屉打开一半就关闭，先跳到终点再往回走。",
        purpose: "从当前帧反向运动，连续点击后停在最后一次指定的状态。", related: "gestures choreograph" },
      { name: "quiet", title: "减少干扰", original: "Remove Animations", when: "每次切换筛选都要等整页动画结束。",
        purpose: "删去拖慢操作的运动，保留必要的状态变化和确认反馈。", related: "touch motion" },
    ] },
    { label: "排版与视觉", intro: "用字形、颜色和空间建立信息层次。", entries: [
      { name: "layout", title: "布局与对齐", original: "Better Layout", when: "字段挤在一起分不出组，或换成长译文后标签和输入框对不上。", purpose: "用间距分组，对齐到共同的边，再用缩放、长文本和镜像方向检验结构。", related: "foundations type", comparison: ["每组字段外面加一圈边框。","组内收紧、组间拉开，标签和输入框对齐到同一条边。","靠间距分组，界面上的线更少，层次仍然清楚。"] },
      { name: "foundations", title: "建立视觉层次", when: "所有标题、数字和按钮看起来一样重要。",
        purpose: "明确主次，统一留白、字号和颜色规则，定位偏离设计变量的地方。", related: "type color",
        comparison: ["标题、说明和提交按钮用同样的粗体与亮色。","页面保留一个醒目的提交动作，说明文字贴近相关输入框。","减少竞争之后，读者可以从字段自然走向下一步。"] },
      { name: "type", title: "字体与数字排版", when: "一列价格的小数位不同，很难比较大小。",
        purpose: "对齐小数点，保留精度与符号，同时检查中英文混排和换行。", related: "foundations craft" },
      { name: "color", title: "颜色与状态", when: "涨跌或禁用状态只能靠颜色区分。",
        purpose: "为状态补充形状、方向或文字线索，检查主题切换后的对比度。", related: "type measure" },
      { name: "surfaces", title: "浮层与材质", when: "弹窗、背景和侧栏边界混在一起。",
        purpose: "用表面色、描边、阴影和圆角建立层次，保留内容可读性。", related: "polish foundations" },
      { name: "template", title: "模板排版", when: "已有标题、图片和发布规格，仍要手工反复调整封面。",
        purpose: "按真实内容选择模板和素材位置，检查最长标题、裁切与安全边距。", related: "type package",
        comparison: ["新标题一换行就盖住角落的日期。","让标题和日期占据各自的排版区域，长标题按内容换行。","可变文案需要排版空间，缩小整张封面会连带削弱其他信息。"] },
    ] },
    { label: "打磨已有产品", intro: "从用户最常走的路径入手，修复卡顿和干扰。", entries: [
      { name: "review", title: "界面评审", when: "用户找不到关键内容，或者图表的次要网格比实时曲线更醒目。",
        purpose: "按用户的任务解释视觉优先级，逐项给出改前、改后和理由。", related: "foundations color" },
      { name: "repair", title: "修复已有前端", when: "页面看似完整，实际点击或返回后状态丢失。",
        purpose: "定位出错的组件或调用方，修复后复测原操作和相邻流程。", related: "components break",
        comparison: ["空列表时重写整个表格，顺手换掉现有行事件。","沿用同一张表，只修复重试后行标识错位的那段状态更新。","修到数据第一次出错的位置，下游交互就能保留原来的约定。"] },
      { name: "shift", title: "定位布局位移", original: "Fix Layout Shift", when: "价格进位或摘要加载时，按钮从指针下面移走。",
        purpose: "找出引起移动的内容并预留空间，比较操作目标前后的位置。", related: "type craft" },
      { name: "find-motion", title: "寻找动效机会", original: "Find Opportunities", when: "想改善操作后的反馈，又不确定应该让哪些元素动。",
        purpose: "指出动效能解释位置、因果或状态变化的地方，同时标出应保持安静的区域。", related: "motion quiet",
        comparison: ["每个分区都加上滚入动画。","只在商品加入购物车时表现去向，价格和数量立即可读。","让运动回答用户刚刚做的事情去了哪里。"] },
      { name: "improve-motion", title: "梳理整页动画", original: "Improve Animations", when: "不同区域各自使用一套动效参数。",
        purpose: "盘点动效及触发条件，按影响范围和验证成本排出调整顺序。", related: "quiet interrupt",
        comparison: ["把所有过渡统一缩短到同一时长。","去掉高频切换的等待，保留抽屉的空间感，单独修复不能中断的菜单。","快慢取决于使用频率和反馈用途，统一数字容易错过真正的问题。"] },
      { name: "learn", title: "记住设计偏好", original: "Learn Taste", when: "同类间距、动效或文案问题，每次都要重新解释。",
        purpose: "把确认过的修改和取舍保存为可复用的项目规则，写清适用条件。", related: "review foundations",
        comparison: ["记住以后用更小的间距。","在高密度报价列表中压紧行内间距，买卖分界处保留更大的间隔。","规则保留场景与原因，下次遇到不同页面还能重新判断。"] },
    ] },
    { label: "原生与移动端", intro: "在真实的输入方式和运行环境里调整界面。", entries: [
      { name: "mobile", title: "可视区域与键盘", original: "Mobile Native", when: "输入时保存按钮被软键盘挡住。",
        purpose: "按可见高度布局，检查输入、收起键盘和恢复滚动的位置。", related: "forms touch" },
      { name: "native-motion", title: "原生应用动效", original: "Animate Expo", when: "网页里的过渡不能直接套用到已有原生应用。",
        purpose: "按项目现有运行时实现状态切换，检查中断和减少动态效果的行为。", related: "motion-perf gestures",
        comparison: ["滚动每动一点，就把新高度传回应用状态。","让滚动值直接驱动原生动画，业务状态只在展开和收起时更新。","连续运动和业务事件的频率不同，应由各自合适的运行环境处理。"] },
      { name: "swift", title: "Swift 组件", original: "Write Swift", when: "离开列表后，旧的异步请求仍在更新视图。",
        purpose: "沿用工程现有的状态管理，修复生命周期和取消逻辑，再用项目构建验证。", related: "components repair",
        comparison: ["用列表下标记录选中项，插入一项后选中了另一行。","选中状态使用稳定的模型标识，异步任务随对应视图结束。","行的位置会变，用户选中的对象没有变。"] },
    ] },
    { label: "验证与交付", intro: "单独检查极端数据、交互、性能和交付结果。", entries: [
      { name: "break", title: "极端内容测试", original: "Break UI", when: "长文件名挤走下载入口，空列表又没有出口。",
        purpose: "用长文本、空值和密集数据复现问题，逐个给出修复与恢复检查。", related: "type measure" },
      { name: "measure", title: "浏览器实测", when: "截图看不出按钮能否点中，或 Tab 能否走完整个流程。",
        purpose: "在本地页面检查命中、焦点、裁切和对比度，给出元素和证据。", related: "touch break",
        comparison: ["截图里按钮完整可见，认为可以提交。","在浏览器里用 Tab 抵达按钮，再用键盘提交并核对焦点去向。","看得见、点得到和能完成操作需要分别确认。"] },
      { name: "viewports", title: "逐宽度检查", original: "Viewport Audit", when: "页面在手机和桌面上正常，中间某个宽度却换行错位。", purpose: "按项目断点从 320 像素扫到宽屏，修复每个出问题的宽度，保留修复前后的截图。", related: "measure mobile", comparison: ["只在 390 和 1280 两个宽度各看一眼。","沿项目断点逐个宽度检查，在 768 发现导航换成两行，修复后同一宽度再截一张。","问题常出在断点之间，只有在那个宽度才看得到。"] },
      { name: "review-change", title: "审查界面改动", original: "Interface Review", when: "一个分支或 PR 改了界面，想知道它引入或弄坏了什么。", purpose: "先确定改动范围并展开到受影响的页面，再把每条问题标成新引入、回退或原本就有。", related: "review review-motion", comparison: ["把整个页面的问题都算到这次改动上。","只报这次改动影响到的页面，每条标明是新引入、回退还是原本就有。","分清来源，评审的人才知道这次必须修哪几条。"] },
      { name: "review-motion", title: "审查动效变更", original: "Review Animations", when: "改完弹窗后，打开和关闭的节奏不一致。",
        purpose: "对照代码变更检查目的、曲线、时长和中断行为，列出具体问题。", related: "motion interrupt",
        comparison: ["过渡效果看起来还可以。","退出时菜单从中心缩回，但进入时贴着按钮展开。建议两次都使用同一个锚点。","写出触发条件和位置变化，反馈才足够具体。"] },
      { name: "motion-perf", title: "排查动画卡顿", original: "Animation Performance", when: "侧栏一展开，列表滚动就变慢。",
        purpose: "测量掉帧和布局、绘制开销，定位最值得先修的属性。", related: "lapse perf",
        comparison: ["所有动效都打开图层提升。","先记录侧栏展开时哪些区域重复重绘，再缩小影响范围并复测。","只优化真正占用帧时间的工作。"] },
      { name: "lapse", title: "慢放与逐帧检查", when: "正常速度下只能感觉弹层停顿了一下。",
        purpose: "放慢并逐帧定位突跳、停顿或错误的对齐时刻。", related: "interrupt motion-perf",
        comparison: ["肉眼觉得弹窗在中途顿了一下。","减速后比较相邻帧，查找内容高度突变和位移折返的时刻。","区分运动曲线和布局变化，可以少调几次没问题的参数。"] },
      { name: "perf", title: "排查页面性能", when: "首屏等待很久，第一次操作也有延迟。",
        purpose: "从加载和响应数据定位关键资源，按用户影响安排优化。", related: "measure motion-perf",
        comparison: ["先把所有图片再压缩一遍。","区分首屏请求、字体加载和主线程任务，先处理阻塞主内容出现的那一段。","关键路径决定首屏可以被使用的时间。"] },
      { name: "ship-check", title: "上线前检查", when: "正常路径可用，失败、空结果和键盘路径仍未验证。",
        purpose: "汇总已测结果、未覆盖状态和阻塞问题，明确哪些需要人工判断。", related: "measure break",
        comparison: ["在理想网络下成功下单一次。","补上重复提交、超时后的恢复和键盘提交，列出仍未覆盖的情形。","真实风险经常出现在状态交接时。"] },
      { name: "package", title: "展示改动成果", when: "前后两版分散在不同文件里，很难直接比较。",
        purpose: "用相同的输入与视角整理对比图或短视频，保留可复现的条件。", related: "lapse review",
        comparison: ["两个截图用的是不同时间和数据，难以判断变化。","用同一份数据、同一视口和同一段操作并排播放两版结果。","保持输入一致，观察者才知道变化来自哪里。"] },
    ] },
    { label: "探索与工具", intro: "换一个视角，或者做一个就地调参的工具。", entries: [
      { name: "spark", title: "寻找新思路", when: "所有候选方案都在重复同一套卡片。",
        purpose: "改变一项约束或借鉴另一个领域，提出可验证的新结构。", related: "directions product",
        comparison: ["每项记录再加一张卡片。","把任务改成快速找出异常，试试按偏差排序的紧凑列表。","改变要解决的问题，能带来不同的信息结构。"] },
      { name: "borrow", title: "换一个专业视角", when: "从产品角度看合理的列表，实际扫读很慢。",
        purpose: "借用指定实践者的判断原则审视同一问题，并标明推断依据。", related: "type review",
        comparison: ["这个表格看着有点挤。","从排版角度检查数字的基线、列宽和单位位置，先让金额能逐行扫读。","把观察角度说清楚，建议就可以用具体内容验证。"] },
      { name: "explain", title: "解析别人的实现", original: "Explain Interface", when: "看到一个网站的效果，想知道它是怎么做出来的。", purpose: "从线上页面或截图找出产生效果的各个层，说明每层的作用，并标明哪些是测到的、哪些是推断。", related: "name-it borrow", comparison: ["这个渐变应该是一张背景图。","页面上测到两层径向渐变叠加一层噪点，噪点的混合模式是推断。","区分测到的和推断的，照着做时才知道哪一步要自己验证。"] },
      { name: "lever", title: "制作调节工具", when: "每改一点动画时长就要编辑代码再刷新。",
        purpose: "搭一个小型参数面板，实时比较取值并带回选定参数。", related: "prototype motion",
        comparison: ["每次改动时长都要重新编辑、刷新。","在同一个弹窗上拖动时长滑杆，重播开关过程并保留选中的值。","固定其他条件，可以看清一次节奏变化带来的区别。"] },
    ] },
  ];
  const items = groups.flatMap(group => group.entries.map(row => {
    const requests = CommandRequests[row.name];
    const source = requests.find(([, , basis]) => basis === "public")?.[0];
    return {
      ...row, group: group.label, requests, source,
      demos: Frontend.examples.filter(item => item.command === row.name && !TipPages.byId.has(item.id)),
      href: "#skills/" + (source || row.name),
      invoke: "/design-pipeline:" + row.name,
    };
  }));
  const byName = new Map(items.map(item => [item.name, item]));
  const byHash = new Map(items.flatMap(item => [
    [item.href.slice(1), item], ["commands/" + item.name, item],
    ...item.demos.map(demo => [demo.href.slice(1), item]),
  ]));
  const search = items.map(item => {
    const exact = [item.invoke, item.name, ...item.requests.flatMap(([id]) => [id, "/" + id])];
    return {
      href: "#commands/" + item.name, tag: "技能", title: item.title, description: item.invoke, exact,
      terms: [...exact, item.original || "", item.when, item.purpose, item.group, ...item.requests.map(([, query]) => query)],
    };
  });
  const levels = new Map([["public", "Emil 公开技能"], ["bundled", "Jakub 公开技能"], ["inferred", "据公开题名推导"], ["local", "项目案例"], ["companion", "Vibe Design Tips"]]);
  const install = "/plugin marketplace add XartLab/design-pipeline&#10;/plugin install design-pipeline@design-pipeline";
  const project = "https://github.com/XartLab/design-pipeline";
  const link = (item, active) => `<a href="${item.href}"${active ? ' class="on" aria-current="page"' : ""}>${item.title}</a>`;
  const groupsOf = group => items.filter(item => item.group === group.label);
  function sidebar(hash) {
    const current = byHash.get(hash);
    return groups.map(group => `<div class="k">${group.label}</div>${groupsOf(group).map(item => link(item, current === item)).join("")}`).join("");
  }

  function connectFinder(view, rank, esc) {
    const input = view.querySelector("#problem");
    const results = view.querySelector("#matches");
    const status = view.querySelector("#match-count");
    const defaults = results.innerHTML;
    const options = [...Frontend.search, ...search];
    let composing = false;
    function update() {
      const text = input.value.trim().toLowerCase();
      if (!text) {
        results.innerHTML = defaults;
        status.textContent = "";
        return;
      }
      const seen = new Set();
      const matches = [];
      for (const row of rank(options, text)) {
        const skill = byHash.get(row.href.slice(1));
        const demo = Frontend.find(row.href.slice(1));
        if (!skill) { // a Vibe Design Tip: it has its own page
          if (seen.has(row.href)) continue;
          seen.add(row.href);
          matches.push(`<a href="${row.href}"><span>${esc(demo.prompt)}</span><b>${demo.label} · Tip<i>→</i></b></a>`);
          if (matches.length === 4) break;
          continue;
        }
        if (seen.has(skill.name)) continue;
        seen.add(skill.name);
        const href = demo && demo !== skill.demos[0] ? demo.href : skill.href;
        matches.push(`<a href="${href}"><span>${esc(demo?.prompt || skill.purpose)}</span><b>${skill.original || skill.title}<i>→</i></b></a>`);
        if (matches.length === 4) break;
      }
      status.textContent = matches.length ? `找到 ${matches.length} 个相关技能，回车打开第一项。` : "没有找到匹配项";
      results.innerHTML = matches.join("") || `<p>没有匹配的技能。试试「提示」「加载动画」或「输入法」。</p>`;
    }
    input.addEventListener("compositionstart", () => { composing = true; });
    input.addEventListener("compositionend", () => { composing = false; update(); });
    input.addEventListener("input", () => { if (!composing) update(); });
    view.querySelector(".quick-choices").addEventListener("keydown", e => {
      if (composing || e.isComposing || e.keyCode === 229) return;
      if (e.key === "Escape") {
        e.preventDefault();
        input.value = "";
        update();
        input.focus();
      } else if (e.target === input && e.key === "Enter") {
        e.preventDefault();
        results.querySelector("a")?.click();
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        const links = [input, ...results.querySelectorAll("a")];
        const next = links[links.indexOf(e.target) + (e.key === "ArrowDown" ? 1 : -1)];
        if (next) {
          e.preventDefault();
          next.focus();
        }
      }
    });
  }

  const copyButton = (text, label, name = "") =>
    `<button type="button"${name ? ` class="${name}"` : ""} data-copy="${text}" aria-label="${label}">${svg("copy",1.7)}</button>`;
  const cards = list => list.map(item => `<a href="${item.href}"><b>${item.title}</b><code>${item.invoke}</code></a>`).join("");
  const questions = [
    ["技能是什么？", "每个技能处理一类界面问题：先说明什么时候用，再给出改法和检查方式。Agent 遇到对应的问题时读取那一个技能，不读整套资料。"],
    ["怎么安装？", `Claude Code 里运行页面顶部的两条命令。Codex 和其他 agent 用 Skills CLI 安装，命令见<a href="${project}/blob/main/docs/install.md">安装说明 ↗</a>。`],
    ["支持哪些 agent？", "Claude Code 通过插件安装。Codex 和其他遵循 Agent Skills 目录约定的 agent 通过 Skills CLI 安装。"],
    ["怎么更新？", "Claude Code：在终端运行 <code>claude plugin update design-pipeline@design-pipeline</code>。Codex 和其他 agent：重新运行安装命令。"],
    ["在哪里反馈问题？", `在 <a href="${project}/issues">GitHub Issues ↗</a> 提交，附上你的原话和 agent 的改动。`],
  ];

  function overview(view, rank, esc) {
    const prompts = ["tooltip", "geometry", "sort", "ime-commit"];
    const sample = Frontend.find("frontend/tooltip");
    const named = byName.get(sample.command).invoke + " " + sample.prompt;
    view.innerHTML = `<article class="guide-home">
      <header class="intro">
        <p class="guide-count">${items.length} 个技能</p>
        <h1>前端设计技能</h1>
        <p>描述你遇到的界面问题，看看 Skill 会怎么改，以及为什么这样改。</p>
        <div class="install">
          <pre>${install.replace("&#10;", "\n")}</pre>
          ${copyButton(install, "复制 Claude Code 安装命令", "ab-install")}
        </div>
        <div class="ab-links">
          <a href="#commands">命令索引</a>
          <a href="${project}">GitHub ↗</a>
          <a href="${project}/blob/main/docs/install.md">Codex 安装 ↗</a>
        </div>
      </header>
      <section class="quick-choices">
        <h2><label for="problem">你想改什么？</label></h2>
        <div class="finder">
          ${svg("magnify",1.8)}
          <input id="problem" type="search" autocomplete="off" placeholder="描述问题，或输入技能名…" aria-controls="matches">
        </div>
        <span id="match-count" class="visually-hidden" role="status"></span>
        <div id="matches">
          ${prompts.map(id => {
            const example = Frontend.find("frontend/" + id);
            const skill = byName.get(example.command);
            return `<a href="${example === skill.demos[0] ? skill.href : example.href}">
              <span>${example.prompt}</span><b>${skill.original || skill.title}<i>→</i></b>
            </a>`;
          }).join("")}
        </div>
      </section>
      <div class="skill-index">${groups.map(group => `<section class="skill-section">
        <h2>${group.label}</h2><p>${group.intro}</p>
        <div class="skill-rows">${cards(groupsOf(group))}</div>
      </section>`).join("")}</div>
      <section class="usage">
        <h2>用法</h2>
        <p>像平时一样描述问题，agent 会选出合适的技能。</p>
        <div class="prompt-box"><b>直接描述</b><div><span>${sample.prompt}</span>${copyButton(esc(sample.prompt), "复制需求")}</div></div>
        <p>已经知道要用哪个技能时，在 Claude Code 里输入它的命令，后面写需求。</p>
        <div class="prompt-box"><b>指定技能</b><div><span>${named}</span>${copyButton(esc(named), "复制完整指令")}</div></div>
      </section>
      <section class="faq">
        <h2>常见问题</h2>
        ${questions.map(([q, answer]) => `<details><summary>${q}</summary><p>${answer}</p></details>`).join("")}
      </section>
      <nav class="pager" aria-label="技能翻页"><a href="#routes"><span>其他</span><b>项目路线与工作流</b></a><a href="${items[0].href}"><span>下一个 →</span><b>${items[0].title}</b></a></nav>
    </article>`;
    connectFinder(view, rank, esc);
  }

  function index(view) {
    view.innerHTML = `<div class="command-page"><a class="cm-back" href="#">← 前端设计技能</a>
      <h1>命令索引 <span class="c">${items.length}</span></h1>
      <p class="lead">在 Claude Code 中输入命令和需求。用 Codex 时，也可以直接描述问题。</p>
      ${groups.map(group => `<section><h2>${group.label}</h2><div class="cm-list">${groupsOf(group).map(item =>
        `<a href="#commands/${item.name}"><b>${item.title}</b><code>${item.name}</code></a>`).join("")}</div></section>`).join("")}
    </div>`;
  }

  function sources(item, demo) {
    const local = { tooltip: "toolbar-intent", press: "contact-and-commit", geometry: "loading-geometry", "live-prices": "live-prices",
      "live-values": "live-prices", "popup-origin": "floating-surfaces", "first-read": "live-prices" }[demo?.id];
    const anchors = {
      tooltip: "tooltips-skip-delay-on-subsequent-hovers", "live-prices": "perceived-performance",
      geometry: "step-2--pick-the-relationship-for-each-pair", "storage-scan": "step-2--pick-the-relationship-for-each-pair", upload: "sequence-when-to-wait",
      swipe: "release-phase-rules", "dialog-motion": "5-easing-and-duration--or-a-spring",
      "live-values": "phase-5--fix", "keyboard-occlusion": "3-layout-has-the-wrong-height",
    };
    const anchor = anchors[demo?.id] || item.requests.find(([id]) => id === item.source)?.[3];
    const original = item.source
      ? `<a href="${OriginalSkills}${item.source}/SKILL.md#${anchor}">Emil 的 SKILL.md ↗</a>` : "";
    const reference = local ? "design-engineering.md#" + local : "frontend-practice.md#" + (item.source || item.requests[0][0]);
    const label = local ? "我们的设计判断" : item.source ? "本地调用说明" : "本地能力说明";
    const example = item.source && item.source !== "write-swift"
      ? `<a href="https://aiforui.dev/skills/${item.source}">官方示例 ↗</a>` : "";
    const bundled = (InterfaceOriginals[item.name] || []).map(name =>
      `<a href="${InterfaceSkills}${name}/SKILL.md">Jakub 的 ${name} ↗</a>`).join("");
    return `${original}${example}${bundled}<a href="${project}/blob/main/skill/references/${reference}">${label} ↗</a>`;
  }
  function render(view, hash, esc) {
    if (hash === "commands") return index(view);
    const item = byHash.get(hash);
    const demo = Frontend.find(hash) || item.demos[0];
    const [before, after, why] = item.comparison || [];
    const i = items.indexOf(item);
    const entryLink = (other, text) => other ? `<a href="${other.href}"><span>${text}</span><b>${other.title}</b></a>` : "<span></span>";
    const related = item.related.split(" ").map(name => byName.get(name));
    view.innerHTML = `<article class="capability">
      <header class="skill-intro">
        <a class="cm-back" href="#">← 全部技能</a>
        <p class="guide-count">技能 ${i + 1} / ${items.length} · ${item.group}</p>
        <h1>${item.title}${item.original ? ` <span lang="en">${item.original}</span>` : ""}</h1>
        <p>${item.purpose}</p>
        <div class="cm-action"><code>${item.invoke}</code>${copyButton(item.invoke, "复制命令")}</div>
      </header>
      <section class="skill-effect">
        <h2>它改了什么</h2>
        ${demo ? `<nav class="cm-demos" aria-label="查看对比">${item.demos.map(d =>
          `<a href="${d.href}"${demo === d ? ' aria-current="page"' : ""}>${d.label}</a>`).join("")}</nav>
          <div id="frontend"></div>` :
        `<div class="written-example">
          <div class="example-quote">${esc(item.requests[0][1])}</div>
          <div class="cm-pair" aria-label="改动示例"><div><b>A · 改动前</b><p>${before}</p></div><div><b>B · 改动后</b><p>${after}</p></div></div>
        </div>`}
        <div class="why"><h3>为什么这样改</h3><p>${demo?.why || why}</p></div>
      </section>
      <section class="skill-when"><h2>什么时候用</h2><p>${item.when}</p></section>
      <section class="requests"><h2>可以这样说</h2>
        ${item.requests.map(([id, query, basis, tip]) =>
          `<div class="cm-action" data-topic="${esc(id)}"><span><small>${levels.get(basis)}</small>${esc(query)}</span>
          ${basis === "companion" ? `<a href="#frontend/${esc(tip.replace(/^\d{3}-|^notes\//, ""))}">效果与提示词 →</a>` : ""}
          <button data-copy="${item.invoke} ${esc(query)}" aria-label="复制完整指令">复制指令</button>
          <button data-copy="${esc(query)}" aria-label="仅复制需求">复制需求</button></div>`).join("")}
      </section>
      <section><h2>搭配使用</h2><div class="skill-rows">${cards(related)}</div></section>
      <section class="sources"><h2>来源与说明</h2><div>${sources(item, demo)}</div></section>
      <nav class="pager" aria-label="技能翻页">${entryLink(items[i-1], "← 上一个")}${entryLink(items[i+1], "下一个 →")}</nav>
    </article>`;
    if (demo) Frontend.show(view.querySelector("#frontend"), demo, esc);
  }
  return { has: hash => hash === "commands" || byHash.has(hash), search, render, sidebar, overview, skill: name => byName.get(name) };
})();

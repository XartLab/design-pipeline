const CommandGuide = (function(){
  "use strict";

  // Editorial descriptions stay on the site. Names and copyable requests are checked against the command registry.
  const groups = [
    ["组件与页面", [
      ["build","新建组件","一份静态报价或一张组件草图。","把数据和事件接到实际页面，操作后能看到调用方更新。"],
      ["components","扩展已有组件","表格能显示行情，加排序后却选错了行。","沿用已有行事件，补齐排序、重置、加载和重试等状态。"],
      ["foundations","建立视觉层次","所有标题、数字和按钮看起来一样重要。","明确主次，统一留白、字号和颜色规则，定位偏离设计变量的地方。"],
      ["prototype","比较交互方案","几个菜单方案只停留在文字描述。","用同一组内容实现可切换的原型，比较操作路径和反馈时机。"],
      ["pick-library","选择组件库","一个命令面板需要搜索、快捷键和键盘导航。","先核对已有库能覆盖的行为，再比较候选方案的缺口和接入成本。"],
      ["repair","修复已有前端","页面看似完整，实际点击或返回后状态丢失。","定位出错的组件或调用方，修复后复测原操作和相邻流程。"]
    ]],
    ["输入与反馈", [
      ["forms","表单与搜索","回车选字却提交了表单，旧搜索结果还会覆盖新结果。","分开处理输入法、提交和异步返回，失败后保留草稿并允许重试。"],
      ["toast","通知与进度","一次上传留下三条提示，用户分不清哪条有效。","同一操作更新同一条通知，区分进行中、成功和可重试的失败。"],
      ["touch","点击与键盘操作","点图标容易碰到相邻按钮，关掉弹窗又丢了焦点。","检查真实命中区域和键盘路径，恢复下一个可用的焦点目标。"],
      ["polish","交互细节","菜单展开方向不自然，鼠标移入时控件闪动。","校正菜单起点、悬停区域和按下反馈，验证快速重复操作。"],
      ["copy","界面文案","删除操作和取消操作都写着含糊的“确定”。","让按钮写清动作和对象，说明后果，并让错误提示给出恢复方式。"],
      ["gestures","拖动与手势","拖拽不跟手，取消后还会触发操作。","跟随指针位置，处理松开、回弹和取消，并保留键盘入口。"]
    ]],
    ["排版与视觉", [
      ["type","字体与数字排版","一列价格的小数位不同，很难比较大小。","对齐小数点，保留精度与符号，同时检查中英文混排和换行。"],
      ["color","颜色与状态","涨跌或禁用状态只能靠颜色区分。","为状态补充形状、方向或文字线索，检查主题切换后的对比度。"],
      ["surfaces","浮层与材质","弹窗、背景和侧栏边界混在一起。","用表面色、描边、阴影和圆角建立层次，保留内容可读性。"],
      ["craft","控件质感","按钮尺寸合适，按下去却没有确认感。","逐项判断按压、边缘、文字和反馈时机，优先处理影响操作的细节。"],
      ["apple","连续交互","面板回弹时，用户必须等动画结束才能再次拖动。","让交互从当前位置接续，保留手势的速度和方向。"],
      ["words","还原设计术语","知道某种布局的样子，却叫不出名字。","给出准确术语和可复现的描述，说明它与相近模式的区别。"]
    ]],
    ["交互动效", [
      ["motion","动效取舍","按钮、弹窗和背景同时动，难以看出变化来自哪里。","判断哪里值得动，确定触发点、属性、曲线和时长。"],
      ["name-it","识别动画做法","只能描述文字像波浪一样依次出现。","把现象拆成触发方式、运动属性、间隔和结束状态。"],
      ["choreograph","编排多项动作","工具栏逐项等待，最后一项迟迟不可用。","让相邻动作适当重叠，并检查何时能执行第一个有效操作。"],
      ["interrupt","可打断动画","抽屉打开一半就关闭，先跳到终点再往回走。","从当前帧反向运动，连续点击后停在最后一次指定的状态。"],
      ["quiet","减少干扰","每次切换筛选都要等整页动画结束。","删去拖慢操作的运动，保留必要的状态变化和确认反馈。"],
      ["lapse","慢放与逐帧检查","正常速度下只能感觉弹层停顿了一下。","放慢并逐帧定位突跳、停顿或错误的对齐时刻。"]
    ]],
    ["动画与图形", [
      ["review-motion","审查动效变更","改完弹窗后，打开和关闭的节奏不一致。","对照代码变更检查目的、曲线、时长和中断行为，列出具体问题。"],
      ["find-motion","寻找动效机会","不确定哪些状态变化需要过渡。","指出可以解释因果或位置变化的节点，并注明应保持静止的地方。"],
      ["improve-motion","梳理整页动画","不同区域各自使用一套动效参数。","盘点动效及触发条件，按影响范围和验证成本排出调整顺序。"],
      ["motion-perf","排查动画卡顿","侧栏一展开，列表滚动就变慢。","测量掉帧和布局、绘制开销，定位最值得先修的属性。"],
      ["effects","实现视觉效果","波形加上辉光后，邻近峰值糊在一起。","比较可用的绘制方式，保留信号细节并检查渲染成本和降级效果。"],
      ["native-motion","原生应用动效","网页里的过渡不能直接套用到已有原生应用。","按项目现有运行时实现状态切换，检查中断和减少动态效果的行为。"]
    ]],
    ["验证与交付", [
      ["break","极端内容测试","长文件名挤走下载入口，空列表又没有出口。","用长文本、空值和密集数据复现问题，逐个给出修复与恢复检查。"],
      ["measure","浏览器实测","截图看不出按钮能否点中，或 Tab 能否走完整个流程。","在本地页面检查命中、焦点、裁切和对比度，给出元素和证据。"],
      ["shift","定位布局位移","价格进位或摘要加载时，按钮从指针下面移走。","找出引起移动的内容并预留空间，比较操作目标前后的位置。"],
      ["perf","排查页面性能","首屏等待很久，第一次操作也有延迟。","从加载和响应数据定位关键资源，按用户影响安排优化。"],
      ["mobile","可视区域与键盘","输入时保存按钮被软键盘挡住。","按可见高度布局，检查输入、收起键盘和恢复滚动的位置。"],
      ["ship-check","上线前检查","正常路径可用，失败、空结果和键盘路径仍未验证。","汇总已测结果、未覆盖状态和阻塞问题，明确哪些需要人工判断。"]
    ]],
    ["方向与产品", [
      ["ask","按问题找命令","知道哪里不对，却不熟悉命令名称。","根据问题定位一条命令和下一步做法，有歧义时再区分目标。"],
      ["product","梳理任务路径","用户要跨过多个确认步骤才能完成操作。","核对每一步的目的和代价，识别多余步骤与必须保留的保护。"],
      ["directions","比较设计方向","同一页只有三套换色方案。","用相同内容比较三个层次、密度或交互思路不同的方向。"],
      ["review","界面评审","图表的次要网格比实时曲线更显眼。","按任务优先级标出干扰，给出修改前后和理由，区分判断与实测。"],
      ["spark","寻找新思路","所有候选方案都在重复同一套卡片。","改变一项约束或借鉴另一个领域，提出可验证的新结构。"],
      ["borrow","换一个专业视角","从产品角度看合理的列表，实际扫读很慢。","借用指定实践者的判断原则审视同一问题，并标明推断依据。"]
    ]],
    ["工具与复用", [
      ["eng-words","解释工程术语","输入时连续发请求，不确定该用节流还是防抖。","用触发时序讲清术语，并指出哪个机制能解决当前问题。"],
      ["learn","保存设计偏好","同一个间距或交互错误反复出现。","把已经确认的改法整理成适用范围明确的规则或回归测试。"],
      ["lever","制作调节工具","每改一点动画时长就要编辑代码再刷新。","搭一个小型参数面板，实时比较取值并带回选定参数。"],
      ["template","模板排版","已有标题、图片和发布规格，仍要手工反复调整封面。","按真实内容选择模板和素材位置，检查最长标题、裁切与安全边距。"],
      ["package","展示改动成果","前后两版分散在不同文件里，很难直接比较。","用相同的输入与视角整理对比图或短视频，保留可复现的条件。"],
      ["swift","Swift 组件","离开列表后，旧的异步请求仍在更新视图。","沿用工程现有的状态管理，修复生命周期和取消逻辑，再用项目构建验证。"]
    ]]
  ];
  const items=groups.flatMap(([group,rows])=>rows.map(([name,title,before,after])=>({
    group,name,title,before,after,href:"#commands/"+name,invoke:"/design-pipeline:"+name,
    requests:CommandRequests[name], demos:Frontend.search.filter(demo=>demo.command===name)
  })));
  const index=new Map(items.map(item=>[item.href.slice(1),item]));
  const search=items.map(item=>{
    const exact=[item.invoke,item.name,...item.requests.flatMap(([id])=>[id,"/"+id])];
    return {href:item.href,tag:"命令",title:item.title,description:item.invoke,exact,
      terms:[...exact,item.before,item.after,item.group,...item.requests.map(([,query])=>query)]};
  });
  function render(view,hash,esc) {
    const entry=index.get(hash);
    if(!entry){
      view.innerHTML=`<div class="command-page"><a class="cm-back" href="#">← 前端能力</a>
        <h1>全部命令 <span class="c">${items.length}</span></h1><p class="lead">按要解决的问题选择命令，查看预期结果和可复制的需求。</p>
        ${groups.map(([name])=>`<section><h2>${name}</h2><div class="cm-list">${items.filter(item=>item.group===name).map(item=>
          `<a href="${item.href}"><b>${item.title}</b><code>${item.name}</code></a>`).join("")}</div></section>`).join("")}</div>`;
      return;
    }
    view.innerHTML=`<div class="command-page">
      <a class="cm-back" href="#commands">← 全部命令</a>
      <h1>${entry.title}</h1>
      <div class="cm-action"><code>${entry.invoke}</code><button data-copy="${entry.invoke}">复制命令</button></div>
      <section class="cm-pair" aria-label="需求与预期结果">
        <div><b>A · 当前问题</b><p>${entry.before}</p></div>
        <div><b>B · 预期结果</b><p>${entry.after}</p></div>
      </section>
      ${entry.demos.length?`<section><h2>直接看效果</h2><div class="cm-demos">${entry.demos.map(demo=>
        `<a href="${demo.href}">${demo.title} ↗</a>`).join("")}</div></section>`:""}
      <section><h2>可以这样说</h2>${entry.requests.map(([id,query])=>
        `<div class="cm-action" data-topic="${esc(id)}"><span>${esc(query)}</span><button data-copy="${entry.invoke} ${esc(query)}">复制指令</button></div>`).join("")}</section>
      </div>`;
  }
  return {has:hash=>hash==="commands"||index.has(hash),search,render};
})();

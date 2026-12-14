// Frontend command examples in the static guide. All inputs stay in this page.
const Frontend = (() => {
  "use strict";
  const groups = [
    ["组件开发", [
      ["market", "新建组件", "build", "把报价列表做成可点选的盘口", "用同一份报价显示买卖深度，点任意一档就把价格填到限价框。", "只有数字，需要手动输入限价。", "条形长度表示挂单量，点价格即可回填。", "选择下一档", "order book 量化 新组件 买卖盘"],
      ["sort", "扩展现有组件", "components", "让现有表格支持排序", "沿用行情表的列和行事件，给成交量列加排序，保留默认顺序。", "行情表只能按原顺序浏览。", "切换排序时，代码和价格随整行移动。", "切换排序", "component-design 复用 新功能 加属性"],
      ["retry", "补齐异常状态", "components", "让列表加载失败后能原地恢复", "保留上一次的行情和当前筛选，更新失败时给出重试入口。", "更新失败，原有内容一起消失。", "旧数据明确标为上次结果，筛选保留。", "重试更新", "空状态 错误 恢复 筛选"],
      ["swipe", "拖拽归档", "gestures", "向右拖动提醒，轻甩就归档", "让提醒卡片跟手拖动，按松手时的速度和距离决定归档或回位，保留撤销。", "只看距离，快速轻甩后仍然弹回。", "短而快的右甩也能归档，慢拖一小段会回位。", "快速右甩", "拖动 手势 速度 swipe flick gestures 归档 撤销"]
    ]],
    ["布局稳定", [
      ["live-values", "数字进位", "shift", "让价格旁的操作保持原位", "价格从 99.99 涨到 100.00 时，让旁边的提醒按钮留在原处。", "数字多一位，旁边的目标就移动。", "按显示范围留足宽度，进位也能点中。", "切换报价", "价格跳动 数字变宽 fix-layout-shift"],
      ["loading", "异步加载", "shift", "让晚到的内容不挤走主操作", "给订单摘要留好位置，详情出现时保持确认按钮的纵坐标。", "摘要插入后，确认按钮向下移动。", "摘要填入预留位置，确认按钮保持原位。", "重新加载", "刷新 位移 CLS 骨架屏"],
      ["long-content", "长文本", "break", "长文件名也能留下操作入口", "用超长文件名检查附件行，保留文件后缀和右侧的下载入口。", "名称占完可用宽度，下载入口被挤出去。", "只收窄文件名，后缀和下载入口都保留。", "切换文件名", "break-ui 压测 溢出 截断"]
    ]],
    ["表单与搜索", [
      ["ime-commit", "输入法选字", "forms", "选词回车和发送回车分开处理", "中文输入法选词时先保留草稿，用户再次按回车才发送消息。", "第一次回车就把消息发出去了。", "选词只更新草稿，第二次回车才发送。", "回车选词", "输入法 拼音 候选词 IME composing 中文"],
      ["submit-once", "重复提交", "forms", "一次提交只处理一次", "让按钮和回车共用提交状态，慢请求期间连续触发也只保存一次。", "两次触发各发起一次保存。", "进行中的请求会挡住重复触发。", "连续提交两次", "双击 防重复 按钮 付款 表单"],
      ["latest-result", "搜索乱序", "forms", "只显示最后一次搜索的结果", "快速切换城市时，即使旧请求最后返回，也保留当前城市的结果。", "先发的请求晚到，覆盖了新结果。", "只有当前查询能更新列表。", "快速搜索两次", "旧结果 异步 竞态 过期 stale response"],
      ["confirm-copy", "确认文案", "copy", "把确认按钮文字写清楚", "把含糊的按钮文字改成具体操作，说明从自选移除的对象，保留撤销。", "“确定”没有告诉你接下来会发生什么。", "按钮写明移除对象，操作后可以撤销。", "切换标的", "按钮文字 文案 取消 移除 确定 unslop-writing"]
    ]],
    ["信息层次", [
      ["decimal-alignment", "数字排版", "type", "把一列金额的小数点对齐", "对齐报价的小数点，保留每个价格原有的精度和符号。", "只对齐右边缘，整数位忽左忽右。", "以小数点为基准，金额可以逐行比较。", "切换数据", "小数点 金额 数字 对齐 typography"],
      ["first-read", "图表层次", "review", "让实时曲线先被看见", "减弱次级网格和历史线，让最新值一眼可见，保留估读刻度。", "网格与曲线一样抢眼，难以跟住走势。", "保留主刻度，把亮度留给价格和落点。", "切换走势", "示波器 视觉层次 主次 曲线 网格 折线图"],
      ["color", "状态辨认", "color", "去掉颜色也能分清涨跌", "在涨跌色之外补上方向和正负号，保留原来的数值精度。", "只有红绿两种颜色在表达方向。", "符号和方向在灰度下仍然可读。", "切换灰度", "色弱 色盲 红绿 配色 涨跌"],
      ["nested-radius", "嵌套圆角", "surfaces", "让内外圆角保持同心", "调整卡片内边距时，让内层圆角随间距改变，保留清楚的浮层边界。", "内外使用相同半径，角落的空隙越来越大。", "内半径等于外半径减去间距，边缘保持等宽。", "切换间距", "圆角 半径 内边距 边界 材质 surfaces radius"]
    ]],
    ["交互动效", [
      ["popup-origin", "菜单展开", "polish", "让菜单从触发位置展开", "菜单向上翻转时，从靠近按钮的边缘展开，缩短等待。", "从中心放大，菜单和按钮短暂分离。", "贴着触发器展开，操作来源清楚。", "重播", "popup-origin motion animate 动画 缩放 弹出方向 过渡"],
      ["interrupt", "中途反向", "interrupt", "抽屉开到一半就能反向关闭", "打开一半就收起，再立刻打开，沿用当前位置继续运动。", "反向时先跳到终点，再开始收起。", "从当前进度反向，重新打开时也连续。", "重播", "interrupt-ui 打断 中断 侧栏 闪跳 动效"],
      ["stagger", "多元素编排", "choreograph", "让工具栏上的动作衔接起来", "让操作项稍微错开出现，避免等上一项完全结束才显示下一项。", "每项都要等上一项完全出现。", "相邻动作重叠，整组操作更早可见。", "重播", "依次出现 动画 动效 错峰 交错"],
      ["dialog-motion", "弹窗入场", "motion", "让详情弹窗的过渡动画更快", "给报价详情加动画，从接近原尺寸开始，快速出现再缓缓停下。", "从很小的尺寸开始加速，内容很晚才看清。", "从接近原尺寸开始减速，很快就能读到数字。", "重播", "弹窗 曲线 缓动 时间 动效 animate dialog"]
    ]],
    ["操作反馈", [
      ["neighbor-targets", "触控范围", "touch", "扩大图标的有效点击范围", "保留图标大小，扩大点击区域，同时避开相邻按钮。", "手指稍偏就落在目标外。", "图标不变大，周围留白也能接收点击。", "移动触点", "误触 热区 点错 无障碍 手指"],
      ["keyboard-occlusion", "键盘避让", "mobile", "键盘弹出后仍能提交", "按手机可见高度安排底栏，让输入框和保存按钮一起露出来。", "固定底栏被软键盘遮住。", "操作跟随可见区域，输入后可以直接保存。", "切换模拟键盘", "软键盘 手机 挡住 移动端 安全区"],
      ["toast", "通知更新", "toast", "一次操作只更新一条通知", "让上传进度和完成提示共用一条通知，避免重复堆叠。", "每个阶段都留下一条通知。", "同一条通知就地更新，保留最终结果。", "模拟上传", "Sonner 上传 消息堆叠 成功提示"],
      ["key-repeat", "方向键导航", "quiet", "去掉动画，让高亮跟上方向键", "连续按方向键切换行情时，去掉动画，让选中行立即跟上按键。", "选中的行已经变了，高亮还停在上一行。", "按键与高亮同步，快速反向也能跟上。", "连按三次 ↓", "方向键 高亮 键盘 连按 延迟 减少动效 remove-animations"]
    ]]
  ];
  const examples = groups.flatMap(([name, rows], group) => rows.map(([id, label, command, title, prompt, before, after, action, keywords]) => ({
    id, group, name, label, command, title, prompt, before, after, action, keywords,
    href: '#frontend/' + id, invoke: '/design-pipeline:' + command
  })));
  const search = examples.map(item => ({
    href: item.href, title: item.title, description: item.prompt, tag: '前端', command: item.command,
    terms: [item.id, item.name, item.label, item.invoke, item.command, ...item.keywords.split(' ')]
  }));
  const find = hash => examples.find(row => row.href === '#' + hash);
  const link = (item, title, current) => `<a href="${item.href}"${current ? ' aria-current="page"' : ''}>${title}</a>`;
  const install = '/plugin marketplace add XartLab/design-pipeline&#10;/plugin install design-pipeline@design-pipeline';
  let dispose;
  function stop() {
    dispose?.();
    dispose = undefined;
  }
  function show(root, hash) {
    const item = find(hash) || examples[0];
    const previous = root.querySelector('[aria-current]');
    const clicked = root.contains(document.activeElement) && document.activeElement.closest('a');
    const motion = ['popup-origin', 'interrupt', 'stagger', 'dialog-motion'].includes(item.id);
    stop();
    document.title = item.title + ' · Design Pipeline';
    root.innerHTML = `
      <header class="ab-head">
        <div><span class="eyebrow">design-pipeline · ${examples.length} 个 A/B 对比</span><h1>前端 Skill 能做什么？</h1></div>
        <div class="ab-links"><a href="#commands">全部命令</a><button class="ab-install" data-copy="${install}">复制安装命令</button></div>
      </header>
      <nav class="ab-groups" aria-label="前端能力">
        ${groups.map(([name], i) => link(examples.find(e => e.group === i), name, item.group === i)).join('')}
      </nav>
      <section class="ab-card" data-example="${item.id}" aria-labelledby="ab-title">
        <nav class="ab-cases" aria-label="${item.name}场景">
          ${examples.filter(e => e.group === item.group).map(e => link(e, e.label, e === item)).join('')}
        </nav>
        <div class="ab-intro">
          <h2 id="ab-title">${item.title}</h2>
          <div class="ab-controls">
            <button class="ab-trigger" type="button">${item.action}</button>
            ${motion?'<button class="ab-pause" type="button">暂停</button><button class="ab-slow" type="button" aria-pressed="false">0.25× 慢放</button>':''}
            <span class="ab-live" role="status"></span>
          </div>
          <div class="ab-request"><span><a href="#commands/${item.command}"><code>${item.invoke}</code></a> ${item.prompt}</span>
          <button data-copy="${item.invoke} ${item.prompt}" aria-label="复制这条指令">复制指令</button></div>
        </div>
        <div class="ab-pair">
          ${[item.before, item.after].map((caption, i) => `<section class="ab-half ${i?'after':'before'}" aria-label="${i?'B 改动后':'A 改动前'}">
            <div class="ab-label"><b>${i?'B':'A'}</b> ${i?'改动后':'改动前'}<span class="ab-reading"></span></div>
            <div class="ab-stage"></div><p class="ab-caption">${caption}</p>
          </section>`).join('')}
        </div>
      </section>`;
    dispose = Comparisons.mount(root, item);
    if (clicked) {
      const scope = clicked.closest('.ab-groups') ? '.ab-groups' : '.ab-cases';
      root.querySelector(scope + ' [aria-current]').focus({ preventScroll: true });
    } else if (previous) {
      root.querySelector('h1').tabIndex = -1;
      root.querySelector('h1').focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }
  return { search, has: hash => Boolean(find(hash)), show, stop };
})();

// Generated from commands.json and command-routes.json by scripts/build-commands.cjs.
const OriginalSkills = "https://github.com/emilkowalski/skills/blob/82d613b20ae1ef6e8c1951232d8f8edabf784f95/skills/";
const InterfaceSkills = "https://github.com/jakubkrehel/skills/blob/f8457b0f6c786ae1342d20ecd85ef8e332d652a2/skills/";
const InterfaceOriginals = {"motion":["better-motion"],"break":["break"],"review":["better-interface"],"type":["better-typography"],"color":["better-colors"],"surfaces":["better-ui"],"touch":["better-accessibility"],"prototype":["variant"],"copy":["better-writing"],"states":["state-machine"],"from-design":["build-design"],"layout":["better-layout"],"review-change":["interface-review"],"viewports":["viewport-audit"],"explain":["explain-interface"]};
const CommandRequests = {
  "directions": [
    [
      "compare-directions",
      "给同一份商品详情做三个风格方案",
      "local"
    ]
  ],
  "name-it": [
    [
      "animation-vocabulary",
      "这种文字依次出现的动画术语是什么",
      "public",
      "sequencing--timing--coordinating-multiple-elements-or-moments"
    ]
  ],
  "effects": [
    [
      "effect-budget",
      "给波形加一层辉光，保留细线细节",
      "local"
    ]
  ],
  "build": [
    [
      "single-change",
      "新建一个可选择的组件",
      "local"
    ],
    [
      "selection-binding",
      "把盘口点选的价格填回限价框",
      "local"
    ]
  ],
  "motion": [
    [
      "animate",
      "这个图标要加动画吗",
      "public",
      "1-should-this-animate-at-all"
    ],
    [
      "better-motion",
      "图标切换的时长和缩放该取什么值",
      "bundled"
    ]
  ],
  "template": [
    [
      "template-content",
      "用已有模板做一张发布封面",
      "local"
    ]
  ],
  "break": [
    [
      "break-ui",
      "超长地址会把表格撑爆吗",
      "public",
      "phase-2--build-the-worst-case"
    ],
    [
      "break",
      "把组件会遇到的每种场景都摆到一页上",
      "bundled"
    ]
  ],
  "measure": [
    [
      "measure-interaction",
      "在浏览器实测键盘导航是否能走完整个流程",
      "local"
    ]
  ],
  "review": [
    [
      "ui-review",
      "帮我评审界面，看看哪个操作最难找",
      "inferred"
    ],
    [
      "unslop-design",
      "整页都是一样的卡片，太像模板了",
      "inferred"
    ],
    [
      "first-read",
      "报价图的网格抢眼，实时线反而看不见",
      "local"
    ],
    [
      "better-interface",
      "把整个界面按各个方面过一遍并排出优先级",
      "bundled"
    ]
  ],
  "repair": [
    [
      "repair-frontend",
      "修前端时保留原来的数据和事件",
      "local"
    ]
  ],
  "learn": [
    [
      "learn-taste",
      "把这次纠正变成一条以后能用的规则",
      "public",
      "phase-3-generalize-and-find-the-why"
    ],
    [
      "writing-skills",
      "把这条按钮规则写成技能",
      "inferred"
    ]
  ],
  "interrupt": [
    [
      "interrupt-ui",
      "侧栏打开一半就关闭会跳回起点",
      "public",
      "3-fix-the-cause"
    ]
  ],
  "shift": [
    [
      "fix-layout-shift",
      "图片还没载入时别把下面的按钮挤走",
      "public",
      "phase-5--fix"
    ],
    [
      "live-values",
      "盘口价格变成三位数时按钮偏了",
      "local"
    ]
  ],
  "review-motion": [
    [
      "review-animations",
      "检查动画修改有没有引入闪跳",
      "public",
      "the-ten-non-negotiable-standards"
    ]
  ],
  "find-motion": [
    [
      "find-animation-opportunities",
      "哪些地方值得加动画",
      "public",
      "the-gate"
    ]
  ],
  "improve-motion": [
    [
      "improve-animations",
      "帮我盘点全站动效，按影响排个顺序",
      "public",
      "phase-3--vet-prioritize-confirm"
    ]
  ],
  "quiet": [
    [
      "remove-animations",
      "每次操作都要等，能关掉动画吗",
      "public",
      "the-gate"
    ]
  ],
  "choreograph": [
    [
      "choreograph",
      "新建工作区的欢迎页里，标题和操作项应该怎样错开出现？",
      "public",
      "overlap-the-stagger"
    ]
  ],
  "gestures": [
    [
      "gestures",
      "下拉刷新时拖动不跟手",
      "public",
      "track-phase-rules"
    ]
  ],
  "motion-perf": [
    [
      "animation-performance",
      "打开侧栏时动画卡顿",
      "public",
      "the-symptom-table"
    ]
  ],
  "lapse": [
    [
      "ask-lapse",
      "放慢这段展开过程，看看哪一帧不对",
      "inferred"
    ]
  ],
  "native-motion": [
    [
      "animate-expo",
      "用现有 Expo 工程调整原生动画",
      "public",
      "6-keep-it-off-the-js-thread"
    ]
  ],
  "toast": [
    [
      "ask-sonner",
      "保存和重试的成功提示叠在了一起",
      "public",
      "picking-the-right-call"
    ]
  ],
  "foundations": [
    [
      "design-foundations",
      "这个页面第一眼找不到主操作",
      "inferred"
    ],
    [
      "token-drift",
      "排查偏离设计系统的硬编码颜色",
      "local"
    ]
  ],
  "type": [
    [
      "typography",
      "中英文混排时行距太挤",
      "inferred"
    ],
    [
      "decimal-alignment",
      "报价的小数点没有对齐",
      "local"
    ],
    [
      "better-typography",
      "检查正文的换行和标点，还有数字用的字体特性",
      "bundled"
    ]
  ],
  "color": [
    [
      "color",
      "涨跌只靠红绿，怎么让人分得清",
      "inferred"
    ],
    [
      "disabled-state",
      "按钮禁用和启用时看不出区别",
      "local"
    ],
    [
      "better-colors",
      "生成一套语义色板并给 token 命名",
      "bundled"
    ]
  ],
  "surfaces": [
    [
      "surfaces",
      "弹窗和背景糊在一起",
      "inferred"
    ],
    [
      "better-ui",
      "嵌套圆角和图标的光学对齐取什么值",
      "bundled"
    ]
  ],
  "components": [
    [
      "component-design",
      "给现有组件加个属性还是拆一个新组件",
      "inferred"
    ],
    [
      "table-sort",
      "给现有表格加成交量排序，别弄丢选中行",
      "local"
    ],
    [
      "refresh-retry",
      "行情刷新失败后保留旧数据，允许重试",
      "local"
    ]
  ],
  "words": [
    [
      "design-vocabulary",
      "这种布局叫什么",
      "inferred"
    ]
  ],
  "apple": [
    [
      "apple-design",
      "想要苹果那种拖到一半能接住的感觉",
      "public",
      "3-interruptibility--the-single-most-important-principle"
    ]
  ],
  "craft": [
    [
      "emil-design-eng",
      "按钮的按压手感有点迟钝，能调整一下吗？",
      "public",
      "buttons-must-feel-responsive"
    ]
  ],
  "polish": [
    [
      "ui-polish",
      "微调间距，让这组控件的边缘更整齐",
      "inferred"
    ],
    [
      "interaction-details",
      "按下保存没有反馈",
      "inferred"
    ],
    [
      "hover-stability",
      "鼠标移上去就闪，指针没动也会反复触发",
      "local"
    ],
    [
      "popup-origin",
      "菜单靠近屏幕边缘时弹出方向不对",
      "local"
    ]
  ],
  "forms": [
    [
      "forms-and-inputs",
      "提交失败后刚填的内容都丢了",
      "inferred"
    ],
    [
      "ime-commit",
      "输入法选字时按回车把消息发出去了",
      "local"
    ],
    [
      "submit-once",
      "连按两次下单出现重复提交",
      "local"
    ],
    [
      "latest-result",
      "搜索框清空了，旧结果又回来了",
      "local"
    ]
  ],
  "touch": [
    [
      "touch-and-accessibility",
      "按 Tab 时看不清焦点在哪里",
      "inferred"
    ],
    [
      "focus-return",
      "弹窗关闭后焦点没有回到原来的按钮",
      "local"
    ],
    [
      "neighbor-targets",
      "两个相邻操作很容易误触",
      "local"
    ],
    [
      "better-accessibility",
      "按 WCAG 检查读屏播报和可访问名称",
      "bundled"
    ]
  ],
  "mobile": [
    [
      "mobile-native",
      "手机网页底部超出了安全区",
      "public",
      "7-content-stops-at-the-notch"
    ],
    [
      "keyboard-occlusion",
      "手机软键盘挡住提交按钮",
      "local"
    ]
  ],
  "perf": [
    [
      "performance",
      "首屏加载很慢，先找出原因",
      "inferred"
    ]
  ],
  "eng-words": [
    [
      "engineering-vocabulary",
      "搜索时该用防抖还是节流",
      "inferred"
    ]
  ],
  "ask": [
    [
      "ask-emil",
      "这种情况不知道用哪个技能",
      "public",
      "common-situations"
    ]
  ],
  "pick-library": [
    [
      "pick-ui-library",
      "做命令面板用什么库合适",
      "public",
      "ui-components--primitives"
    ]
  ],
  "research": [
    [
      "ui-research",
      "做命令面板之前先看看别人怎么做",
      "public",
      "2-pick-4-to-6-references"
    ]
  ],
  "prototype": [
    [
      "prototype",
      "想并排比较两版菜单",
      "public",
      "phase-4--build-the-picker-harness"
    ],
    [
      "variant",
      "给这个筛选栏做三个变体让我挑",
      "bundled"
    ]
  ],
  "copy": [
    [
      "unslop-writing",
      "确认删除的按钮文字能再直白一点吗",
      "inferred"
    ],
    [
      "better-writing",
      "把空状态文案写清下一步怎么做",
      "bundled"
    ]
  ],
  "ship-check": [
    [
      "prep-for-prod",
      "上线前检查一遍下单流程",
      "inferred"
    ]
  ],
  "package": [
    [
      "package-my-work",
      "用同一组数据做个前后对比视频",
      "inferred"
    ]
  ],
  "product": [
    [
      "product-thinking",
      "这个额外的确认步骤有必要吗",
      "inferred"
    ]
  ],
  "spark": [
    [
      "get-creative",
      "卡住了，能不能换个思路",
      "inferred"
    ]
  ],
  "lever": [
    [
      "build-a-tool",
      "做个调节面板让我拖着调时长",
      "inferred"
    ]
  ],
  "borrow": [
    [
      "borrow-a-brain",
      "用排版师的视角看看这个列表",
      "inferred"
    ]
  ],
  "swift": [
    [
      "write-swift",
      "修一下 SwiftUI 列表的状态更新",
      "public",
      "6-concurrency-in-swiftui"
    ]
  ],
  "states": [
    [
      "state-machine",
      "把这张卡片的每个状态都渲染到一页上",
      "bundled"
    ]
  ],
  "from-design": [
    [
      "build-design",
      "按这张设计稿把定价页做出来",
      "bundled"
    ]
  ],
  "layout": [
    [
      "better-layout",
      "把设置页里相关的字段分组并排整齐",
      "bundled"
    ]
  ],
  "review-change": [
    [
      "interface-review",
      "审查这个分支有没有引入界面问题",
      "bundled"
    ]
  ],
  "viewports": [
    [
      "viewport-audit",
      "把每个页面在各个宽度下都检查一遍",
      "bundled"
    ]
  ],
  "explain": [
    [
      "explain-interface",
      "这个网站的渐变背景是怎么做出来的",
      "bundled"
    ]
  ]
};

# Relay Terminal：工业场站运行终端组件库与模板

一套“工业场站终端”语法的组件库和三页模板：一条贯通的左线，当前导航项是一块出血到屏幕左缘的荧光色块，标题右对齐、带 `//` 栏目行与 `[ ]`，中性深底上一行一行的设备状态，拉丁展示字与关键读数都是构建时画成的路径。单一主题（Field terminal），390 宽手机可用。

![运行中心](readme/console.jpg)

示例内容是原创虚构机构：北嶂矿务联合体 · 第七中继站（BEIZHANG MINING CONSORTIUM · RELAY 07），管运输机组、输电和矿石吞吐。语法取自风格包 `arknights-endfield` 那次测量里的 24 张界面截图，只带走了数字和规则，见 [GRAMMAR.md](GRAMMAR.md)。借语法，不借素材。

## 打开

```bash
cd examples/arknights-endfield-ui-kit
python3 -m http.server 8840      # 或任何静态服务器
# 浏览器打开 http://127.0.0.1:8840/templates/index.html
```

也可以直接双击 `templates/*.html`。运行中心的“接管 H-03”打开确认对话框，确认后右下角出提示；H-01 的读数每 4 秒变一次，演示“数值变化”这一类动效。

## 里面有什么

| 路径 | 内容 |
| --- | --- |
| `GRAMMAR.md` | 量出来的语法：整屏构图、颜色、字、状态与数字、改动与理由、动效（待测） |
| `DESIGN.md` / `MOTION.md` | Google 格式的设计基础与动效基础（front matter 由 `design-system design-md-tokens` 生成） |
| `design-system/` | design-system 包：`tokens.json`、使用规则 `README.md`、20 个组件（各有 README 与预览）、封面、共用的 `components/bundle.css` |
| `templates/` | 运行中心 `console.html`、委托面板 `tasks.html`、机组档案 `dossier.html`、一览页 `index.html`；`kit.js` 是全部交互，`pages.css` 只管排版 |
| `art-tasks/` | 每个美术位一份出图任务单、`tasks.json` 和合成层序 `layers.json` |
| `build/` | 生成器：页面、预览和 `templates/tokens.css` 都由它从同一份组件标记生成 |

![委托面板](readme/tasks.jpg)

## 改它

- 颜色、字号、间距只改 `design-system/tokens.json`，然后 `node examples/arknights-endfield-ui-kit/build/build.cjs` 重新生成 `templates/tokens.css`，再把 `design-system design-md-tokens` 的输出替换进 `DESIGN.md` 的 front matter。
- 组件样式改 `design-system/components/bundle.css`（页面与预览共用）；组件标记改 `build/parts.cjs`，页面结构改 `build/pages.cjs`，文案改 `build/data.cjs`，改完跑生成器。不要直接改生成出来的 `templates/*.html` 和 `preview.html`，`build.cjs --check` 会报出来。
- 拉丁展示字用模板库的 `lettering.cjs`，关键读数用 `inter-extrabold` 字面，都在 `build/parts.cjs` 里构建时变成路径；字面画不了的字符换成 `lettering.cjs` 能画的，或改用正文字。
- 美术位：按 `art-tasks/` 的任务单出图，再把 `.bz-slot` 换成同宽高比的 `<img>`；设备与场景不要用代码画。

## 检查

```bash
node skill/scripts/designer-pipeline.cjs design-system check --project-root examples/arknights-endfield-ui-kit
node skill/scripts/designer-pipeline.cjs foundation check --kind all --project-root examples/arknights-endfield-ui-kit
node skill/scripts/designer-pipeline.cjs template check examples/arknights-endfield-ui-kit/templates/console.html --browser --size 1920x1200
node skill/scripts/designer-pipeline.cjs template check examples/arknights-endfield-ui-kit/templates/console.html --browser --size 390x3200
```

页面在根上声明了颜色角色（`data-hue-brand` 等），浏览器检查会量强调色与状态色的面积。结构与约束通过，不等于视觉验收；视觉由主人看图决定。

![机组档案](readme/dossier.jpg)

# PV 短段复刻与 skill 指导验证

2026-10-07，用户提供 PV 并要求“复刻测试 优化我们的这个skiil”。本轮选择原片 14.5–18.5 秒的冠形、阶梯与上方矩形接入作为可审阅制作单元；没有完成整片复刻，也没有测试另一个制作模型是否会遵循新指导。

## 输入与制作证据

- 原片 SHA-256：`aa6132807e22c8d80efeffb35ad231211b169b39c1330eaa344d81f0ab643ee0`。全片分析 400 帧受预算限制，其待评状态保留。
- 局部选段 120 帧、30 fps、4 秒；局部时间加 14.5 秒映射原片。观察了全部有序源帧、全部输出接触表，并检查相同时间的源帧与输出。局部报告没有替换整片报告。
- 复用现有影片入口、storyboard、reference evidence、GSAP 和 pose-to-pose；输出是可编辑 SVG 几何与时间线，没有把原片像素作为复刻画面。
- 纠正了固定两个矩形的初始解释、冷启动零秒状态缺失、上方面板边缘拟合和源 PTS 舍入导致的一帧接入偏差。旧输出、失败检查和修正结果均保留。
- 独立验证脚本第一次返回 GSAP Timeline 对象，浏览器序列化超时；改为不返回动画对象后验证通过。这是本地验证脚本问题，没有修改产品浏览器工具或放宽检查。

## 最小产品改动

`skill/scripts/workflows/film.cjs` 的既有 BUILD 行动及 `animation-thinking.md`、`workflow-film.md` 增补：整体影响、依赖及返工成本排序；关键取证前记录预期、反证与失败回到哪一步；重要或重复失败用真实输入和输出复核解释；修正单元回到连续上下文。细任务、内部验证和用户校对分别处理。

沿用原反馈入口记录 `dpf-c0d9f29c87440f47`，分类 documentation-gap。没有新增 gate、schema、跟踪器、依赖或测量工具产品能力。本次修改在仓库源码中，未替换宿主已安装 skill。

## Component Conformance 与运行检查

| 检查 | 结果 |
| --- | --- |
| 既有 workflow 回归 | 36 pass / 0 fail |
| 完整 `npm test` | 942 repository tests + 12 installed public CLI smoke，全部通过；两项 browser adapter self-test 通过，退出 0 |
| 严格 OpenSpec | 44 pass / 0 fail |
| HyperFrames composition check | 0 errors；冠形同时平移和旋转产生 rotation-pivot-drift 警告，保留 |
| 既有 film check | storyboard、timeline、render、composition 通过；构图警告保留 |
| 独立浏览器验证 | 120 帧，零秒及接入点反向定位一致；实际播放从 1 到 1.499 秒，无运行错误 |
| Git diff whitespace | 通过 |

前景阈值交并比平均 0.96348，最差在局部 1.3667 秒（原片约 15.8667 秒），全图 0.92682、下部 0.78555。此统计仅定位差距，不能证明形态身份、运动原因、创意效果或精确复刻。

## Visual Acceptance

Agent 观察：动作和上方矩形的主要位置关系已经复现；冠形仍比原片尖锐，接入点的阶梯短竖线有遗漏，面板边缘与原片压缩/抗锯齿边缘也有差别。尚不能声称精确复刻。旋转漂移警告不能单凭检查名就改成原地旋转；参考里同时存在位移和翻转。

用户已收到当前 4 秒左右对照的校对请求，尚无接受或拒绝结果。该状态保持 pending。声音未复刻；原视频原速观看与听音未完成。浏览器拒绝 file 协议后没有绕过限制。

## 本地审阅与复现

证据位于 Git 忽略的 `.design-pipeline/pv-linear-20261007/`，没有把私有原片加入发布包。

- `study-v1/comparison-v1.mp4`：左参考、右当前复刻，4 秒无声。
- `study-v1/index.html` 与 `out.mp4`：可编辑作品和渲染结果。
- `study-v1/reference.md`、`reference-evidence.json`：观察、时间映射、反证及 pending 状态。
- `study-v1/independent-check-v1.json`：当前输入/输出摘要、逐帧结果与运行验证。
- `verify.cjs`：从仓库根目录运行 `node .design-pipeline/pv-linear-20261007/verify.cjs`，复查当前作品的播放、反向定位与逐帧诊断。
- `repository-qa-v1.log`、`specs-check-v1.log`、`workflow-check-v1.log`：工程检查；旧失败日志和 history 保留。

未提交、推送或发布；旧徽章实验、已有服务、用户流程草案及原 README 改动保留。下一步由当前视觉差距决定，不能把局部运行通过推广为整片或其他模型能力通过。

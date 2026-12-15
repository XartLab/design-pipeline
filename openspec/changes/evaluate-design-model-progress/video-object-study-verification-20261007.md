# 120 帧对象、对应点与矢量轮廓试验

当前拒绝（2026-10-07）：用户明确“Blender 跟踪在第 23／25 帧全部丢点 这个肯定pass”。本次 Blender 原生 LocRotScale/Affine 二维点跟踪路线已拒绝，退出当前推荐/制作，不调参或重跑。既有 recorder 记录 `dpf-377b82f01da85b61`（quality-gap/source=user），本地 [反馈记录](../../../.design-pipeline/pv-linear-20261007/blender-tracking-study-v1/feedback-record.json)保留原话、实际失败与摘要；原 `result.json` SHA-256 `74fb79f337cf4e64fde9d1b88ed6b391b54e1f2f810e63f66382f8421c22ceac`、`verification.json` `bf154ccd90a3b5b70de5ff8bc3eef9d4fc8c46467180c312e0cb1959e6a710d4`保持。后文原生执行/来源检查仅是历史事实，不抵消本次拒绝；决定仅针对已测试的跟踪路线，Blender 建模/渲染用途、Potrace pending、SAM 2 pending、SAM 3.1 延期与 EXR 存储接受边界保持。

选择纠正（2026-10-07）：用户明确“我知道 不一定非得用这些”。对象分离、形状还原与运动跟踪是能力目标，已有试验不限定候选集合。原指南已改为按素材与目标产物选择原生或学习方法；平涂几何优先核查可编辑轮廓、中心线及形状与变换/变形联合拟合，未把新候选或运行完成当作能力已解决。

Blender 拒绝接续核验：原 result/verification/LocRotScale/Affine 四项摘要均未改，当前 [严格规格检查](../../../.design-pipeline/pv-linear-20261007/blender-tracking-study-v1/user-rejection-specs-check.log) 46/46、diff 通过。现有“用户拒绝原生工具试验”场景覆盖该决定；没有新规则、试验或模型重跑，本轮也未重复全量 QA。

用户确认（2026-10-07）：“ok现在这块没问题了”。接受范围为当前 OpenEXR 多通道保存与无损读回，绑定下述 120 帧试验及检查页；`openexr-study-v1/result.json` SHA-256 为 `534f6d4e082e9db86b90cfaa359f7c4f9b5ea501abcfd6be2a7fd5e992f3f43d`，`verification.json` 为 `c773b939a163a159123227325bae3274ef5696886aa6e94c220cc97c90d1d685`。对象分离、形状、真实身份与运动跟踪仍待解决；该确认不授予这些结果或整支 PV 的 Visual Acceptance，不改变下述工具拒绝与延期。

新增授权（2026-10-07）：用户明确“我说允许用”，同意采用 OpenEXR 作为可选多通道结果格式。已完成同源 RGB/既有遮罩的无损保存与独立读回，并接入原工具指南；这不是用户接受分割效果或恢复被拒工具。下述 VTracer/TAPNext++ 拒绝、SAM 2 待校对及 SAM 3.1 延期均保持。

当前决定（2026-10-07）：用户查看 VTracer/TAPNext++ 后明确“这俩构建pass掉 没法用”。两项已拒绝，退出当前制作/推荐路线；其 API 调用指导已从 skill 撤下，不继续调参或重跑。下文原生试验与工程通过均是历史事实，不能抵消本次拒绝。对象跟踪和可用矢量重建仍是能力缺口；SAM 2 基线未获视觉接受，SAM 3.1 延期不变。

用户要求减少自写量测、优先对象分离/形状/运动跟踪，并明确“别拿OpenCV 切了”。OpenCV 当前路线已停止；历史轮廓试验保留，不再作为采用方案。首轮使用官方 SAM 2 视频预测器，随后按用户授权对照 TAPNext++ 与 VTracer，工具操作接入原 film REFERENCE 指南，未增加流水线追踪器、门禁、收据格式或打包依赖。

## 重新按素材选方法：原生轮廓与跟踪小样

本轮只在忽略的 `native-shape-study-v1/` 与 `blender-tracking-study-v1/` 做新试验。原 report、120 源 PNG、SAM 2 result、EXR 输出及已有拒绝均未改；继续绑定 report SHA-256 `231bbb9d829f8a7f05e91b0dba4c1f7a44f7352a9301ad837b502a36929b88e7` 与 FFV1 片段 `23496bb7398873c0ac35cb27e9419b054c90f1cfcbc8584ee8eaa47fd8470c29`。研究、可运行性、局部效果与生产/用户接受分开。

- Potrace：官方 1.16 win64 便携包，GPL-2.0-or-later，无模型权重；发布 SHA1 与下载一致，另记本地 SHA-256 `63699f9885b5ed053977fd94452a7bdbb77ee62b77bf28a3f17b2f14b9b9c65d`。第 1/42/61 源帧只做逐像素一致的 RGB PNG→BMP 格式转换；阈值 0.5、反色、显示色与曲线拟合由原生 CLI 完成。预先固定默认轮廓和较小拟合容差两设置，六次合计 0.5004s（仅 native tracing，非整轮时间）。每设置分别 4/5/4 个真实填充 path，无嵌入 image；保留命令、参数、源时间/摘要、输出摘要。它没有恢复开放中心线、原始图层或跨帧身份/动画。根代理查看第 42 帧原尺寸局部与对照页：短竖段保留、冠形圆角与细线比 SAM 2 遮罩贴近源，但单色二值轮廓仍省略源抗锯齿/压缩细节，不量化为通用精度提升。当前指南接入原生默认命令作为一个可选操作，用户 Visual Acceptance pending。[原生轮廓检查页](../../../.design-pipeline/pv-linear-20261007/native-shape-study-v1/review.html)
- AutoTrace：官方 0.31.10 Windows 包仅作预检，原生 `--version` 退出 127，无 SVG。独立提取核对发现随包 `autotrace.exe` 是 GNU libtool 临时 wrapper，指向未随包提供的 `.libs/autotrace.exe`，此外 DLL 还有缺少 `libssp-0.dll` 的依赖问题；不把一个缺 DLL 独断为唯一根因。官方源/包/字符串/文件摘要和真实失败在 `preflight.json`，不运行安装器、不修系统、不重建环境。中心线未运行、不记为通过；master 的较新线宽代码未冒充该发布版。
- Blender：复用本机 4.2.0，官方源码 commit `a51f293548adba0dda086f5771401e8d8ab66227`。后台直接加载实际 120 帧 FFV1；内部 `CLIP_EDITOR` context 仅供官方 `clip.track_markers('EXEC_DEFAULT', sequence=True)`，无 OS/GUI 自动化。复用八个已检查首帧人工点，不读 TAP 预测；预先固定 LocRotScale/Affine 两模式及原生 21px pattern、71px search、KEYFRAME、最低 correlation 0.75。调用分别 0.235s/0.064s，但第 25/23 帧全部八点已 mute/缺失；第 21 帧仍存活的 stairs-3 串到上方重复拐角，第 42 帧对象仍可见而点已全部消失。没有填补后续坐标或继续调参。原生 marker RNA 不暴露实测逐帧 correlation，分数为空，仅记录阈值；120 帧映射、两模式各 120×8 raw rows、坐标转换、缺失状态与十二张 overlay 核验通过。根代理实际查看 1/21/42 帧；不采用本次设置为制作运动。首轮 `tracks.new` 关键字错误日志保留，一处 API 修正后才运行跟踪。[实际跟踪结果](../../../.design-pipeline/pv-linear-20261007/blender-tracking-study-v1/result.json)

其他只读候选审查：[MotionVectorization 论文](https://sxzhang25.github.io/publications/motion-vectorization.html)确实处理动态图形的对象与变换，但固定 [源码 8d9218…](https://github.com/sxzhang25/MotionVectorization-ProgramTransformation/tree/8d921892726a47ca02e29db8774932e7c6fcf2ca)的分割仍使用 cv2 边缘/连通区，原生环境为旧 Ubuntu/Python/Torch，实际 `convert_to_svg.sh` 调用的 `create_svg_dense.py` 还把 PNG 形状嵌入 SVG；因此未运行或宣传为可编辑矢量恢复。[LiveSVG 官方方法](https://levymsn.github.io/LiveSVG/)需要已有 SVG 和生成视频指导，未当作现成 MP4 自动分层工具。[CoTracker3 官方源码](https://github.com/facebookresearch/co-tracker/tree/82e02e8029753ad4ef13cf06be7f4fc5facdda4d)与权重为 CC-BY-NC-4.0，未下载或作为生产推荐。源码方法可以启发选型，论文/演示不替代本片实际试验。

独立只读复核确认 Potrace 原生命令、Blender 原生后台操作和人工首帧点范围，原 report/SAM 2 摘要保持。新指南使用既有 tools/reference-spec 入口，保留 PNG/JSON、既有任务输入输出与失效机制；无新门禁、收据、后台、包装器、安装包依赖或宿主 skill 替换。

两次全量仓库 QA 均在并行工作期间触发工作树 status-byte 守护，退出 1；首轮输出截断，未据此断言只有这一项失败。最终指南的第二轮完整 [QA 日志](../../../.design-pipeline/pv-linear-20261007/method-selection-repository-qa.log)记录回归 955/955、安装包公开 CLI smoke 12/12，唯一 FAIL 为 `QA leaves repository status byte-identical`。守护比较包含全部未跟踪文件的 porcelain-v2 字节，简短 status 列表相同不足以证明不变；期间另一个 OpenSpec change 与 runtime/tests 有并行变化，未撤回或改动其工作，也未削弱守护。该退出使串联的浏览器自测未执行，已 [单独运行](../../../.design-pipeline/pv-linear-20261007/method-selection-browser-check.log)并通过两项；[严格 OpenSpec](../../../.design-pipeline/pv-linear-20261007/method-selection-specs-check.log) 46/46 和 diff 检查通过。整体 QA 不记为通过；这些工程检查也不授予语义或 Visual Acceptance。

## OpenEXR 可选多通道保存

实际产物位于忽略的 `openexr-study-v1/`；可检查 `openexr-review-v1/review.html`，其中六个检查帧均使用真实 EXR 读回 PNG，RGB/四遮罩可分别查看。原报告、120 源 PNG、480 SAM 2 遮罩及模型结果摘要未改，没有重新运行模型。

- 原生工具：OpenEXR 3.5.2，官方 `OpenEXR.File` Python API；BSD-3-Clause。cp314/win_amd64 wheel SHA-256 为 `ab38226235bc7df8b6f6b60a29c66d46e47ff773cf40be1176476eb942c7ced0`。单独局部 venv 复用宿主 NumPy/Pillow 只读，未全局安装或加入发布依赖。
- 输入绑定：原 source report SHA-256 `231bbb9d829f8a7f05e91b0dba4c1f7a44f7352a9301ad837b502a36929b88e7`；SAM 2 result SHA-256 `83a9bfc5d30770d02e847849d1f20afd268a9a9565e97b2df89da52ca926af10`。每帧 EXR header 的 JSON 字符串保留 frame ID、已解码 PTS/index、源 PNG/遮罩/报告/模型结果摘要、提示标签与模型设置；不经单精度属性改写时间。
- 120 个 EXR，每帧 `R/G/B` float32 和四个独立 `mask.*` uint32（0/1）通道，ZIP 无损。RGB 为原解码字节/255 的显示值；传递函数未知，明确未转换为 scene-linear 或恢复 HDR。既有 mask 全部无重叠；独立通道避免格式强迫合并，但不冒称本次观察到真实重叠。
- 保存/校验：ZIP 写出 11.6774s、初轮读回及逐像素检查 9.7521s、整轮 28.7809s（含输入读取/摘要 6.2317s 及预览 0.5736s，不含局部环境准备）。独立 `--check-only` 16.3238s，通过全部 120 帧 RGB 数值与 8bit 还原、480 遮罩像素、通道/dtype/shape、来源/时间/header。环境准备与 wheel 来源另在 `result.json`。
- 体积：EXR 合计 28,593,044B；原 RGB PNG 4,342,588B，加遮罩 801,830B，约 5.5581 倍。此例多通道交接方便，但平涂 PNG 更省空间；没有测量端到端省工或原生 EXR 查看器的表现。
- API 失败：首次把原 channels 字典直接传给构造器后，官方 API 将其数组值包装为 Channel，校验访问 dtype 失败。失败日志及首个 EXR 保存在 `diagnostics/`；最小修正是 `channels.copy()`，后续严格核验通过。未隐藏失败、调参模型或降低校验。

原 `video-reference.md` 增加直接原生读写、精确 metadata、通道类型/尺寸和色彩处理；tools 索引及 reference-spec 接到这一路径。保留 PNG `frame.path`、严格 source report 与 JSON 观察/轨迹；EXR 使用现有任务 inputs/outputs、摘要和下游失效，不新增报告字段、收据、后台、wrapper 或 CLI。当前 guide 的完整 Python 示例对真实第 42 帧/7 通道执行通过，RGB8 还原与保留调用者字典检查均通过；独立复核确认 API 与 dtype 检查正确。

页检查复核 120 EXR、120 源帧及 480 遮罩的实际文件摘要，36 个读回 PNG 预览摘要；六帧×RGB/遮罩两模式、四通道开关及 375px 无横向溢出，无浏览器错误。根代理查看第 42/120 帧及移动页实际截图，确认已有细线偏厚/面板串 ID 被忠实保留。这里没有原生 EXR 查看器、原速完整动作或听音验证。

最终 `npm test` 退出 0：944/944 仓库检查（含已有 reference/workflow 回归）、12/12 安装包公开 CLI smoke、2/2 浏览器自测；严格 OpenSpec 45/45 与 diff 通过。完整日志在忽略的 `openexr-repository-qa-final.log`/`openexr-specs-check.log`，当前示例原生检查在 `openexr-review-v1/guide-api-check.log`。早于示例字典修正的第一次 QA 日志也保留。宿主已安装 skill 未替换，未提交、发布或迁移历史证据。

Component Conformance 仅报告无损存储/读回及指南接线；对象身份、形状和用户 Visual Acceptance 仍 pending，语义 not-assessed。对象跟踪和可用矢量重建缺口保持开放。

## 实际调用和可见结果

所有原片和试验保留在忽略目录 `.design-pipeline/pv-linear-20261007/`，没有远端上传。

| 步骤 | 实际工具/输入 | 输出和边界 |
| --- | --- | --- |
| 原有时间证据 | 已有 `reference analyze-video`、FFmpeg/ffprobe | 14.5–18.5 秒片段的 120 个原尺寸 PNG、片段解码 PTS/index/hash；旧报告与复刻不改写 |
| 可选全片定位 | PySceneDetect 0.7.1 原生 CLI adaptive/list-scenes/save-images/save-html | 3903 帧得到 25 候选区间、75 首中尾图和统计；4 秒片段得到 1 区间/0 切点。数量不等于准确率，也没有分解连续动作 |
| 对象提示 | 实际首帧像素检查，记录 4 个框及正/负点 | 冠形、初始左面板、初始右面板、阶梯；没有自动发现后来对象 |
| 分割与传播 | 官方 SAM 2.1 tiny 视频预测器；GPU 推理 | 120×4=480 个 1280×848 二值掩模。模型阶段 32.5786 秒；不含安装、模型下载、输入转换和检查 |
| 结果检查 | 原 PNG 与真实掩模叠加，逐帧滑块和单对象开关 | 当前检查帧为 1/21/42/61/91/120。480 掩模和 120 源 PNG 摘要均核对；未对所有掩模做完整语义验收 |

可拖动页面：[SAM 2 逐帧检查](../../../.design-pipeline/pv-linear-20261007/sam2-study-v1/review.html)。左原帧、右彩色掩模，下面为四个单对象掩模；可展开提示、版本、运行日志、结果及质心轨迹。质心只描述图像位移，不解算旋转/相机/动画曲线。

## 确认的失败

- 第 42 帧：冠形轮廓能分离；阶梯短竖段被保留，但模型掩模明显粗于源细线。
- 第 61 帧：初始面板离场后，ID3 覆盖后来入场的右面板，并在左侧留下少量点；不是两块面板整体合并。
- 第 120 帧：ID2 接到后来面板，ID3 为空。相同模型 ID 不证明真实身份。
- 冠形/阶梯均没有空掩模，两个面板分别有 25/22 个空掩模；这些数量不等于跟踪成功率或正确丢失率。

这一轮证明了官方工具在本机真实输出和可审查接线；没有证明稳定身份、全片动作理解、端到端省工、精确矢量图层或通用画质提升。原速播放/音频仍未校对；Visual Acceptance pending，模型语义结果未授予接受。

## 复跑与溯源

- 官方源码 SHA：`2b90b9f5ceec907a1c18123530e92e794ad901a4`；上游字节未修改。
- checkpoint：`sam2.1_hiera_tiny.pt`，SHA-256 `7402e0d864fa82708a20fbd15bc84245c2f26dff0eb43a4b5b93452deb34be69`。
- config：`configs/sam2.1/sam2.1_hiera_t.yaml`；`non_overlap_masks=true`、BF16、未构建/启用自定义 CUDA 后处理。
- Python 3.14.7、宿主既有 Torch `2.13.0.dev20260514+cu132`、RTX 5090；隔离环境复用只读宿主 Torch/TorchVision，其他试验依赖局部安装，不设产品默认版本。
- 逐帧源映射、提示、设置及输出摘要：[result.json](../../../.design-pipeline/pv-linear-20261007/sam2-study-v1/result.json)。模型输入为 JPEG 派生帧，保留派生摘要与原 PNG 摘要；模型帧 index 是片段 index，不能冒充原片全局 index。页面原片时间由已知片段起点 + 片段 PTS 显示。
- 可复跑调用：[run-study.py](../../../.design-pipeline/pv-linear-20261007/sam2-study-v1/run-study.py)，只在案例目录，不作为维护的产品 wrapper。
- 页面检查：[review-check.json](../../../.design-pipeline/pv-linear-20261007/sam2-study-v1/review-check.json)。第一版 CSS 文件掩模因浏览器本地资源限制不能显示，改为嵌入派生掩模数据后通过；未关闭浏览器安全设置。
- 既有反馈 recorder：先前成熟工具缺口 `dpf-58dee037ab8e73b6`；本轮明确拒绝 OpenCV 和切换 SAM 2 的反馈 `dpf-f9966445c34168c9`，均为本地记录。

指南更新位于 `skill/tools/video-reference.md`、原 tools 索引、reference-spec 和 film REFERENCE guides；登记到原 package-resources required。要求检查漂移/泄漏/遮挡，区分模型 ID 与真实身份，新入场对象另作检查和提示。原 report、sourceObservation、hash 和下游失效机制保持权威。

## 工程核验

当前页面检查通过：六个定位帧可加载，源尺寸正确，浏览器无错误。独立 agent 只读复核指出身份要求缺口，已补入指南。已有 focused reference/workflow 检查 42/42；SAM 2 指南修订后的最终仓库 QA 942/942、安装包公开 CLI smoke 12/12、浏览器自测 2/2 通过，QA 工作区状态逐字节一致，新指南实际进入包。严格 OpenSpec 44/44、diff 检查通过。这些工程结果不证明模型掩模的视觉质量。

最终日志：[repository-qa-final.log](../../../.design-pipeline/pv-linear-20261007/sam2-study-v1/repository-qa-final.log)、[specs-check-final.log](../../../.design-pipeline/pv-linear-20261007/sam2-study-v1/specs-check-final.log)。

源码更新未替换宿主安装的 skill，没有提交、推送或发布。Component Conformance 和 Visual Acceptance 分别记录。

## SAM 2 之外的同源原生试验

用户授权扩展后，SAM 3.1 官方 gated 权重访问返回 HTTP 401。用户选择“暂未就绪，先看其他两项结果”；没有申请访问、同意联系信息分享或绕过限制，SAM 3.1 未运行，不记为效果提升。访问记录：[preflight.json](../../../.design-pipeline/pv-linear-20261007/sam3-study-v1/preflight.json)。

两项真实试验复用上文 120 个源 PNG，报告 SHA-256 为 `231bbb9d829f8a7f05e91b0dba4c1f7a44f7352a9301ad837b502a36929b88e7`。原报告、源图、SAM 2 基线和旧复刻保持原样；未上传源视频。

| 操作 | 实际调用与结果 | 实测范围和失败 |
| --- | --- | --- |
| VTracer 0.6.15 | 原生 `convert_image_to_svg_py`，CPU，120 个原尺寸 SVG；15–57 条路径/帧，总约 2.81 MB | 转换 14.4906 秒，不含准备/渲染/检查。保留主要冠形和第 42 帧阶梯短竖段，但有边缘碎色块和偏厚闭合线带 |
| VTracer 配置反证 | 预先选定 1/42/61/120 帧；原生默认配置与较粗颜色分组对照 | 后者丢失首帧冠形主体，拒绝并保留；未把低路径数当更好 |
| TAPNext++ 首版 | 官方独立 PyTorch API，512 输入，12 个首帧人工主点；原生位置、可见性和状态 | 推理加六张检查图 21.8347 秒；首次权重下载另 122.0663 秒。第 21 帧阶梯点跳到冠形，第 42 帧多数冠点不可见；第 52 帧首次全部不可见 |
| TAPNext++ 辅助点反证 | 同源/同权重/同 12 主点，直接复用官方 `local_support_points` 与 `grid_support_points`；每主点 64 辅助点，共 780 查询点 | 推理加六图 23.8560 秒；不是原论文 benchmark 调用。阶梯仍失配；第 52 帧首次全不可见，61/91/120 检查帧两轮均 0/12 可见 |

TAP 第二轮部分冠点可见标记增加，随后也有短暂回跳；可见标记数量不是身份准确率。阶梯不可见预测仍漂到冠形，原始坐标仅为调试保留；两轮均不采用为制作的几何/运动。坐标往返和 RGB/BGR 复核符合官方接口：模型图像输入 512、内部点空间 256 是该 wrapper 的原生行为，未自行改成错误比例。

VTracer 产物是可编辑可见色区，仍需修边检查；没有恢复原作者图层、恒定宽度中心线、稳定对象身份或动画曲线。两项耗时对应不同操作，不能用作同任务速度排名或端到端省工结论。

### 可检查页面与复跑归属

- [统一逐帧对照](../../../.design-pipeline/pv-linear-20261007/object-tools-comparison-v1/review.html)：同帧左源像素、右 VTracer SVG / TAP 两版预测 / SAM 2 掩模，120 帧滑块、完整/局部画面、原生输出与失败版本链接。彩色实心点为模型预测可见，橙色空心点为模型预测不可见；提示点名字不证明身份。
- [VTracer 结果及逐帧映射](../../../.design-pipeline/pv-linear-20261007/vtracer-study-v1/result.json)、[失败配置对照图](../../../.design-pipeline/pv-linear-20261007/vtracer-study-v1/samples-inspection.png)。实际 distribution 是 0.6.15；SVG 中静态 generator 注释 0.6.12 不作版本依据。wheel SHA-256 `b0f08b66734e41872d4ac343ed6d08870b3235346def3e112e10b3b2443e619e`；Python 3.12.14，默认 spline/stacked、color_precision=6、layer_difference=16。
- [TAP 首版](../../../.design-pipeline/pv-linear-20261007/tapnext-study-v1/result.json)、[辅助点版（含 768 条辅助轨迹）](../../../.design-pipeline/pv-linear-20261007/tapnext-study-v1/v2-support/result.json)、[两轮复核](../../../.design-pipeline/pv-linear-20261007/tapnext-study-v1/comparison.json)、[环境](../../../.design-pipeline/pv-linear-20261007/tapnext-study-v1/environment.json)。官方源码 `730cda1c730877cfedbe01bf87fb1cadb78a565d`，checkpoint SHA-256 `6cd0e793fdcface3063d63f8ed3819bcf74c2c0468fe1fef85acee4de2f3609f`，Python 3.14.7、复用宿主 Torch/RTX 5090，未修改上游源码；首版结果字节保留。
- [页面实际检查](../../../.design-pipeline/pv-linear-20261007/object-tools-comparison-v1/review-check.json)：四模式 × 六检查帧截图通过，全部 120 源 PNG 和 120 SVG 加载且为 1280×848，无浏览器错误；120 源图、120 SVG、480 SAM 2 掩模摘要核对。每轮 TAP 的帧映射、有限坐标及失败状态另有原生试验复核。
- 第 42 帧 SVG 栅格化结果调用既有 `composition compare`：像素变化占比约 0.04741，差异含抗锯齿；[像素差诊断](../../../.design-pipeline/pv-linear-20261007/object-tools-comparison-v1/vector-diagnostic-frame42/index.html)不是对象正确率或美学分数。

同一个 `video-reference.md` 补入按源操作选轮子的指导和直接 API，用既有报告/`sourceObservation` 采用已检查的源证据。不可见点、SVG 路径拓扑和模型 ID 均不能自动升格为真实运动/身份；访问未就绪的候选继续保持 pending。没有打包模型、试验 wrapper、虚拟环境或源视频。原速/音频、全片动作、模型身份和用户 Visual Acceptance 仍未通过。

本轮增量核验：独立 agent 对照原始输出复核数据、时间范围、768 辅助点及失败表述；修复非 TAP 模式误显示点表的问题后，四模式六帧重新检查通过。当前工作树的相关回归 44/44、严格 OpenSpec 45/45、`package:skill` 和包内指南逐字节检查、diff 通过。日志为 [focused-check.log](../../../.design-pipeline/pv-linear-20261007/object-tools-comparison-v1/focused-check.log)、[specs-check.log](../../../.design-pipeline/pv-linear-20261007/object-tools-comparison-v1/specs-check.log)、[package-content-check.json](../../../.design-pipeline/pv-linear-20261007/object-tools-comparison-v1/package-content-check.json)。本轮产品源码增量是已有指南与规格，未重复此前 SAM 2 接线阶段的全量 QA；未修改其他并行工作，也未把工程通过当视觉接受。

## RelateAnything 关系小样与 Jev 接入

2026-10-08 用户授权两项能力测试；Jev 官方账户无额度后，用户选择“用futapopo的”，对应本机既有 futureppo 服务。没有恢复已拒方法、替换宿主 skill、修改凭据/服务配置或发布。

RelateAnything 使用官方 Maelic 源码 `06766fdf56752ca535fc9b971fca99ce563676d0` 和固定权重 revision `2db90096be5217bdc7a9003c042950f45723d105`。权重 SHA `5d281bf0d89f2bbfd72ff5a14f9a40ce12534e790b0402e2ca970539c7bcc294`；官方代码 AGPL-3.0-only，权重另受 DINOv3 License。局部虚拟环境直接调用 `from_checkpoint(strict=True, weights="ema", img_size=448)` / `predict(PIL RGB, boxes, topk=1000)`，未修改上游或增加 detector/tracker。

源报告与原 PNG 摘要沿用上文。检查第 1/21/42/61/91/120 帧，人工区域是输入而不是模型分割；同名标签不证明跨帧身份。7 个空间词和官方 35 词分别调用，12 次预测共 176 条原生 triplets；每个有向区域对只有最优词，未返回不表示关系为假。最后一轮总 43.37s，加载 24.16s，首推理 8.195s，其余每次 35–62ms，12 次推理共 8.694s；不能据此推断端到端省工。

实际源图与输出核对：基本左右/上下关系有用；第 61 帧冠形和阶梯有可见间隙，默认仍返回 `resting on=0.6951`；空间词表在第 42/61 帧返回 `inside`，宽包围框不能代表细阶梯真实形状的内部。这三个反例保留，分数不作本片准确率/可靠接触概率。第 120 帧首版阶梯框漏最右端，最终只将 x2 从 462 改为 496，保留 y2=736；中间版 y2=708 已覆盖末线（约 y697），最后恢复原 padding 为了保持输入可比，不能记为中间版漏底。首版六张预览依同一源/原标注重建后 SHA 完全匹配，重建来源明示。

可逐步 debug：[输入与源映射](../../../.design-pipeline/pv-linear-20261007/relateanything-study-v1/inputs.json)、[原始结果](../../../.design-pipeline/pv-linear-20261007/relateanything-study-v1/result.json)、[完整性核验](../../../.design-pipeline/pv-linear-20261007/relateanything-study-v1/verification.json)、[审阅页](../../../.design-pipeline/pv-linear-20261007/relateanything-review-v1/review.html)。最终结果 SHA `254d6d3b00af8ea13cbf115193fde139bb333f77e49e384c1f8a3574a49837a4`；六个源图、六张框图、时间/索引和原生有限值校验通过，只证明完整性。关系/身份和用户 Visual Acceptance pending。

Jev 准备四个状态：被用户拒绝的 Blender 跟踪、三帧局部轮廓、已接受的 EXR 存储、人工缺证控制。只发送文本/JSON，不发原片/PNG；前述源状态分别绑定真实文件及摘要，缺证控制明确为合成测试。官方请求指定 `jev-1.13.0` 与 Choice/Score/Noul，实际首例 HTTP 402 billing_error，四个准备/一个发送，其余未发送；`actualModel/answers/usage=null`，保留 [原始错误](../../../.design-pipeline/pv-linear-20261007/jev-study-v1/rejected-tracking-response.json) 和 [结果/来源](../../../.design-pipeline/pv-linear-20261007/jev-study-v1/result.json)。

用户选择 futureppo 后，从已有目录确认 `jev-latest/jev-preview` 是文本模型，协议登记为 `openai-completions`；直接用该服务凭据请求已登记聊天路由，没有发送 TypeSafe 密钥或猜测 `/systemone`。首例 `jev-latest` HTTP 400 `invalid_request/upstream_error`，没有返回实际模型、回答或 usage；其余三例未发送，未自动重试/更换模型。保存 [请求](../../../.design-pipeline/pv-linear-20261007/jev-study-v2-futureppo/requests.json)、[原始响应](../../../.design-pipeline/pv-linear-20261007/jev-study-v2-futureppo/rejected-tracking-response.json)、[结果](../../../.design-pipeline/pv-linear-20261007/jev-study-v2-futureppo/result.json) 和 [来源核验](../../../.design-pipeline/pv-linear-20261007/jev-study-v2-futureppo/verification.json)。公开资料/本机调用源码未找到 Jev 专用网关格式，400 根因未确定；不能把模型目录、聊天 JSON 或 alias 当原生校准/固定版本的证明。

用户回复“有你得换个接口”后，改用同一 futureppo 服务的原生 `/v1/systemone`，将原 `state/questions` 直接作为请求主体；只将模型改为网关已有 `jev-latest`，不使用 `messages`。四例均真实返回 HTTP 200，返回版本均 `jev-1.13.0`，三个原生问题类型、有限值/概率/Score legend 与 input usage 通过。记录：[原生请求](../../../.design-pipeline/pv-linear-20261007/jev-study-v3-futureppo-native/requests.json)、[四例实际回答](../../../.design-pipeline/pv-linear-20261007/jev-study-v3-futureppo-native/result.json)、[字段核验](../../../.design-pipeline/pv-linear-20261007/jev-study-v3-futureppo-native/verification.json)。结果 SHA `0b26ca837ec597620ddb7b1b25ee8a7d3cbd67a2c9613c160b4567af02ea0b35`，请求耗时包括网络/服务时间，不是纯模型推理。

| 明确输入状态 | 实际 Choice | 运动已验证 Noul | 范围内证据 Score | input/output tokens | 请求秒 |
| --- | --- | --- | --- | --- | --- |
| 用户已拒绝的跟踪 | return_to_source | 0.02 | 0 | 679 / 90 | 0.758 |
| 三帧部分轮廓待审 | inspect_contours | 0.04 | 0.9 | 621 / 90 | 0.474 |
| 只接受存储范围的 EXR | keep_storage | 0.03 | 2 | 643 / 89 | 0.433 |
| 人工缺证控制 | request_evidence | 0.02 | 0 | 610 / 91 | 0.485 |

四个选择与执行前声明的预期一致，共 2553 input / 360 output tokens；Score 0.9 是原生浮点评分，Noul 只有 yes-probability、没有单独 confidence。四个输入已明确写出状态/允许选择，不是未知图像或难例基准，不能把 4/4 称为通用准确率、实证校准或对象身份/运动能力。alias 与实际返回版本分开保存；原账户额度失败、错误聊天传输与有效原生响应分别记录。原生 route 已实际跑通，其他网关不得仅凭模型名称套用同路径；未修改既有用户决定或代填源观察。

接入沿既有 tools 索引、video-reference、reference-spec 与 required 清单增加直接调用指导，没有新增 provider/CLI/schema/gate。官方代码片段的 200/402 mock 自检仅验证请求/错误保存，与上文实际原生模型调用分开。完整 QA 为 959/959 仓库回归、12/12 安装包 CLI smoke、仓状态守护通过，但三项隔离安装报告失败，整体退出 1；独立有界复现三项均符合预期，原失败未能重现，根因未明。另跑浏览器自测 2/2 与最终严格规格 47/47、diff 通过。记录：[QA 原日志](../../../.design-pipeline/pv-linear-20261007/jev-study-v1/repository-qa.log)、[隔离安装复现](../../../.design-pipeline/pv-linear-20261007/package-install-check/result.json)、[浏览器自测](../../../.design-pipeline/pv-linear-20261007/jev-study-v1/browser-qa.log)、[最终规格](../../../.design-pipeline/pv-linear-20261007/jev-study-v1/specs-check-final.log)。Component Conformance 的通过项/失败项与 Visual Acceptance 分开，模型响应成功不授予几何/视觉接受。

最终收尾：两版失败页/完整24状态浏览器检查已封存，原生 Jev 卡追加后桌面/375px最小复核通过，12个答案原字段、Score0.9、总tokens与原始四份响应一致；源图/框图摘要和关系脚本未改，root实看第61帧反例及两尺寸原生卡。最终页 SHA `54ef6e3dc95d2185ab83f4558b1528bb58eed9212cd560518ef8990b1521fe6c`，记录 [页面核验](../../../.design-pipeline/pv-linear-20261007/relateanything-review-v1/ui-check.json)。[独立原生复核](../../../.design-pipeline/pv-linear-20261007/jev-study-v3-futureppo-native/independent-review.json) 核对四份请求/原始响应/来源与历史失败，findings为空，9项原始基线未改；不验证模型底层实现或经验校准。最新打包 TGZ/ZIP 原样包含两指南、tools索引、资源清单，708项required齐全；未再安装或跑模型，[打包内容核验](../../../.design-pipeline/pv-linear-20261007/package-install-check/result.json) 保留全量QA原失败与局部复现的区别。

用户拒绝接续：既有本地 recorder 记录 `dpf-f0de9405cb15b58f`（quality-gap/source=user）。指南、tools 索引、reference-spec 的两项推荐和调用示例撤下；对照页明确 `user-rejected`，原页面/检查记录另存 `review-before-user-rejection.html` 与 `review-check-before-user-rejection.json`。重生成后的四模式六帧检查通过，旧/新记录的原始 trial result 摘要完全相同，未改模型结果或补造视觉评分。独立复核确认两项拒绝、SAM 2 pending、SAM 3.1 延期归属准确。相关回归仍 44/44、严格 OpenSpec 45/45，日志为 [user-rejection-focused-check.log](../../../.design-pipeline/pv-linear-20261007/object-tools-comparison-v1/user-rejection-focused-check.log) 与 [user-rejection-specs-check.log](../../../.design-pipeline/pv-linear-20261007/object-tools-comparison-v1/user-rejection-specs-check.log)。此前包保留为拒绝前指南快照；本次只撤下指导和记录决定，未替换宿主安装、重跑模型或发布。

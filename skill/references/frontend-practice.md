# Frontend capabilities

<!-- Generated from command-routes.json by scripts/build-commands.cjs. -->

Use one matching heading. Each entry describes how Design Pipeline handles one frontend change. Public topics have a bundled original in [Emil's skills](https://github.com/emilkowalski/skills). Inferred topics use names visible on the [course page](https://aiforui.dev/). Local cases belong to this project. Keep the current task and project conventions in charge.

## compare-directions

_Local case_ · 给同一份商品详情做三个风格方案

Hold the user task and real content constant. Vary the hierarchy, density and interaction model across three directions, each with a reason to choose it.

**Check** — Name what becomes easier and what is sacrificed in each version. Set aside variants that only change the palette.

## animation-vocabulary

_Public skill_ · 这种文字依次出现的动画术语是什么

Describe which property changes, what starts it and how it ends before naming the effect.

**Check** — Rephrase the request with the term. A second person should be able to reproduce the timing and direction.

## effect-budget

_Local case_ · 给波形加一层辉光，保留细线细节

Choose one effect that explains the signal. Composite a separate glow behind sharp source geometry and keep a plain rendering path.

**Check** — Toggle the effect with identical data. Check adjacent peaks, text legibility, frame cost and the fallback with effects disabled.

## single-change

_Local case_ · 新建一个可选择的组件

Build one working change in its real host. For a control, use the project's existing primitive, connect the input to its owner and render the resulting state.

**Check** — Exercise the main action and a second distinct input. Verify the caller receives each intended change and the displayed result agrees.

## selection-binding

_Local case_ · 把盘口点选的价格填回限价框

Keep the selected key stable. Send the chosen value through the existing selection callback and let the caller own the editable field. Preserve the displayed precision.

**Check** — Select different rows by click and Enter. Check the field value and selection state, then type a manual override and make sure an unrelated render keeps it.

## animate

_Public skill_ · 这个图标要加动画吗

Name what the movement explains. For a transient panel, reveal it from its trigger and let it respond immediately.

**Check** — Repeat at normal speed and with reduced motion. The end state and access to the next action must agree.

## template-content

_Local case_ · 用已有模板做一张发布封面

Select a template whose slots match the actual content. Fill it with supplied titles, media and brand assets, preserving the intended hierarchy.

**Check** — Render at the target size. Try the longest real title and inspect line breaks, crops and safe margins before export.

## break-ui

_Public skill_ · 超长地址会把表格撑爆吗

Replace normal content locally with a realistic extreme, then with an empty result. Preserve a way back to the original data.

**Check** — At the narrowest supported width check the primary action, overflow, reading order and recovery to normal content.

## measure-interaction

_Local case_ · 在浏览器实测键盘导航是否能走完整个流程

Run the shortest complete path on the built local page. Record the target, input, expected state and the browser evidence for that state.

**Check** — Repeat with the keyboard and a changed data state. Distinguish a reproduced failure from missing evidence and from a visual preference.

## ui-review

_Inferred from a public title_ · 帮我评审界面，看看哪个操作最难找

Follow the primary task once. Identify the most costly obstacle and the smallest change that would remove it before commenting on style.

**Check** — Point to the state or element that supports each finding. Separate reproduced failures, untested risks and taste preferences.

## unslop-design

_Inferred from a public title_ · 整页都是一样的卡片，太像模板了

Replace one repeated decorative block with the product's real content structure. Let rows support comparison or a single chart reveal the change.

**Check** — Hide the brand name. Check whether the real task is still recognizable and whether removing the decoration lost a useful distinction.

## first-read

_Local case_ · 报价图的网格抢眼，实时线反而看不见

Identify the intended first read and its strongest competitor. Reduce just the competing cue, such as minor grid lines beside a live trace.

**Check** — Compare with identical content at peak density. Keep enough of the weaker cue for the secondary task, such as estimating a value.

## repair-frontend

_Local case_ · 修前端时保留原来的数据和事件

Reproduce the failing action in an existing consumer. Repair the smallest responsible component or caller and preserve its external inputs, events and data.

**Check** — Repeat the failing path and a neighboring path that already worked. Check empty, pending and error states where the changed flow reaches them.

## learn-taste

_Public skill_ · 把这次纠正变成一条以后能用的规则

Extract the correction and its reason from the example. Prefer a local regression test when the failure is observable.

**Check** — Try one case where the rule should apply and one where it should stay out. Confirm inferred preferences before saving them.

## writing-skills

_Inferred from a public title_ · 把这条按钮规则写成技能

Draft a narrow trigger, the decision and its reason, one concrete example and an explicit boundary. Keep checks next to the behavior.

**Check** — Try one request that should invoke it and a nearby one that should not. Keep project-specific assumptions local and save only when authorized.

## interrupt-ui

_Public skill_ · 侧栏打开一半就关闭会跳回起点

Retarget from the current position to the latest intent. Prevent a stale completion callback from hiding the reopened view.

**Check** — Open, reverse before completion and reopen. Inspect the reversal frame and verify the final focus, visibility and hit target.

## fix-layout-shift

_Public skill_ · 图片还没载入时别把下面的按钮挤走

Reserve space for the late content at the affected breakpoint. Keep the next target in place while the content changes.

**Check** — Compare its bounding box before and after a cold load or value update at narrow and wide widths. Check input-triggered moves even if CLS is zero.

## live-values

_Local case_ · 盘口价格变成三位数时按钮偏了

Reserve the formatted value range next to a fixed action. Tabular figures alone cannot absorb another integer digit or sign.

**Check** — Swap 99.99, 100.00 and a signed extreme while the pointer stays still. Compare the adjacent button bounds and hit-test the original point.

## review-animations

_Public skill_ · 检查动画修改有没有引入闪跳

Trace one changed transition from its trigger to cleanup. Look for a late first response or a property that moves a sibling.

**Check** — Replay that path with the previous and current code. Attribute each issue to a changed line or a specific frame.

## find-animation-opportunities

_Public skill_ · 哪些地方值得加动画

Find the state change where users could lose track of an object. Suggest movement only if it clarifies the destination.

**Check** — Explain what would be harder to follow without it. Leave the interface alone if there is no such case.

## improve-animations

_Public skill_ · 帮我盘点全站动效，按影响排个顺序

Group the repeated motion patterns by trigger. Fix the shared cause of a bad pattern before adjusting individual instances.

**Check** — Replay a frequent interaction and one exception to the pattern. Keep uncovered paths explicit in the plan.

## remove-animations

_Public skill_ · 每次操作都要等，能关掉动画吗

Remove waiting from repeated actions first. Preserve the cue that explains a change in location or ownership.

**Check** — Repeat the shortcut and reverse it. Check that orientation, focus and confirmation still make sense without movement.

## choreograph

_Public skill_ · 让工具栏里的操作依次出现

Start with the element that explains the state change. Overlap supporting movement so a long list cannot delay the task.

**Check** — Replay with one item and a full group. The user can act before decorative movement ends.

## gestures

_Public skill_ · 下拉刷新时拖动不跟手

Keep the touched point attached to the finger. On release use the actual displacement and velocity to choose the destination.

**Check** — Try a short fast flick, a long slow drag and cancellation. Also confirm normal page scroll outside the gesture.

## animation-performance

_Public skill_ · 打开侧栏时动画卡顿

Profile one repeatable motion. Isolate the expensive layout, paint or script before changing how the movement looks.

**Check** — Record the same path on the same viewport after the edit. Compare frame times and watch for a lost visual cue.

## ask-lapse

_Inferred from a public title_ · 放慢这段展开过程，看看哪一帧不对

Isolate the trigger and scrub through first response, reversal and settling. Mark the frame where the intended relationship breaks.

**Check** — Replay at normal speed before deciding. Report any motion the available capture could not sample.

## animate-expo

_Public skill_ · 用现有 Expo 工程调整原生动画

Use the existing native animation runtime. Keep gesture-driven position updates on its supported fast path.

**Check** — On a supported device, reverse the gesture during release and test reduced motion. Identify any device path left untested.

## ask-sonner

_Public skill_ · 保存和重试的成功提示叠在了一起

Update one notification as its request progresses. Use the existing toast host and keep essential recovery actions available in place.

**Check** — Trigger a retry and a second independent action. The first updates in place, the second remains distinct and focus stays with the task.

## design-foundations

_Inferred from a public title_ · 这个页面第一眼找不到主操作

Choose the first thing someone needs to read. Group its label, value and action, then reduce one competing cue before adding emphasis.

**Check** — Compare at the busiest state. Can you find the action and still tell which value it affects?

## token-drift

_Local case_ · 排查偏离设计系统的硬编码颜色

Trace the offending computed value to its semantic token and theme. Replace the local override at the smallest shared owner.

**Check** — Compare one affected and one unaffected consumer in each theme. Check the resolved values before expanding the token scale.

## typography

_Inferred from a public title_ · 中英文混排时行距太挤

Set the reading size and measure with real content in the target script. Separate heading from body with one strong cue before adding another size.

**Check** — Check the longest label, a mixed-script line and a fallback font at narrow width. Preserve readability and the intended grouping.

## decimal-alignment

_Local case_ · 报价的小数点没有对齐

Use the real script and values. In comparable numeric columns align the decimal anchors, keep units separate and use tabular figures where the font supports them.

**Check** — Compare a sign change, a new digit and the longest localized value. Check decimal positions and confirm no precision was lost.

## color

_Inferred from a public title_ · 涨跌只靠红绿，怎么让人分得清

Give each meaningful state a second signal such as a sign, label or shape. Reuse the semantic color token for that role.

**Check** — Remove hue mentally or in a preview. Distinguish the two states and check contrast on their actual backgrounds in each supported theme.

## disabled-state

_Local case_ · 按钮禁用和启用时看不出区别

Make availability clear in the actual control state. Pair the disabled treatment with a nearby reason when the user can resolve it.

**Check** — Try pointer and keyboard activation while unavailable, then meet the requirement. Confirm the visual change and the ability to act agree in both states.

## surfaces

_Inferred from a public title_ · 弹窗和背景糊在一起

Use one edge cue to separate a surface from its surroundings. For an inset child derive its corner from the outer curve and inset.

**Check** — Check the quietest and busiest backgrounds. Remove a redundant shadow if the boundary and nesting remain just as clear.

## component-design

_Inferred from a public title_ · 给现有组件加个属性还是拆一个新组件

Inspect the public API, one caller and one test. Wire an existing event first, extend the control for its own missing state, or compose a separate responsibility.

**Check** — Exercise an unchanged caller and the new path. Check default semantics, focus and whether the new behavior could stay at the call site.

## table-sort

_Local case_ · 给现有表格加成交量排序，别弄丢选中行

Add sorting to the existing table without mutating its input. Compare raw values, carry whole rows by stable key, and expose direction on the column header.

**Check** — Try both directions and reset to the original order. Keep the same row selected and verify its activation still returns the original item, including after a tie.

## refresh-retry

_Local case_ · 行情刷新失败后保留旧数据，允许重试

Keep the last successful result and the current filter while refreshing. Distinguish stale data from the first load and an empty match. Offer a retry that repeats the failed intent.

**Check** — Fail a refresh with a filter active, retry, then return an empty result. Check what remains visible, whether the filter survives and whether clearing it restores the full list.

## design-vocabulary

_Inferred from a public title_ · 这种布局叫什么

Name the observable relationship between parts, such as a shared baseline, and distinguish it from its closest visual neighbor.

**Check** — Describe a single edit using the term. If two different edits still fit, add the relevant axis or reference edge.

## apple-design

_Public skill_ · 想要苹果那种拖到一半能接住的感觉

Preserve the connection between the touched object and its destination. Use current velocity when the gesture hands off to motion.

**Check** — Catch it mid-flight and drag in the other direction. Check continuity and provide the same destination with reduced motion.

## emil-design-eng

_Public skill_ · 这个控件能不能再精致一点

Try the most repeated action first. Keep its target steady and let the user see the response on contact.

**Check** — Press, release outside and press again. Check that feedback clears on cancel and the next action remains available.

## ui-polish

_Inferred from a public title_ · 微调间距，让这组控件的边缘更整齐

Compare the control with its nearest sibling. Resolve one inconsistent inset, optical alignment or edge before increasing decoration.

**Check** — Switch between rest, focus and busy states using actual labels. Inspect the edge and the surrounding rhythm at normal size.

## interaction-details

_Inferred from a public title_ · 按下保存没有反馈

Show contact immediately, then a distinct pending state when work begins. Reserve the label width and expose completion where the action happened.

**Check** — Press and cancel, then try success and failure on a slow request. Check that the state clears, the target holds still and retry works.

## hover-stability

_Local case_ · 鼠标移上去就闪，指针没动也会反复触发

Keep the hit region fixed and animate its child. For a submenu preserve a reachable path into the panel.

**Check** — Park the pointer on each edge. Move diagonally to the panel and confirm neither flicker nor immediate dismissal.

## popup-origin

_Local case_ · 菜单靠近屏幕边缘时弹出方向不对

Use the placement resolved after collision handling to anchor the reveal at the edge facing the trigger.

**Check** — Open near opposite viewport edges. When placement flips, verify the attached edge stays still and the first option remains reachable.

## forms-and-inputs

_Inferred from a public title_ · 提交失败后刚填的内容都丢了

Keep the entered value on failure. Place a specific recovery hint by its field and connect the invalid control to the message.

**Check** — Submit a bad value, follow the error reference, then correct and retry. Check the draft, error clearing and final focus.

## ime-commit

_Local case_ · 输入法选字时按回车把消息发出去了

Let the browser finish text composition before acting on Enter. Guard the submit shortcut during composition and keep the normal submit path.

**Check** — Confirm a candidate with Enter, then submit deliberately. Check zero sends on confirmation, one on submission and intact composed text.

## submit-once

_Local case_ · 连按两次下单出现重复提交

Guard the submit handler while the request is pending, including keyboard submission. Keep the draft available on failure.

**Check** — Hold the response, double-activate and press Enter. Count one request, then reject it and confirm one deliberate retry is possible.

## latest-result

_Local case_ · 搜索框清空了，旧结果又回来了

Tie each result, error and pending flag to the current query. Ignore completion of superseded work, including after clearing the field.

**Check** — Start A then B, finish B first, then resolve or reject A. The visible results and pending state still belong to B.

## touch-and-accessibility

_Inferred from a public title_ · 按 Tab 时看不清焦点在哪里

Keep the visible control and its actual target in agreement. Give keyboard focus a visible boundary that survives clipping.

**Check** — Tab both ways and activate by keyboard. Tap near the shared edge of adjacent targets and check which control receives it.

## focus-return

_Local case_ · 弹窗关闭后焦点没有回到原来的按钮

Let the overlay primitive return focus to the opener. If the action removes it, choose the next logical survivor in the same task.

**Check** — Open by keyboard and dismiss with Escape. Repeat after removing the opener. Check the active element and the next Tab stop.

## neighbor-targets

_Local case_ · 两个相邻操作很容易误触

Enlarge the interactive area within its own row or add space between adjacent actions. Keep any invisible extension clear of the neighbor.

**Check** — Hit-test each center and both sides of the shared edge at the narrow width. Confirm the wrong action never fires.

## mobile-native

_Public skill_ · 手机网页底部超出了安全区

Fit the active surface to the visible area and respect the device insets. Preserve browser zoom and ordinary scrolling.

**Check** — Try rotation, collapsed browser chrome and a focused input. Check that the final action stays reachable.

## keyboard-occlusion

_Local case_ · 手机软键盘挡住提交按钮

Keep the focused field and its next action inside the visible viewport. Let the content scroll before pinning another footer.

**Check** — On a phone, focus the last field, type, dismiss and reopen the keyboard. Check reachability and restored scroll position.

## performance

_Inferred from a public title_ · 首屏加载很慢，先找出原因

Separate the cost of the first useful view from the cost of the first response. Trace the slower path to the blocking asset or long task.

**Check** — Retest under the same cache, viewport and network conditions. Compare the relevant timing and confirm the task still works.

## engineering-vocabulary

_Inferred from a public title_ · 搜索时该用防抖还是节流

Describe the event sequence first, then name the mechanism. Distinguish waiting for a pause from limiting the rate of updates.

**Check** — Trace a burst of inputs and label which callbacks run. The proposed term should predict the observed behavior.

## ask-emil

_Public skill_ · 这种情况不知道用哪个技能

Start from the failing action and name the smallest command that can examine it. Keep recommendations read-only.

**Check** — Explain what that command would resolve. Ask only when the missing fact changes the choice.

## pick-ui-library

_Public skill_ · 做命令面板用什么库合适

Check the installed primitive for the hardest requirement before considering a new dependency.

**Check** — Try the awkward interaction, such as reopening a nested menu by keyboard, and name any remaining gap.

## prototype

_Public skill_ · 想并排比较两版菜单

Keep content and state identical across alternatives. Change the single relationship under debate, such as value versus label contrast.

**Check** — Switch at the same scroll and selection position. State which task is easier and what the other version preserves.

## unslop-writing

_Inferred from a public title_ · 确认删除的按钮文字能再直白一点吗

Use the user's object and the actual outcome in the action label. For a destructive action say what disappears and whether recovery exists.

**Check** — Read the button out of context and compare it with the handler and recovery path. Remove any promise the product cannot keep.

## prep-for-prod

_Inferred from a public title_ · 上线前检查一遍下单流程

Take the critical path with production content, including its failure and recovery. Fix an unreachable action before cosmetic issues.

**Check** — Use the project build and an actual narrow screen or viewport. Record the blocked step and any untested path separately.

## package-my-work

_Inferred from a public title_ · 用同一组数据做个前后对比视频

Use the same data, viewport, zoom and action on both sides of the change. Start where the difference becomes meaningful.

**Check** — Compare the opening frame and input timing. Remove real identifiers and avoid implying a gain from different playback speeds.

## product-thinking

_Inferred from a public title_ · 这个额外的确认步骤有必要吗

Write down the user decision and the next action it unlocks. Remove a step on paper and identify the lost information or control.

**Check** — Walk a real success case and a recovery case. Keep the step only if it changes a decision or protects a meaningful constraint.

## get-creative

_Inferred from a public title_ · 卡住了，能不能换个思路

Take a constraint from the product and exaggerate one useful relationship, such as live versus historical values. Keep the data fixed.

**Check** — Compare the experiment with the current version during the busiest task. Keep the distinctive cue only if it still helps.

## build-a-tool

_Inferred from a public title_ · 做个调节面板让我拖着调时长

Expose just the uncertain variable with its real units, current value, useful bounds and reset. Keep the temporary control local.

**Check** — Compare both extremes, reset, then transfer only the chosen value to its source. Confirm production has no stray controls.

## borrow-a-brain

_Inferred from a public title_ · 用排版师的视角看看这个列表

Borrow one decision criterion from a published example or a named discipline. Explain the constraint behind it in your own words.

**Check** — Test it on the current task and name a case where it fails. Distinguish a sourced statement from your interpretation.

## write-swift

_Public skill_ · 修一下 SwiftUI 列表的状态更新

Follow the target's Swift version and isolation rules. Keep a single owner for view state and cancel work when its owner ends.

**Check** — Use the project build and focused tests if available. Navigate away before completion and verify no stale result updates the next view.

## task-rank

_Local case_ · 同一个成员页，邀请和批量改权限时该突出的东西不一样，主次怎么排

Write object, check, act and proof for the task. Group those, give the commit control the one accent, and let controls of other tasks recede.

**Check** — Switch to the screen's other task and confirm the ranking moves. Confirm two same-name rows can still be told apart.

## task-structure

_Local case_ · 上传队列是行内处理、先审异常还是批量勾选

Hold the task, data and submit rules fixed. Vary the organising principle and rule out any version that can act on the wrong object or submit twice.

**Check** — Change a filter mid-task and state exactly which items the action will apply to in each version.

## reference-decode

_Local case_ · 这张参考图为什么看着舒服，帮我反推出来

Blur the reference and list its first three reads. Name the task they serve and restate grouping, levels and the single accent in the project's own tokens.

**Check** — Drop each emphasised element one level and say what breaks. Carry over no sizes or colours.

## task-walk

_Local case_ · 把邀请、批量改权限、失败重试各走一遍任务，看有没有改错人

Drive the task with real input and assert the visible result: who was affected, how many, and that a retry sends only what failed.

**Check** — Re-run after a filter change and after a failure. Confirm scope matches its label and the needed control is reachable.

## table-reflow

_Local case_ · 这个十列的表格在手机上怎么排，列太多放不下

Keep the columns people compare across rows and scroll them inside the table's own region. Turn rows handled one at a time into cards that keep every label.

**Check** — Reach the last column by keyboard and by touch. Confirm sort, filter, the selection count and row actions survive at 390.

## local-tune

_Local case_ · 这个页面层级差一点，帮我自动微调，没必要改就别动

Name one observation against the task. Try one cause in a copy with existing tokens, and compare under the same data, state and width.

**Check** — Keep it only if the observation is gone and every state sharing the element holds at both widths. Otherwise discard it and say the screen stands.

---
sourceMeta:
  id: blender-2d-kits-beta
  kind: github
  url: https://github.com/2233admin/blender-2d-kits-beta/tree/7a8ed928941167715eb587adea4f5b1e9e55f668
  reviewedRevision: 7a8ed928941167715eb587adea4f5b1e9e55f668
  reviewedContentHash: a03fd7e93d80ed52334d3f918f667977dd2f68c39b55565f4ab8fee0b455d919
  contentHashScope: ordered UTF-8 sourceFiles with path-and-newline separators
  sourceFiles: blender2dkits/packs/editorial-motion/editorial_motion/techniques.json, blender2dkits/packs/editorial-motion/editorial_motion/all-these-nights.json, blender2dkits/docs/techniques.md, blender2dkits/docs/recreation-workflow.md, blender2dkits/docs/kits_analytical_grid.md, blender2dkits/docs/kits_chromatic_studio.md, blender2dkits/docs/kits_industrial_slice.md, blender2dkits/docs/kits_inspection_boxes.md, blender2dkits/docs/kits_reion.md
  reviewedAt: 2026-12-11T00:00:00.000Z
  freshnessDays: 120
  license: MIT for this use, by the owner's agreement of 2026-12-11 (upstream GPL-3.0-or-later; see THIRD_PARTY_NOTICES.md)
  useBoundary: the editorial-motion pack is imported as data by scripts/import-blender2dkits.cjs; the kits and the recreation workflow are restated as data and guidance; no toolkit code is bundled or run
---

# Visual library: editorial methods, visual kits, recreation

Three bodies of design knowledge from blender2dkits, written so any renderer can use them. They sit on
[layer-scene-contract.md](layer-scene-contract.md) (how a composition is described) and
[effect-catalog.md](effect-catalog.md) (which effects exist and where they run).

## Editorial methods

`editorial-motion.json` holds a method library measured from *All These Nights* (-Ethfe-, 30 fps,
1920 x 1080, 497 frames) and that film's cue sheet. A method is a named way to move the reader's eye; its
steps call leaf primitives; a cue places a method on a frame range of a real film with its measurements.

| Method | Title | Intent | Primitives | Cues in the study |
| --- | --- | --- | --- | --- |
| `beat_cut` | 音画切点对齐 | 让切点与附近瞬态建立可量化的关系，保留有意的提前或滞后。 | onset → beat_frame | cut-92, cut-181, cut-273, cut-454 |
| `poster` | 裁切海报开场 | 让形状先于文字被识别。 | crop → contrast → patch | opening |
| `edge_chain` | 沿共同边转移阅读方向 | 让几何和文字通过共边交棒。 | patch → rule → stroke → contrast | diamond-wave |
| `quote` | 旧词让位与分行接读 | 旧词减速时，让后进入的字行继续追上。 | overlap → focus → rule → wipe → track → hold | first-quote, second-quote |
| `orbit` | 留白后重建环形焦点 | 先减少活动面积，再用圆心和弧线引导阅读。 | contrast → oval → arc → displace | white-reset, ring-reprise |
| `link` | 把图形端点连成阅读路线 | 细线把两个图标与下一层文字接在一起。 | patch → stroke → rule → contrast | phone-link |
| `fold` | 灰场折页 | 降低色彩密度，让曲线承担运动。 | cut → sky → overlap → bend → rule | gray-fold |
| `gallery` | 透视卡片交接 | 用前后关系、投影间距和局部越界表现纵深。 | sky → shadow → project → overlap → patch → contrast | card-gallery |
| `reprise` | 重用构图并替换局部符号 | 观众沿熟悉的路线读到新的词与图形。 | repeat → oval → stroke → contrast | dot-variation |
| `return` | 覆盖上一页并回到开头 | 复用竖幅与色块，在第二次出现时留下变化。 | crop → repeat → patch | portrait-return |
| `end_title` | 黑场微缩标题 | 用很小的活动区结束高密度画面。 | patch → cut → track → settle | black-title |
| `accent_variation` | 在复现的留白处补一笔 | 相同版式中用局部差异提示第二遍。 | stroke | return-accent |

Every primitive is tagged with the scene-contract slot it fills:

| Slot | Primitives |
| --- | --- |
| drivers | `onset`, `beat_frame`, `contrast`, `stroke`, `focus`, `hold`, `track`, `cut`, `bend`, `settle` |
| structure | `crop`, `overlap`, `wipe`, `repeat`, `project` |
| source | `patch`, `rule`, `oval`, `arc`, `sky`, `shadow` |
| effects | `displace` |

Rules for using the library on new work:

- Expand `cue.method → methods[id].steps → primitives[op]` and keep step order. Step ids are unique within
  a cue; a step's `bind` wires an input to the output of an earlier step of the same cue.
- Parameters override in one direction: primitive default → method step `settings` → cue step
  `parameters`. Types and units come from the primitive.
- A cue may `include` a subset of steps, together with the upstream steps they bind to; frame ranges are
  zero-based and half-open, at the study's frame rate.
- Evidence is measurement, kept apart from advice: read `unit` with every sample, and `canvas` and `scope` where given. A
  displacement measured on the 384 px analysis frame is a fifth of the same move at 1920 px.
- Ink roles (`accent`, `highlight`, `secondary`, `shadow`, `ground`) replace the film's colours; map them
  to the project's own palette, never copy the film's.

Whole-frame measurements in the study use one recipe, reusable for any composition check: area-average
the frame to 384 x 216 in 8-bit RGB; luminance is `0.2126 R + 0.7152 G + 0.0722 B`; dark is below 70 and
light above 215; orange needs R > 170, 55 < G < 195, R − G > 45 and G − B > 40; blue needs B > 125,
B − R > 60 and B − G > 40; a pixel has changed when the mean absolute difference of its three channels
from the previous frame exceeds 15. Percentages are of the whole analysis frame, not of an object mask.

## Visual kits

`visual-kits.json` holds five kits as data: use and avoid cases, layer order, palette rule with the
source's defaults labelled as defaults, laws (with a metric, range and unit where the law is a number) and
the catalog effects each kit draws on.

| Kit | Source | Measured laws | Effects |
| --- | --- | --- | --- |
| `analytical_grid` | Cartographic and data-analysis FUI grids | — | `glow` |
| `chromatic_studio` | Spot Studio x Felipe Pantone, Prisma Scissura / Art & Eyewear Collide | empty_area_pct ≥ 70 percent; spectrum_height_pct 20–24 percent; caustic_peak_pct 10–14 percent | `chromatic_aberration`, `glow`, `film_grain` |
| `industrial_slice` | Ticcle, Into Clarity (graphic realism) | subject_width_pct 50–60 percent; slice_area_pct 8–15 percent; marquee_opacity 0.4–0.6 ratio | `glow`, `scanlines`, `threshold` |
| `inspection_boxes` | specimen.bizar.ro (Luis Bizarro, WebGPU/WGSL) | flash_decay_s 0.09–0.11 second | `find_edges`, `posterize`, `threshold`, `gradient_map`, `pixelate`, `film_grain`, `invert` |
| `reion` | International-style grid x acid editorial cosmology motion | dissolve_frames = 13 frame | `photomosh`, `ionization`, `scanlines`, `chromatic_aberration`, `film_grain` |

What carries over is the law and the layer order, never the skin: every kit's colours, copy and
full-screen effects are its source's version. Two laws recur across kits and apply to any layered
composition: an accent effect stays local (a stated share of the frame), and nothing goes full frame at
full opacity in normal blend; render it as a layer and add it at low opacity with screen, multiply or
soft light.

## Recreating a reference shot

1. Measure before building: record source frame rate, time origin, crop, resolution and the first and
   last frame ids; sample every unknown value from the reference.
2. Split the shot into layers by occlusion, depth and motion, track a landmark on each moving layer, and
   split a plate wherever measured transforms diverge.
3. Choose the medium per layer from the physical cue:

| Reference cue | Construction |
| --- | --- |
| Wave crests occlude troughs, splashes cast shadows, ripple reflections travel | 3D water surface (simulated waves, contact ripples, particles for spray) |
| Lines bend behind glass, a bright caustic moves on a receiver | 3D glass with refraction and a lit receiver |
| Fog or smoke hides distant objects first and thins as the camera moves | 3D volume |
| Focus crosses depth planes, near and far landmarks slide at different rates | Layers at real depths with a moving camera or focus distance |
| Flare ghosts track a light as the camera turns | Drive the flare from the light's projected position |
| Rainbow bands change with viewing angle | Thin-film material on a 3D surface |
| A highlight rakes across flat artwork | Light the artwork on a plane in a 3D scene |
| Flat fills and crisp silhouettes | 2D shape and text layers |
| A boundary reveals art without changing perspective | 2D mask or wipe |
| Tone follows luminance, grain stays screen-sized, blocks jump on exact frames | 2D grading, grain or glitch on that layer |

4. Check generated and matted assets at 1:1 before compositing (symmetric starbursts, round spots, straight
   cut edges, matting halos) and test alpha on light and dark grounds.
5. Accept with independent evidence: the metric used to tune a value is not the one that accepts it; add
   edge shape, local motion and a blind side-by-side, original above and recreation below.
6. Tick the detail checklist only after matching layer, strength and timing, and mark absent techniques as
   not applicable: per-layer chromatic split, grain, flicker, frame holds and stepped time, motion smear,
   dry-brush breaks, glitch blocks and slices, pixel sort and stretch, light leaks, flares, halation,
   vignette, focus changes.

The toolkit's rule that a technique enters the library only on its second, general use is not adopted:
finished work is folded back into the pipeline at once.

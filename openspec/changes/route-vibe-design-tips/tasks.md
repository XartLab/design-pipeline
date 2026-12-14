# Tasks

## 1. Route

- [x] 1.1 Add the `companion` basis to route validation, with a required `tip` and an action that names the tip file
- [x] 1.2 Add 32 practices, one per tip and note, each with cues, a Chinese example and a check
- [x] 1.3 Remove cues that collided with existing practices; every id, example and cue reaches its own practice

## 2. Registry and guide

- [x] 2.1 List `kubai-design-tips` as an optional companion with its install line
- [x] 2.2 Label companion requests on the guide page and link each to its demo
- [x] 2.3 Regenerate commands, practice guide, checks and guide requests

## 3. Verify

- [x] 3.1 `tests/job-route.test.cjs`, `tests/commands.test.cjs`, `tests/check-deps.test.cjs`
- [x] 3.2 Where the companion is installed, every named tip file exists
- [ ] 3.3 Blind run: one request per category with and without the route, on a product-like page

## 4. A page per tip on the guide

- [x] 4.1 Tips section: index of all 32, one page each with the comparison, the prompt and the request
- [x] 4.2 `scripts/build-tip-pages.cjs`: names and headings committed, full text into a git-ignored local file
- [x] 4.3 Comparisons register themselves (`GuideTips.add`), play in a loop, pause while the reader uses them, and follow the page's motion switch
- [x] 4.4 A comparison for every tip, built from its own values (30 tips, 2 notes)
- [x] 4.5 Browser tests: every tip has a page whose title and request route to it; autoplay, controls and the motion switch
- [x] 4.6 Every guide comparison plays by itself, the older 28 included; the guide tests pin the motion setting.
- [x] 4.7 A comparison rebuilt from a reference the user picked (keshav's storage scanner) sits beside the tips as `storage-scan`.
- [x] 4.8 `scripts/fetch-tip-demos.cjs` copies each tip's own demo page to the machine (git-ignored); a tip page shows it above our comparison when it is there.
- [x] 4.9 The guide loads the tool's rule functions as `GuideRules` (generated); 14 comparisons call them for inner radius, tilt, curvature, hover delays and safe zone, ripple, book fan, list stagger, overlay, feedback, wait and control choice, and menu and tooltip placement.
- [x] 4.10 A tip page uses the skill page's template (when to use, what it changes, prompt folded, requests, notes column); the original demo and our comparison are two views of one card.
- [x] 4.11 One bar on every tip comparison (重播, 暂停, 0.25× 慢放) driven by a shared clock; sliders, selects, extra buttons and the motion switch are gone, variants come with the replays.
- [x] 4.12 The tips index uses the skill page's template (header, content column, notes column) with a category filter; cards still play each tip's demo where it is on the machine.

# Gemini Frontend Design

`design-pipeline` ships Google's `gemini-frontend-design` skill from
[`google-gemini/demolab`](https://github.com/google-gemini/demolab/tree/main/skills/gemini-frontend-design)
as a byte-preserved snapshot: `vendor/gemini-frontend-design/upstream/skills/gemini-frontend-design/UPSTREAM-SKILL.md`
with its Apache-2.0 `LICENSE`. Revision, file count and tree hash live in
`vendor/gemini-frontend-design/manifest.json` and `sources.lock.json`; `npm run sources:update` moves it
to upstream HEAD.

The upstream file is short and written as absolute rules. This guide is the part that runs inside the
pipeline: it keeps the three ideas we did not already state as plainly, and it maps every other rule to
the owner we already have. Upstream bans are defaults here. They never fail a stage or gate on their
own (rubric policy: named colors, fonts, punctuation and layout families are advisory), and this guide
is an ablation layer (`evals/ablation/layers.json`, `gemini-frontend-design`) so it has to earn its
place by measurement like the others.

## When to open it

- A web page or site is built or redesigned from a brief: landing, product, storefront, event,
  portfolio, long-form story, news front, blog, docs, dashboard, tool, resume.
- Before choosing the opening screen, and again at the pre-delivery check.

Not for app screens inside a product shell (use the Taste app-screen route and interface discipline),
film, posters or print sheets. When a project `DESIGN.md` or confirmed direction exists, it wins over
every default below.

## 1. Decide the opening format first

Classify the page before drawing anything, and record the class in the design brief.

| Class | Examples | Opening screen |
| --- | --- | --- |
| Content or workspace | news front, blog, docs, search or directory index, dashboard, analytics console, utility tool, minimal resume | Opens straight into the live content: masthead plus story grid, the workspace, the document sheet. No marketing hero, nothing real pushed below a `100vh` banner. Masthead scale and lead imagery carry the first viewport. |
| Earned hero | brand, product, storefront, event, portfolio, long-form story | A hero, but not the 50/50 split (half-width `<h1>` + paragraph + two buttons + rule + 3-4 stat columns beside a media box). Headline and lead visual own the full width, the center or the depth of the viewport. |

Hero copy limits when a hero is earned: the `<h1>` plus at most one or two short lines (about 25
words), one primary action or an immediate interactive canvas, and no KPI or spec strip along the
bottom. Display type can be architectural (`clamp(3.5rem, 7.5vw, 8rem)`, line height 0.9-1.0 when the
word count allows); it does not count against the body size budget.

This decision feeds the existing `template-pattern-density` rule: a 50/50 hero with a stat strip is one
of the familiar skeletons that rule counts.

## 2. Hero spatial menu

Four directions to adapt, combine or replace. Never assign them by business type, and never let the
menu stand in for the three-source direction method or a confirmed reference.

1. Centered monumental headline over a wide stage: a display `<h1>` spanning 70-92% of the viewport
   (optionally with a cutout, live tile or animated token set inline between its words), one or two
   centered lines and one action, above an 80-100% wide interactive workbench or preview that is
   visible above the fold.
2. Full-bleed takeover: edge-to-edge photography, portrait or a live canvas from `top: 0` behind a
   borderless header, type and action placed in a high-contrast clearing (lower third or dead center)
   rather than under a muddy full-screen scrim.
3. Layered depth: monumental lettering behind a central cutout subject or object (`z-index` layering),
   title and action anchored on the lower horizon.
4. Wall-to-wall poster: tightly stacked oversized type over color-blocking, edge-bleeding shapes or a
   corner-to-corner diagonal.

Below the fold, keep the opening's color conviction and craft to the footer; vary pacing (full-bleed
stage, tool, asymmetric editorial split, focused reading) instead of dropping into three-column card
rows after the first screen.

## 3. Typography defaults

Defaults for Latin-script web pages, overridden by the brief or project system:

- Two families at most: one versatile sans across weights, or one deliberate pairing. Choose by the
  subject's character; a display serif with a generic sans is a reflex to justify, not a default.
- Numbers in prices, timers and counts: `font-variant-numeric: tabular-nums` on the body face rather
  than a third monospace family.
- Body scale of three sizes below the hero (heading, body, small); subheads, buttons and labels differ
  by weight, family or color, not by invented 20-24px steps. A fourth size when a dense dashboard or
  data table was asked for. The hero `<h1>` and the brand wordmark are exempt.
- All body paragraphs and lists at one size (no oversized `.lead` above smaller paragraphs, no
  caption-size bullet lists), prose at or under 65ch, display tracking tightened (-0.02em to -0.05em).
- Nothing under 13px above the fold. The audit floor (`audit.font-size`, 12px) stays the gate; 13px is
  the above-the-fold default.

Exceptions this pipeline keeps:

- CJK pages follow [cjk-typography.md](cjk-typography.md): a CJK family plus a Latin family is one
  pairing, not two of the budget; sentence case and display tracking do not apply to Han text; full-width
  punctuation including `——` stays.
- Code, documentation, terminal and trading surfaces (for example a market terminal) may use a
  monospace family for data, which upstream also allows; the Impeccable rule against monospace "only
  to signal technical" still applies elsewhere.

## 4. Rule map

Status: **covered** (an existing owner already says it; follow the owner), **default** (adopted
here as an overridable default), **advisory** (named in `fashion-tell-advisory`, preference severity),
**not adopted** (with the reason).

| Upstream rule | Status | Owner or reason |
| --- | --- | --- |
| Honor an explicit style; otherwise derive palette and rhythm from the subject's real materials and audience | covered | `product-grounded-signature`, design-synthesis, Taste routes |
| Avoid reflex beige/cream with rust or terracotta | covered | `fashion-tell-advisory` (warm cream with a clay accent) |
| Avoid reflex dark slate with neon purple glow | advisory | Added to `fashion-tell-advisory`; Impeccable already challenges neon glow |
| Single-line desktop nav, wordmark stronger than links, hero bleeds to `y = 0` behind a borderless header, scrolled header gets separation | default | This guide; collisions are caught by `responsive-content-integrity` |
| Theme tokens for background, secondary surface, text, muted text at AA, one accent; status colors only for state | covered | Project `DESIGN.md` tokens, `design-system check`, `contrast-and-legibility` |
| Two families, tabular numerals instead of a third mono face | default | Section 3, with the CJK and terminal exceptions |
| Typeface chosen by subject; display serif plus generic sans is a reflex | advisory | Added to `fashion-tell-advisory` |
| Three body sizes, fourth only for dense data; hero and wordmark exempt | default | Section 3; `audit.font-size` with a declared `fontSizes` scale enforces whatever scale the project declares |
| One body size for paragraphs and lists, 65ch, tight display tracking | default | Section 3; `audit.line-length` measures the declared ceiling (80ch default) |
| Sentence case labels, no tracked-out all-caps micro labels | advisory | Template chrome in `fashion-tell-advisory`; not applicable to CJK |
| Content formats open into content; hero only when earned; no 50/50 split | default | Section 1; feeds `template-pattern-density` |
| Hero copy at most about 25 words, one action, no KPI strip | default | Section 1; Impeccable "hero-metric template" |
| Four hero spatial directions | default | Section 2, as a menu only |
| Kinetic hero type legible at rest, honors reduced motion | covered | `content-available-without-motion`, `reduced-motion-path`, `audit.reduced-motion` |
| Same ambition below the fold, no generic card rows after screen one | covered | `cohesive-design-world`, `template-pattern-density` |
| Custom imagery, one per item, matched aspect ratios, no guessed URLs or machine paths | covered | Image provider route, compositing contract, Impeccable "real imagery or no imagery" |
| Scroll moments only where they tell the story; native scroll on tools, feeds, data | covered | [animation-opportunity-and-review.md](animation-opportunity-and-review.md), `verify interaction` scroll scenes |
| Transitions 140-240ms ease-out, named properties, never `transition: all` | covered | Motion gate, [good-css.md](good-css.md), emil-design-eng |
| No eyebrows or kickers above headings | covered | Impeccable contract (the one ban) |
| No decorative chips or badges over headings, images or cards | advisory | Template chrome in `fashion-tell-advisory`; real status cells in data tables stay |
| One primary CTA per section; non-button controls for modes and filters; no nested cards | covered | Impeccable defaults (nested cards), interface discipline (controls), `controls-are-real-and-operable` |
| No decorative `01`/`02`/Roman numbering, fake "LIVE"/"SCROLL" cues, rotated edge text | advisory | Added to template chrome in `fashion-tell-advisory`; Impeccable "section number above every block" |
| Direct customer copy, no filler words, benefits before specs | covered | `content-specificity`, interface discipline `better-writing` |
| No `<br><em>` italic headline splits | advisory | Template chrome in `fashion-tell-advisory` |
| No em-dashes or spaced en-dashes in generated copy | not adopted | Punctuation is preference-only by rubric policy, and Chinese copy uses `——` correctly. Avoid dash-heavy English filler as a writing matter, never as a gate. User text is always kept verbatim. |
| Pre-delivery checklist | default | Section 5 |
| Rendered critique on desktop (above and below the fold) and 390x844 phone | covered | `verify` capture viewports (1440x900, 390x844) and the visual review record in `qa.md` |

## 5. Pre-delivery pass

Run once, fix in one focused pass, and record findings in the existing `qa.md` review record. These are
review prompts, not a new gate.

1. Opening format matches the class from section 1; an earned hero bleeds to `y = 0`, stays inside its
   copy limits and has no stat strip.
2. Families and the body scale match section 3 or the project's declared scale; nothing under 13px above
   the fold.
3. Template chrome: no eyebrows, no decorative chips, numbering or fake telemetry, one primary action
   per section, no nested cards.
4. Copy leads with benefits, headlines are whole, transitions name their properties, reduced motion is
   honored.
5. Look at real renders: desktop first viewport, desktop scrolled sections at true viewport height, and
   390x844. Single-line nav, clean scrolled header, no collisions, no horizontal overflow, no clipped
   display words. Technical checks passing is Component Conformance; whether it looks right is Visual
   Acceptance and stays with the owner.

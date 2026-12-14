## ADDED Requirements

### Requirement: A companion practice hands over to one whole tip

The command router SHALL accept a practice whose basis is `companion`. Such a practice SHALL name
one tip of the installed `kubai-design-tips` skill, and its action SHALL direct the agent to read
that whole file and follow it, including the questions it asks first, its report and its own
check list. The package SHALL NOT contain the tip's text.

#### Scenario: A request names what a tip is about

- **WHEN** the request is "发票号被省略号截掉后看起来都一样，处理文字溢出"
- **THEN** the route is `break` with practice `kubai-text-overflow`, and the action names `tips/029-text-overflow.md` and its demo address

#### Scenario: An effect with no bundled practice

- **WHEN** the request asks for liquid glass, a shockwave glow or a holo card
- **THEN** the owning command is returned with the matching companion practice

#### Scenario: The companion is not installed

- **WHEN** the tip file named by the action is missing
- **THEN** the agent offers the install line from the companion registry and does not improvise the tip

#### Scenario: A malformed companion practice

- **WHEN** a companion practice has no `tip`, or its action does not name that tip's file
- **THEN** the command catalog fails to load

### Requirement: The guide gives every companion tip a page

The command guide SHALL have a Vibe Design Tips section with one page per companion practice. A page SHALL show a before/after comparison built from the values the tip states, then the tip's prompt, then the request that routes to it. The comparison's title and request SHALL route to that companion practice, and its explanation SHALL say which part of the tip it leaves out.

#### Scenario: Opening a tip

- **WHEN** a reader opens a tip's page
- **THEN** the comparison, the prompt or its headings, and the request are shown in that order

#### Scenario: The full text is not installed

- **WHEN** the git-ignored prompt file written by `scripts/build-tip-pages.cjs` is absent
- **THEN** the page shows the tip's section headings and where the text is installed, and no tip text is read from the repository

### Requirement: A tip page uses the skill page's template

A tip page SHALL have the sections and the notes column of a skill page: when to use it, what it changes, the prompt folded behind one row, the requests, and beside them the command, the skill that owns it with related tips, and the sources.

#### Scenario: Reading a tip after a skill

- **WHEN** a reader goes from a skill page to a tip page
- **THEN** the headings, the column widths and the notes column are in the same places, and the prompt opens only when asked

### Requirement: The tips index uses the skill page's template

The tips index SHALL have a skill page's header, content column and notes column. It SHALL group the tips by category, filter them by category in place, and, where the demo copies are on the machine, play each tip's demo in its card while the card is on screen.

#### Scenario: Filtering by category

- **WHEN** the reader picks a category
- **THEN** only that category's tips remain, and the choice is still set when they come back from a tip

#### Scenario: A fresh checkout

- **WHEN** the demo copies are absent
- **THEN** the index lists every tip by number and name with no network request

### Requirement: A tip page shows the author's own demo when it is on the machine

`scripts/fetch-tip-demos.cjs` SHALL copy each numbered tip's demo page and the files it loads from vibedesign.tips into git-ignored paths. A tip page SHALL show that copy as the first view of the comparison card when it is present, with the comparison one tab away and only the view on screen loaded, and SHALL read nothing of it from the repository.

#### Scenario: The demos were fetched

- **WHEN** the reader opens a tip whose demo copy is on the machine
- **THEN** the card opens on the original demo, the comparison is one tab away, and the choice holds on the next tip

#### Scenario: A fresh checkout

- **WHEN** the demo copies are absent
- **THEN** the page shows the comparison, the prompt or its headings, and the request, with no network request

### Requirement: A tip comparison plays by itself under one bar

A tip comparison SHALL start without a click and repeat while it is on screen and the reader is not using it. Its bar SHALL be the skill examples' bar and nothing else: replay, pause, and quarter speed. Pause and quarter speed SHALL act on everything the comparison does (frames, timeouts, CSS and Web Animations) through one clock. A variant of a comparison SHALL be shown by the replays in turn, not picked from a control.

#### Scenario: The reader takes over

- **WHEN** the reader uses the comparison
- **THEN** the loop waits until they have been idle for a few seconds

#### Scenario: Paused

- **WHEN** the reader presses pause
- **THEN** the comparison's clock stands still, nothing replays, and whatever the reader does in the stage applies at once; replay or continue starts it again

#### Scenario: Quarter speed

- **WHEN** the reader presses quarter speed
- **THEN** the comparison's clock runs at a quarter of real time, its animations play at that rate, and a replay comes only after the full run

#### Scenario: A comparison finishes or is left

- **WHEN** an animated comparison has settled, or the reader leaves its page
- **THEN** it requests no further animation frames

### Requirement: A guide comparison takes a rule the tool has from the tool

The guide SHALL load the tool's rule functions (`skill/tools/room-model` and `skill/tools/rule-model`) as `GuideRules`, generated by `scripts/build-commands.cjs` from those two files. A comparison whose behaviour one of those functions decides SHALL call it and SHALL NOT write the same rule out again.

#### Scenario: The rule changes in the tool

- **WHEN** a rule function changes and `scripts/build-commands.cjs` runs
- **THEN** the comparisons that call it show the new behaviour with no edit of their own, and `scripts/build-commands.cjs --check` fails until it has run

#### Scenario: A comparison writes a rule out again

- **WHEN** a tip comparison file contains the book fan, the ripple falloff or the triangle test written out by hand
- **THEN** the guide test fails and names the file

## ADDED Requirements

### Requirement: Interaction audit measures every opened view

At each viewport of an audit probe the verifier SHALL open every visible tab and declared switch,
nested ones included, scroll the vertical scroll regions of what opened, and read the overflow codes
again at each stop. It SHALL report only what the resting audit did not, marked `pass: "views"`.

#### Scenario: Text is cut behind a tab

- **WHEN** a page passes at rest but cuts text in a tab, a nested tab, a switched view or a row that
  exists only after scrolling
- **THEN** each SHALL be a finding that names the view and scroll stop, with selector, value and fix
- **AND** the verifier SHALL NOT record a gate pass.

#### Scenario: A tab does not open

- **WHEN** a tab stays unselected after a press, is a link to another page, or the page has more views than one audit opens
- **THEN** the pass SHALL fail with `audit.view-unreached` and name it.

#### Scenario: Nothing to open

- **WHEN** a page has no tab, switch, scroll region or declared tile
- **THEN** its view coverage SHALL be `not-applicable` and SHALL NOT fail the audit.

### Requirement: Numbered capture walks drawn frames

Before `evidence refs` numbers a page it SHALL scroll through it, leaving each step only after the
browser has drawn it, so content that loads or is added on scroll is present in the capture.

#### Scenario: The browser draws late

- **WHEN** a page has a lazy image and content appended near its end, and a frame takes longer than
  the fixed pause
- **THEN** the capture SHALL still contain both.

### Requirement: A board declares its tiles and they are filled

A page with two or more tab lists side by side on one screen SHALL be treated as a board; a list
inside another list's panel, or further away than one screen, SHALL NOT count. Its audit probe SHALL
declare `views.tiles`, and each tile SHALL be read for empty space and cut items in every view.

#### Scenario: Board without tiles

- **WHEN** a board's audit probe declares no tiles
- **THEN** the audit SHALL fail with `audit.board-tiles`
- **AND** native completion SHALL reject a row that claims otherwise.

#### Scenario: Empty space or a half-shown column

- **WHEN** an empty rectangle against a corner of a tile is larger than its `maxBlank`, or a column
  header or declared item is only partly shown
- **THEN** the audit SHALL fail with `audit.blank-area` or `audit.cut-item`
- **AND** a tile showing its declared `empty` message SHALL NOT fail for empty space.

## ADDED Requirements

### Requirement: Words are checked for dashes and generated tells

`words check` and `film check` SHALL check narration lines, on-screen cards and page copy. An em dash, or an en dash or double hyphen used as a dash, in English copy SHALL fail `words-dash`; a range between two numbers and the Chinese double dash SHALL pass. Generated tells in English and Chinese SHALL warn `words-tell`.

#### Scenario: Dash in a narration line

- **WHEN** a narration cue's line contains an em dash
- **THEN** the storyboard check SHALL fail with `words-dash`

#### Scenario: Chinese tell

- **WHEN** page copy reads 不仅仅是一款产品，更是一种生活方式
- **THEN** `words check` SHALL warn `words-tell` for the 不是 X 而是 Y shape

### Requirement: Words keep to the narration, line and card budgets

Narration over runtime x 4/3 words (110-140 words a minute beyond 3 minutes), a line over 9 words, a card over 6 words, and a card legible for less than 0.6 s + 0.25 s a word SHALL warn, with 2 Chinese characters counted as a word.

#### Scenario: Card read too fast

- **WHEN** the layout capture sees a three-word card legible for 0.2 s
- **THEN** the composition step SHALL warn `words-card-short`

### Requirement: Sparks are dealt fresh for each project

`film spark` SHALL deal hands of one place, form, medium, constraint and sound each, the same hands for the same seed, and SHALL leave out entries the project's `evidence/sparks.json` records unless an axis is spent.

#### Scenario: Second deal

- **WHEN** `film spark` runs twice on one project
- **THEN** the second deal SHALL share no place with the first

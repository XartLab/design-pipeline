## ADDED Requirements

### Requirement: Reference sites are read into a feature tree

`reference features --url --output` SHALL read a product site's public pages without a model and write products, sections and capabilities, each with its page, a hash of its text and the reading date. It SHALL report relations only as `documented`, with the sentence they come from, and SHALL list every page it did not read with the reason.

#### Scenario: A rail links every product

- **WHEN** every product page ends with the same block linking to all other products
- **THEN** the block SHALL add no relation and no capability, and the repeated links SHALL be counted as ignored

#### Scenario: A sentence links two products

- **WHEN** one page says that a fill can be opened in another product and links to it
- **THEN** one `documented` relation SHALL go from that capability to that product with the sentence

#### Scenario: A function is only named

- **WHEN** a heading in a feature list has no text under it
- **THEN** its name SHALL be kept as a capability of the section or page above it

#### Scenario: Unread pages

- **WHEN** a page is disallowed by robots.txt, answers an error, needs a browser or exceeds the limit
- **THEN** it SHALL be listed as unread with that reason and not as an absent feature

#### Scenario: The entry cannot be read

- **WHEN** the entry is a challenge page, answers an error or has no readable text
- **THEN** the command SHALL exit 1 with the matching `REFERENCE_*` code and write nothing

### Requirement: Drafted rules are not evidence

`reference features --input --id` SHALL draft a rule map and its freeze for one node, with the site's sentences as `documented` claims and relations as `hypothesis` rules, all marked `draft`. The matcher SHALL report a drafted rule as `unreviewed` whatever was observed.

#### Scenario: Candidates from a draft

- **WHEN** a draft is mapped to a project without an adapter
- **THEN** candidate files SHALL be listed and every rule SHALL be `unreviewed`

#### Scenario: A draft reaches an adapter

- **WHEN** `--adapter` is passed with a map that still holds drafts
- **THEN** the run SHALL stop before loading the adapter and name the rules

#### Scenario: The tree was edited

- **WHEN** a capability's text no longer matches its hash
- **THEN** drafting SHALL be refused

#### Scenario: A child product is only reachable through an opened product

- **WHEN** a product page links to a descendant product that is absent from the homepage and sitemap
- **THEN** the reader SHALL follow that branch within its global page limit and record its discovery URL; nested headings and leaf IDs SHALL remain navigable

#### Scenario: A node is selected

- **WHEN** the reader drafts a section that has child sections
- **THEN** the map SHALL preserve the selected unit, descendant rules and the rule-to-node and relation identities in its freeze so later observations can be attributed to the correct feature

#### Scenario: Observations belong to different objects

- **WHEN** a reviewed relation's bound observations match two different object identities or only one event
- **THEN** its coverage SHALL stay documented; it SHALL be wired only when two ordered events share the reviewed identity, and verified only for a complete, untruncated witness in that passing case

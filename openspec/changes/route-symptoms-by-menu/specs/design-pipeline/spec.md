## ADDED Requirements

### Requirement: Give the agent a menu when keywords cannot decide

The command router SHALL return every built command with one example ask when no keyword matches a request, or when one bare topic word is the only match. The agent SHALL choose from that menu by symptom and route again with the chosen command before asking the user.

#### Scenario: No keyword matches a described symptom

- **WHEN** a request without a command name matches no routing keyword
- **THEN** the result is `needs-clarification` with a `menu` of every built command
- **AND** its instruction tells the agent to choose a command and route again with its name

#### Scenario: Only a topic word matches

- **WHEN** one bare topic word inside a longer request is the only evidence for a command
- **THEN** the result stays `ready` and carries `confidence: low` with the same menu

#### Scenario: The route is already decided

- **WHEN** a practice cue, several keywords or an explicit command decides the route
- **THEN** the result carries neither `confidence` nor `menu`

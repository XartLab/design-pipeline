## ADDED Requirements

### Requirement: Interaction audit measures buttons moved by field errors

An audit probe MAY declare `formErrors`. The verifier SHALL then leave every visible text field that
has a submit button, at each viewport, and compare the button's place in the window before and after.
Movement of 4 px or more SHALL be an `audit.form-error-shift` finding. The verifier SHALL NOT click
the button or press Enter, and SHALL stop a form that submits itself while it is measured.

#### Scenario: An error pushes the button

- **WHEN** leaving a field, as it was or holding one letter, moves its submit button 4 px or more
- **THEN** the field SHALL be a finding with both selectors, the distance, the viewport and a fix
- **AND** the verifier SHALL exit 2 and SHALL NOT record a gate pass.

#### Scenario: The error has reserved room

- **WHEN** an error appears in a line that was already reserved
- **THEN** the coverage SHALL pass at every viewport with the number of fields measured and a `blind`
  list of what was not.

#### Scenario: The page moves, warns or submits on its own

- **WHEN** the page autofocuses a field, animates the form in, opens a browser dialog, or submits the
  form when a field changes
- **THEN** the pass SHALL finish and report only movement caused by leaving a field.

#### Scenario: Nothing to measure

- **WHEN** the page shows no text field in a form with a visible submit button, or a modal dialog covers the form
- **THEN** the pass SHALL fail and say so.

#### Scenario: Declaration is malformed or absent

- **WHEN** `formErrors` is not an object, has an unknown key, or `settleMs` is out of range
- **THEN** the probe SHALL be rejected before a browser starts
- **AND** a probe without `formErrors` SHALL be measured as before.

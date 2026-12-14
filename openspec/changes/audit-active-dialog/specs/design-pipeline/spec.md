## ADDED Requirements

### Requirement: Audit the active interaction surface

The interaction audit SHALL use the active native modal dialog for visibility checks while its document is blocked. It SHALL keep checking visible defects inside the dialog and on ordinary non-modal pages.

#### Scenario: Search opens with focus in the field

- **WHEN** a native modal is open over a scroll-locked page
- **THEN** background controls and text outside that dialog do not produce visibility findings
- **AND** clipping and focus defects within the dialog remain reportable

#### Scenario: An indicator is already drawn

- **WHEN** the initial capture already has a focus indicator and a forced focus state leaves it unchanged
- **THEN** the audit records an unavailable resting comparison if the indicator clears the contrast floor
- **AND** a missing or faint indicator still fails

#### Scenario: A neighboring element is clipped

- **WHEN** an element extends beyond an ancestor that clips overflow
- **THEN** only its painted portion contributes to uncertain text contrast on adjacent content

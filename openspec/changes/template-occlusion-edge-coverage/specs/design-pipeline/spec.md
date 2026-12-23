## ADDED Requirements

### Requirement: Distinguish faint edge pixels from occlusion
Template verification SHALL derive expected glyphs and geometry at the configured ink threshold. For occlusion only, an expected pixel SHALL count as retained if its same-position black and white paint difference reaches half the ink threshold rounded down, with a minimum of one.

#### Scenario: Edge antialiasing
- **WHEN** an expected pixel still responds at half the threshold
- **THEN** it counts as retained without widening the geometry mask.

#### Scenario: Opaque cover
- **WHEN** a plate blocks the paint swap entirely
- **THEN** those pixels count as lost under the existing area and share limits.

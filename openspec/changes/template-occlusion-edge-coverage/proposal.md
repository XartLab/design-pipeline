## Why
The dossier and essay fixtures showed false occlusion findings when Chromium rasterized thin glyph edges differently on isolated and composited backgrounds.

## What Changes
Use the existing black and white image pair to distinguish attenuated edge pixels from missing ink. Preserve the geometry mask, occlusion limits, public options and report.

## Impact
Only template browser verification changes. This refines the pixel comparison independently of the screenshot batching change.

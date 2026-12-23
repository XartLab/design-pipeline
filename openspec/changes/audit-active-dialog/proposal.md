# Measure the controls a visitor can use

## Why

Opening search in the frontend guide locks scrolling and focuses a text field. The audit reports clipped content behind the dialog, calls the existing focus outline missing and counts a clipped control in one comparison as paint over the other.

## What Changes

- Scope visibility checks to the active native modal dialog while the browser makes the rest of the page inert. Leave ordinary dialogs and document-wide checks alone.
- Distinguish a focus indicator present at capture from a missing one. Preserve evidence when a resting comparison is unavailable, without blurring the field.
- Use the visible portion of a painted box when checking overlap.

## Impact

The existing interaction audit and its browser tests change. Commands, thresholds, report formats and user steps stay the same.

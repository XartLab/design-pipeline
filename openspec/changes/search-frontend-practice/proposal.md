# Find a frontend fix by its symptom in the skills guide

## Why

The guide cannot find the exercises available in the skill. Pressing Enter to confirm a Chinese input candidate can also navigate away from the search field before the user finishes typing.

## What Changes

- Derive the guide's searchable examples, commands and provenance from the existing practice catalog. Keep the Chinese instructions in the documentation.
- Link a specific example, a change and a check from the existing guide and search dialog. Keep the guide usable from a local file.
- Respect text composition, keyboard selection and focus restoration. Run the browser checks with an isolated Windows profile that includes the local application data directory.

## Impact

The guide and its existing build and QA paths change. Skill loading, routing, runtime dependencies and publication permissions stay the same.

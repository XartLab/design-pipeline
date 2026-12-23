# Route copied commands and their plain-language requests

## Why

Only nine of the eighteen requests copied from the frontend guide reached the advertised command when passed to `route --commands`. The router scored the arguments without recognizing its own invocation prefix. Several common component tasks also lacked a specific implementation and check.

## What Changes

- Recognize an explicit Design Pipeline command at the beginning of a query. Keep topic selection inside that command and avoid guessing when the command name is invalid.
- Cover selection binding, table sorting and refresh recovery. Give every installed command a focused action and check, with shared source data for the full and Light skills.
- Route a guide title, its plain request and its copyable invocation consistently. Keep unrelated examples out of the response.

## Impact

The existing command registry, routing, generated reference and guide examples change. No new command, required input, workflow or dependency is introduced.

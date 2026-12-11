# Proposal: PrimeReact and Flowbite as governed UI libraries

## Why

`frontend-stack-registry.json` governs which UI libraries `frontend-stack resolve-stack` can select
(15 entries). ibelick/ui-skills lists component libraries that people ask for by name; two of them
have an explicit MIT license on GitHub and a clear stack shape, and were missing: PrimeReact (React,
no required styling) and Flowbite (Tailwind CSS based, any framework).

## What changes

- `uiLibraries` gains `primereact` and `flowbite`; `REQUIRED_UI` in `frontend-stack-core.cjs` is the
  governed list and gains the same two ids.
- `component-source-catalog.json` gains one source record each, with the GitHub license API,
  license file and license blob as evidence, as every other registry source has.
- `web-project-core.cjs` `UI_SETUP` gains the install command of each.

## Reused

The registry schema, `resolveFrontendStack` blockers (`frameworks`, `requiredStyling`), the source
completeness tests that derive their expectations from the registry. No new gate, receipt, schema id,
CLI command or flag.

## Out of scope

Fluent UI, Shopify Polaris (GitHub reports `NOASSERTION`) and Ariakit (no license detected by the API)
wait for license evidence. Icon libraries are not added: no registry of them exists and a new one
would be a parallel structure.

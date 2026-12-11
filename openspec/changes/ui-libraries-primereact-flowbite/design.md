# Design

- `primereact`: `frameworks: ["react"]`, no `requiredStyling` (it ships its own themes and an unstyled
  mode), `sourceId: primefaces/primereact`, install `npm install primereact`.
- `flowbite`: `frameworks: ["agnostic"]`, `requiredStyling: ["tailwindcss"]`, `sourceId:
  themesberg/flowbite`, install `npm install flowbite`.
- Catalog records copy the shape of `source/mantinedev/mantine`: `reference-link`, verified MIT with
  the three evidence URLs, and the same unpinned-inventory `licenseScope`. License blob SHAs were read
  from the GitHub license API on 2026-12-11.

## Compatibility

Existing ids and decisions are unchanged. The governed-set check now expects 17 ids.

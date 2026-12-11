## ADDED Requirements

### Requirement: PrimeReact and Flowbite are governed UI libraries

The frontend stack registry SHALL list `primereact` (React only, no required styling) and `flowbite` (any framework, requires Tailwind CSS), each with a verified MIT source record in the component source catalog and a scaffold install command.

#### Scenario: PrimeReact on another framework

- **WHEN** a stack request selects `primereact` with the `vue` framework
- **THEN** the decision SHALL be blocked with the reason that `primereact` does not support `vue`.

#### Scenario: Flowbite without Tailwind CSS

- **WHEN** a stack request selects `flowbite` with a styling other than `tailwindcss`
- **THEN** the decision SHALL be blocked with the reason that `flowbite` requires `tailwindcss`.

#### Scenario: Source evidence

- **WHEN** the source completeness checks run
- **THEN** each registry source SHALL resolve to one catalog record carrying license evidence.

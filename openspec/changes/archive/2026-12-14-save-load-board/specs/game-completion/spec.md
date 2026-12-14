# Spec Delta

## MODIFIED Requirements

### Requirement: Result label

A result SHALL have exactly one label. It SHALL be "replay" when this
puzzle was already solved on this device before this game; otherwise
"assisted" when a Check in this game found a mistake or this game was
started by loading a board; otherwise "clean".

#### Scenario: First clean solve

- **GIVEN** a puzzle never solved on this device, a game not started by
  loading a board, and no Check with mistakes
- **WHEN** the player solves it
- **THEN** the label is "clean"

#### Scenario: Assisted solve

- **GIVEN** a puzzle never solved on this device
- **WHEN** a Check finds a mistake and the player then solves it
- **THEN** the label is "assisted"

#### Scenario: Solving a puzzle again

- **GIVEN** a puzzle already solved on this device
- **WHEN** the player solves it again, by Play again or by opening it anew
- **THEN** the label is "replay"

#### Scenario: Solving a loaded board

- **GIVEN** a puzzle never solved on this device and a game started by
  loading a board of it
- **WHEN** the player solves it with no Check
- **THEN** the label is "assisted" and the personal best does not change

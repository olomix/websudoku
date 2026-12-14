# Spec Delta

## ADDED Requirements

### Requirement: Keys work after a press on the game

After a press on a cell or a keypad button, by mouse or touch, the next key
SHALL go to the game, also when a field or button of the game had the keyboard
focus before, or another site that shows the game in an iframe.

#### Scenario: Cell, then a digit, in an iframe

- **GIVEN** "Notes: off", another site shows the game in an iframe, and an element of that site has the keyboard focus
- **WHEN** the player presses an empty cell and then types 5
- **THEN** the cell shows 5

#### Scenario: Keypad, then a key, in an iframe

- **GIVEN** "Notes: off", another site shows the game in an iframe, an empty cell is selected, and an element of that site has the keyboard focus
- **WHEN** the player presses 7 on the keypad and then types 4
- **THEN** the cell first shows 7, then 4

#### Scenario: Keypad, then a key, with a field in focus

- **GIVEN** "Notes: off", an empty cell is selected, and the "Puzzle #" field has the keyboard focus
- **WHEN** the player presses 7 on the keypad and then types 4
- **THEN** the cell first shows 7, then 4, and the field stays empty

#### Scenario: A press selects no text

- **WHEN** the player presses a cell and drags over other cells
- **THEN** no text on the page is selected

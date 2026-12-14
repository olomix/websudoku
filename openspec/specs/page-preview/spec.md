# page-preview Specification

## Purpose

Defines how the game presents itself outside its own page: in link
previews, game catalogs, search results and browser tabs, without breaking
the links to single puzzles.

## Requirements

### Requirement: Plain name and description

The page SHALL present itself with the name "Sudoku", without a slogan, and
with a short factual description. The browser title and the link preview
SHALL use the same name, and the search description and the link preview the
same description.

#### Scenario: Link preview text

- **WHEN** an app reads the page to show a link preview
- **THEN** it gets the name "Sudoku" and the description "Free Sudoku in the browser. Four levels, 40,000 numbered puzzles, notes and checkpoints. No ads, no sign-up."

#### Scenario: The description stays true

- **WHEN** the puzzle catalog is counted
- **THEN** it has four levels and at least the number of puzzles that the description states

### Requirement: Preview image

The page SHALL offer a preview image of 1200×630 pixels at an absolute
HTTPS address on the game's own domain. The image SHALL show a real board in
the light theme and the word "Sudoku", and no other text. The page SHALL
give a text alternative for the image.

#### Scenario: An app shows a large preview

- **WHEN** an app that supports large link previews reads the page
- **THEN** it finds the image address, its size and its text alternative, and the image loads with that size

### Requirement: Icons

The page SHALL offer an icon for browser tabs, in a form that browsers
without support for vector icons can show too, and an opaque icon of
180×180 pixels for phone home screens. The tab icon SHALL be recognizable
as a grid with a digit at 16×16 pixels.

#### Scenario: Icon in a browser tab

- **WHEN** a browser opens the game
- **THEN** every icon address in the page loads an image

### Requirement: Shared links keep their puzzle

The page SHALL NOT name a canonical or preview address for itself, because a
static page could name only the address without a puzzle number.

#### Scenario: An app shares the page's own address

- **GIVEN** the game is open at the address of puzzle 300042
- **WHEN** an app looks in the page for an address to share instead of the one in the address bar
- **THEN** it finds none, so the link it shares still has `?id=300042`

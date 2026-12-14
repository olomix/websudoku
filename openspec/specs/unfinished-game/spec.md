# unfinished-game Specification

## Purpose

Keeps the player's unfinished game safe when a page starts with another
puzzle in its address, whether the player opened a link or the browser
loaded an old tab again.

## Requirements

### Requirement: Ask before an address replaces an unfinished game

When a page starts with the address of one puzzle while the saved game is
an unfinished game of another puzzle, the game SHALL ask whether to
continue the unfinished game or to lose it and open the puzzle from the
address. It SHALL show no board before the answer.

#### Scenario: A link to another puzzle

- **GIVEN** an unfinished game of puzzle 300001
- **WHEN** the player opens a link to puzzle 100001
- **THEN** the game asks, and shows no board

#### Scenario: A tab that could not load the newer game

- **GIVEN** a tab that shows puzzle 100001 and says that the game changed
  in another tab and could not load, and that other game is an unfinished
  game of puzzle 300001
- **WHEN** the player reloads that tab
- **THEN** the game asks before puzzle 100001 replaces the other tab's game

#### Scenario: An old tab wakes up

- **GIVEN** a tab whose page was discarded at puzzle 100001, and an
  unfinished game of puzzle 300001 played in another tab since
- **WHEN** the browser loads the old tab again
- **THEN** the game asks, and the other tab keeps its game

#### Scenario: The address of the unfinished game

- **GIVEN** an unfinished game of puzzle 300001
- **WHEN** a page starts with the address of puzzle 300001, or with no
  puzzle in the address
- **THEN** the unfinished game is restored without a question

### Requirement: What counts as an unfinished game

A saved game SHALL count as unfinished when it is not solved and its board
or one of its checkpoints has a value or a note entered by the player. When
the game cannot find out, because the puzzle of the saved game cannot load,
an unsolved saved game SHALL count as unfinished. A saved game that does not
fit its puzzle, or whose puzzle does not exist, SHALL NOT count.

#### Scenario: Nothing entered

- **GIVEN** a saved game of puzzle 300001 with only its given cells and no
  checkpoint with moves
- **WHEN** the player opens a link to puzzle 100001
- **THEN** puzzle 100001 opens without a question

#### Scenario: Moves only in a checkpoint

- **GIVEN** a saved game rolled back to its given cells, with a checkpoint
  that has entered values
- **WHEN** the player opens a link to another puzzle
- **THEN** the game asks

#### Scenario: A solved game

- **GIVEN** a solved saved game of puzzle 300001
- **WHEN** the player opens a link to puzzle 100001
- **THEN** puzzle 100001 opens without a question

#### Scenario: The saved puzzle cannot load

- **GIVEN** an unsolved saved game whose puzzle cannot load now
- **WHEN** the player opens a link to a puzzle that can load
- **THEN** the game asks

### Requirement: The question says what is lost

The question SHALL name the unfinished game with its level, puzzle number
and play time, and the puzzle from the address with its level and number.
It SHALL say that opening that puzzle loses the unfinished game, and its
checkpoints when it has any. Continue SHALL be the default action.

#### Scenario: The text

- **GIVEN** an unfinished game of Hard puzzle 300001 at 12:40 with a
  checkpoint
- **WHEN** the question shows for Easy puzzle 100001
- **THEN** it names "Hard #300001", "12:40" and "Easy #100001", and says
  that the unfinished game and its checkpoints are lost

#### Scenario: Enter is safe

- **GIVEN** the question has just appeared
- **WHEN** the player presses Enter
- **THEN** the unfinished game continues

### Requirement: Continue the unfinished game

Continue, Escape and any other close of the question SHALL restore the
saved game with its digits, notes, time and checkpoints, and the address
SHALL name its puzzle. When its puzzle cannot load, the game SHALL say so
and keep the saved game.

#### Scenario: Continue

- **GIVEN** the question for an unfinished game of puzzle 300001
- **WHEN** the player chooses Continue, or presses Escape
- **THEN** that game is restored with its cells, time and checkpoints, and
  the address names puzzle 300001

#### Scenario: Continue without a connection

- **GIVEN** the question, and the saved puzzle cannot load
- **WHEN** the player chooses Continue
- **THEN** the game says that it could not start, and after a reload with a
  connection the unfinished game can still be continued

### Requirement: Open the puzzle from the address

Choosing to lose the unfinished game SHALL start the puzzle from the
address from its givens, with no checkpoints, and SHALL replace the saved
game.

#### Scenario: Lose it and open

- **GIVEN** the question for a link to puzzle 100001
- **WHEN** the player chooses to lose the unfinished game
- **THEN** puzzle 100001 starts empty at 0:00, and is restored after a
  reload

### Requirement: No change before the answer

Until the player answers, the page SHALL NOT change the saved game, also
when the page is hidden or closed.

#### Scenario: The tab is closed on the question

- **GIVEN** the question is open
- **WHEN** the player closes the tab and opens the game without a puzzle in
  the address
- **THEN** the unfinished game is restored unchanged

### Requirement: Another tab saves before the decision

A save by another tab while the page starts or while the question is open
SHALL NOT answer or close the question. Continue SHALL restore the newest
saved game. The puzzle from the address SHALL replace a saved game only as
it was judged: when another tab changed its board or its checkpoints or
saved another game since, the game SHALL judge the newest save and ask when
it is unfinished.

#### Scenario: A save while the address puzzle loads

- **GIVEN** a page that starts with the address of puzzle 100001, which is
  still loading
- **WHEN** another tab saves a move in an unfinished game of puzzle 300001
- **THEN** the page asks once puzzle 100001 has loaded

#### Scenario: The first move while the save is judged

- **GIVEN** a page that starts with the address of puzzle 100001 and judges
  a saved game without moves, whose puzzle is still loading
- **WHEN** the player enters the first digit of that game in another tab
- **THEN** the page asks, and the digit is not lost

#### Scenario: More moves in the other tab

- **GIVEN** the question in one tab
- **WHEN** the player enters a digit in another tab and then chooses
  Continue
- **THEN** the restored board has that digit

#### Scenario: A change before the game is lost

- **GIVEN** the question in one tab
- **WHEN** the player enters a digit in another tab and then chooses to
  lose the unfinished game
- **THEN** the game asks again, and nothing is lost yet

#### Scenario: A checkpoint before the game is lost

- **GIVEN** the question in one tab
- **WHEN** the player only makes a checkpoint in another tab and then
  chooses to lose the unfinished game
- **THEN** the game asks again

#### Scenario: Another game before the game is lost

- **GIVEN** the question about puzzle 300001 in one tab
- **WHEN** the player starts puzzle 200001 in another tab, enters a digit
  there, and then chooses to lose the unfinished game
- **THEN** the game asks again, about puzzle 200001

#### Scenario: Only time passed

- **GIVEN** the question in one tab, and another tab that saved the same
  board with a later time
- **WHEN** the player chooses to lose the unfinished game
- **THEN** the puzzle from the address opens without another question

### Requirement: Puzzles chosen in the game start at once

Go, a level button, New puzzle and Play again SHALL start their puzzle
without this question. A puzzle chosen while a continued game still loads
SHALL win over it.

#### Scenario: Go with moves on the board

- **GIVEN** a game with entered values
- **WHEN** the player opens another puzzle number with Go
- **THEN** that puzzle starts without a question

#### Scenario: A level chosen while Continue loads

- **GIVEN** Continue was chosen and the unfinished game's puzzle is still
  loading
- **WHEN** the player presses a level button
- **THEN** a puzzle of that level is shown and stays, also after the other
  one has loaded

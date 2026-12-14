# Design

## Context

- `boot()` in `web/js/main.js` reads the auto-save, fetches the puzzle of
  the address, and calls `start(p, null)` when the numbers differ. `start`
  writes the new game with `force`, over any save.
- It runs at page load, and again from `startFallback()` when a player
  request during start-up started no game.
- The auto-save holds `values` with the givens in them, and no givens.
  `Game.restore()` with the catalog puzzle checks a save, and
  `Game.hasMoves()` tells whether the board or a checkpoint has a move.
- Other tabs: `storage.isStale()` is true when the stored `rev` is newer
  than the one this tab read. The `storage` event and focus then run
  `adoptSaved()`, which starts the saved game, and waits while `loading` is
  true. `playerRequest` sets `loading`, and takes a newer save over when it
  ends.
- `dialogs.js` has `ask()`, where every close without the confirming
  button counts as Back, and a promise form, `askReplaceBoard()`.

## Goals / Non-Goals

**Goals:**

- One rule for a reload, a woken tab and a link, without finding out why
  the page loaded: the browser does not tell reliably.
- The unfinished game can be lost only by the button that says so.

**Non-Goals:**

- An auto-save per puzzle. It would end the single-game rule between tabs.
- A question for Go, levels, New puzzle and Play again.
- Saving the unfinished game to the saved boards from the question. A named
  save keeps only cells; its load starts at 0:00 and is "assisted".

## Decisions

### D1. Decide in `boot()`, on the newest save

When the address puzzle `p` is there and no game has started, `boot()`
runs this loop instead of `start(p, null)`:

```
saved = peekGame()
none ------------------------------------> start(p, null)
of puzzle p -----------------------------> markRead, start(p, saved)
judge saved (D2; may wait)
the save changed while judging ----------> again
not unfinished --------------------------> start(p, null)
ask (waits)
  Lose it: the save changed -------------> again
           else -------------------------> start(p, null)
  Continue: newest save, its puzzle (may wait)
           it can be restored -----------> markRead, start(its, it)
           gone or not restorable -------> again
```

Two rules hold for every step:

- After **every** wait (judging, the answer, the Continue fetch),
  `bootCurrent(mine)` is tested, and when it is false start-up returns and
  starts nothing. After the answer the dialog is closed and the header
  works again, so a level button pressed during the Continue fetch wins, as
  everywhere else in `main.js`.
- `start(p, null)`, which writes over the save, directly follows the test
  that the save did not change, with no `await` between.

"Changed" compares puzzle number, `status` solved or not, values, notes and
checkpoint boards. `sameBoard()` is not enough, because it ignores
checkpoints. It ignores time, pause state, `rev` and `savedAt`: a tab that
is left saves itself when it is hidden, and the question must not come back
for that.

- Alternative: use `performance` navigation type or a `sessionStorage` mark
  to treat reloads and woken tabs apart from links. Browsers report a
  discarded or restored tab differently, and a link would still delete the
  game.

### D2. Judging a save needs its puzzle

`Game.restore(saved, puzzle)` needs the givens, so judging fetches the
saved game's puzzle, only when the numbers differ and the save is unsolved.
When this fetch fails, the save counts as unfinished: the question may then
come for a game with no moves, which is harmless. When the catalog says the
puzzle does not exist, or `restore` returns null, nothing can be continued
and `p` opens, as today.

A save that was asked about without its puzzle is checked at Continue:
`start()` would turn one that `restore` refuses into a blank game and write
it. The loop then judges it again, now with its puzzle, and opens `p`.

### D3. Hold take-overs until the decision is done

`boot()` sets `loading` before it fetches the address puzzle, so
`adoptSaved()` waits until the decision is done. Otherwise another tab's
save would start its game during a fetch, or under the question, and the
link would be dropped without a question. The loop reads the newest save
itself, so nothing is missed.

`loading` is cleared in a `finally`, only while this ticket is still the
newest, as `playerRequest` does, because a player request that came in owns
the flag then. After it, a stale tab takes the newer save over only when a
game is on screen: after a failed Continue the take-over would fail the
same way and replace its message with the one for a stale tab. When the
address names no puzzle that exists, `loading` is cleared before
`resumeOrRandom()`, which calls `adoptSaved()` itself.

The stale check in `startFallback()` stays: it takes another tab's newer
game over without a question, which loses nothing.

### D4. The question

`dialogs.askUnfinished()` resolves to true only for **Lose it and open
#100001**. Continue, Escape and every other close resolve to false. The
Continue button is primary and gets the focus: `showModal()` would focus
the first button, and Enter would lose the game.

```
Unfinished game
You have an unfinished game: Hard #300001, 12:40.
If you open Easy #100001, the unfinished game and its checkpoints are lost.
              [Lose it and open #100001]  [Continue #300001]
```

"and its checkpoints" is there only when the save has some.

### D5. Continue that cannot load

The fetch throws out of `boot()`, and its callers already show "The game
could not start. Check the connection and reload the page." The address
still names the other puzzle, so a reload asks again, and nothing was
written.

## Risks / Trade-offs

- [A link now needs one more click when there is an unfinished game] → that
  is the point; without moves there is no question.
- [Opening a link waits for a second catalog file, about 87 KB] → only when
  the numbers differ and the save is unsolved, and the file is cached.
- [A wrong number typed into Go while the page starts shows "Puzzle not
  found", and the question of the restarted start-up then replaces that
  message] → the window is the length of one fetch, and nothing is lost.
- [Existing e2e tests switch puzzles by address with moves on the board] →
  they answer the question through one helper.

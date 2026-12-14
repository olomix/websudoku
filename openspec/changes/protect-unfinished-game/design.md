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
runs a loop instead of `start(p, null)`:

```
saved = peekGame()
none, or of puzzle p ------------------> start(p, saved)   as today
solved, unknown puzzle, not restorable,
or no moves ---------------------------> open p
else ask
   Continue --> newest save: fetch its puzzle, markRead, start(its, it)
   Lose it  --> the save changed since it was judged? judge again
                else open p
```

"Open p" also compares first: a save can arrive during the fetch of the
saved puzzle. `start(p, null)` follows the comparison with no `await`
between, so no save can come in between.

"Changed" compares puzzle number, `status` solved or not, values, notes and
checkpoint boards. It ignores time, pause state, `rev` and `savedAt`: a tab
that is left saves itself when it is hidden, and the question must not come
back for that.

- Alternative: use `performance` navigation type or a `sessionStorage` mark
  to treat reloads and woken tabs apart from links. Browsers report a
  discarded or restored tab differently, and a link would still delete the
  game.

### D2. Judging a save needs its puzzle

`Game.restore(saved, puzzle)` needs the givens, so `boot()` fetches the
saved game's puzzle, only when the numbers differ and the save is unsolved.
When this fetch fails, the save counts as unfinished: the question may then
come for a game with no moves, which is harmless. When the catalog says the
puzzle does not exist, or `restore` returns null, nothing can be continued
and `p` opens, as today.

### D3. Hold take-overs during the decision

From the moment the numbers differ until the decision is done, `boot()`
sets `loading`, so `adoptSaved()` waits; otherwise another tab's next save
would start its game under the question and close it. It clears `loading`
in a `finally` only while its ticket is still the newest, as
`playerRequest` does, because a player request that came in owns the flag
then. Afterwards, when this tab is stale, it takes the newer save over.

If a player request supersedes start-up before the question shows,
`bootCurrent(mine)` is false and no question shows. While it shows, the
modal dialog keeps the player from starting one.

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

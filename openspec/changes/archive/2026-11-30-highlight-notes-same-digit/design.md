# Design

## Context

`web/js/ui/board.js` builds each cell's class list on every render. A value
cell gets `same` when its value equals the selected cell's value; note cells
never get it. `.cell.same` in `web/css/base.css` draws `--same-bg` and
`--same-ring`, which the theme files set to a blue background (light) and a
green ring on the normal cell colour (dark). The render skips a cell whose
class list and content did not change, so a new class costs nothing on
cells that stay the same.

## Goals / Non-Goals

**Goals:**

- Mark note cells that contain the selected value with the existing
  highlight, in both themes, with no new colour or CSS rule.

**Non-Goals:**

- Marking the single matching note inside a cell (a disc, ring, bold digit
  or tile on that one mark).
- Giving the dark theme a background for the same-digit highlight.
- Moving peer and conflict highlighting into `board-highlight`.

## Decisions

### Reuse the `same` class for note cells

The note cell gets exactly the class a value cell gets, so both themes and
any later theme change apply to it without extra work.

Alternatives tried in a mockup with the real theme colours and rejected by
the player:

- A mark on the matching note only: filled disc, ring, bold accent digit,
  amber disc. A note slot is about 15 px wide on a 480 px board, so each
  mark is small and crowds its neighbours; all were "foreground" changes.
- A separate background: amber or mint cell wash, amber tile on the
  matching note, or both. They add new colours per theme, and a wash hides
  the peer background the same way `same` does.
- One shared highlight with a new dark fill (green or blue) instead of the
  ring. It changes the current dark value highlight, which is out of scope.

The TODO's rule "must not look the same as the value highlight" is dropped
on purpose: one look now means "this digit is here or may be here".

### A note cell matches by its candidate bit

A cell matches when it has no value and its candidate mask has the bit of
the selected value. Cells with a value keep the current value comparison,
so a cell is never matched twice.

## Risks / Trade-offs

- [In the dark theme the highlight is only a 1.5 px ring with no
  background, so it is a weaker signal than the light theme's fill] →
  accepted by the player after the mockup; a stronger dark style can come
  later in the theme file alone.
- [Many notes contain the digit early in a game, so many cells light up] →
  this is the information the player wants; it disappears when another or
  an empty cell is selected.

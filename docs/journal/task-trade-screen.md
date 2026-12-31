# Task: a friendlier trade screen (2026-12-30, branch `claude/project-thread-40a6l4`)

Size: M (owner 2026-12-30: "I don't like the trade screen currently orders are ether buy or sell should be non by default (currently represented by 0 but that's too confusing) I like the way it was setup in original game also improve this screen in general to be more player friendly"; FR-1670 to FR-1675). View only: the same two orders, `buyCommodity` and `sellCommodity`.

- **Read as**: each good has no order until Buy or Sell is pressed, as the original's Bid and Offer tabs; pressed again it is cancelled.
- **Sell starts with the most, Buy with 1.** The original's Offer opens at its maximum. A purchase costs money at once, so it starts small.
- **The buttons stay side by side**, where the original has a tab at each end of the row: one short way for the pointer.
- **Unchanged**: orders last one turn (NR-018; the original's stand until changed), so Repeat stays; the World market of Two
  islands keeps its own dialog.
- **Fixed on the way**: the City popups' slider ignored the same drag done again after the amount had changed in between
  (`useSliderDraft.ts`, now shared).

- **Round 2** (owner, of the first version: "slightly better board of trade", FR-1676). Read as: not enough. The orders worked as
  in the original but the screen still looked like a spreadsheet, so it is now drawn as the original's board. The short tabs keep
  their names, which the original's do not: a newcomer sees what they do.

- **Round 3** (owner, of round 2: "that's nice, the green color is not exactly our theme [...] I don't like the idea that orders to
  buy or sell are disabled [...] the who trades this should probably be part of "diplomacy > trade" screen", FR-1677 to FR-1679).
  - The refusals of FR-252 and FR-253 leave the engine; the settlement already gave back what nobody took (FR-186).
  - The computer players keep the old check for themselves (`raisesUntraded` in `ai/scriptedPlayer.ts`), so their games are the
    same: their tuning waits for phase 2.
  - Sell still starts with what the open minors want, when they want some; the slider goes on to all we have.

- **Round 4** (the project's lead took the recommendation; FR-1693, FR-1694): trades stand until changed, as in the original.
  - Done in the store, not the engine: the player's trades are ordered again as the turn opens. Nothing of the computer players'
    planning or tuning is touched, and old games replay.
  - A standing purchase never borrows; only the player's own press does.
  - In a test the rival bought steel that nobody had wanted the turn before: the offer that stood found its buyer.

- **Round 5** (owner 2026-12-31: "from the trade board suggest 4 alternative layouts", "Pay about $838" not needed, who trades it
  "overkill"; he picked "2. The original's board" from four pictures, FR-1695 to FR-1697). View only.
  - Not in his picture, added: "Buy" and "Sell" over the two ends, since the stubs show only pictures; the note why an order may come
    back (FR-1678); the screen's tabs, which he was told would stay.
  - His quick way to Diplomacy (round 3) stays without a column: the good's card is the button.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| Unit tests | `npx vitest run --shard=1/2`, `--shard=2/2` | "Tests 3714 passed (3714)", "Tests 2769 passed (2769)" |
| Types, lint | `npx tsc --noEmit`, `npx eslint` on the changed folders | no output |
| Trading in the browser | `npx playwright test` m7-trade, market-and-game-over, j15, j18, m12-money, m13-trade, m18-readability | "20 passed (1.4m)" |
| Other screens that trade | m18g, m18-colours, m12-dialogs, m12-qa, ergonomics, m11-lists, m18l-screens, offer-sheet | 52 of 55 passed; the 3 others below |
| The debt warning overflowed a phone (found by m18f-credit), fixed | m18f-credit, m17-sea-war | "8 passed (40.4s)" |
| Needed a browser build missing here | m15-people-ships | "2 passed (23.8s)" |
| A whole game | default-world | "2 passed (3.0m)" |
| Round 2 in the browser | m7-trade, market-and-game-over, m13-trade, m12-dialogs, m12-money, ergonomics, m18f-credit, m18-colours, m18-readability | "40 passed", 1 failed: 1 px too tall at 1280x720, fixed, m7-trade run again |
| Every check | GitHub's checks on the pull request | see the pull request |
| Round 3 in the browser | 17 specs of the board and its neighbours | "42 passed", 28 more passed, 5 told the old rules; re-recorded: "2 passed (13.2s)", "6 passed (1.1m)" |
| Round 4 | the three shards of `npx vitest run`; 11 specs that end a turn after a trade | "1701 passed", "1882 passed", 2889 of 2892 (3 told the old rule or timed out under load; run again: "36 passed"); browser: "25 passed", "8 passed" twice |
| Round 5, unit | `npx vitest run` boardOfTrade, boardOfTradeTabs, buySellWording, commodityIcons, palette, dialogs | "107 passed", "39 passed", "91 passed"; the whole suite on GitHub |
| Round 5 in the browser | 13 specs of the board and its neighbours | "19 passed", 1 failed (30 names hidden in the stubs were wider than them at 800x600, fixed), then "43 passed (2.7m)"; trade.png re-recorded |

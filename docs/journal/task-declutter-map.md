# Less on the map, the selected unit outlined (2027-01-02)

Size M. The owner's comments on the Differences page (NR-050): BAR-2 "small change, let's do it"; MAP-10 "I don't think we need
it, it's adding more confusion"; MAP-11 "army unit or working unit. that's a gap I would like us to work on soon". FR-1780 to FR-1782.

- **Turn number.** `TurnIndicator` shows the date. The number and the limit are `data-turn` and `data-turn-limit`; 46 browser
  specs wait on them instead of the text.
- **Fish.** `TileBase` draws none. The tile's name and Tile Info still say it. The coal mark keeps the shared sheet.
- **Outline.** One `--unit-outline` on the map's viewport, used by the civilian, army and squadron. Its width is divided by the
  zoom. 0.9 px and not 1: a hair over one pixel was drawn as two. An army with no free regiment (militia, guards) was in the
  pane but not outlined; now the pane's army is always outlined.
- Objection: the squadron was not in the owner's words. It had the civilian's outline by rule (FR-890, FR-1621), and two kinds of
  outline on one map would read as two meanings.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| Tests first | `npx vitest run` on 7 `tests/ui` files before the change | "14 failed, 101 passed (115)" |
| Every unit test | `npx vitest run` | "5 failed, 6533 passed (6538)": three read the old top bar text, one a class now gone, one found a badly cut `globals.css`; all put right, then "162 passed (162)" for those files |
| In the browser | `npx playwright test` on m13-hud, m10-council, m18d-terrain, m18-map, market-and-game-over, m10-qa, next-waiting, look, offer-sheet, sea-map | "34 passed", "1 failed": m10-qa launches a browser version this machine lacks; GitHub runs it |
| Pictures of the windows | `UPDATE_PICTURES=1 npx playwright test e2e/pictures.spec.ts`, looked at | "1 passed" |
| The whole suite | GitHub's checks on the pull request | see the pull request |

# Task G8, G9 and G10: City map, City HUD buttons, City loading (2026-12-09, branch `wt-g8`)

Size: M (roadmap G8, G9, G10; bugs B-U13, B-U14, B-U15; owner feedback `docs/report/feedback/2026-12-09/README.md`,
"City view"; FR-1046 to FR-1054). Branch `wt-g8`, on top of G1's `153f1fb`.

## Outcome

- **One brick frame (FR-1046, G8):** the City popup is framed in the theme's material exactly as the top bar draws it
  (`var(--chrome-material) 0 0 / var(--chrome-texture-size)` over `--chrome-frame`, 7 px, through a transparent border),
  its title on the ribbon (dark brown, ribbon ink, brass line, the heading face), and a 7 px band of the same material
  parts the scene from the HUD strip (on the strip's top in the row layouts). The scene stays 3:2, the strip flush.
  First tried the game dialogs' `border-image: ... 24 / 7px` slice: at 7 px it reads as pale sand, not the top bar's
  brick, so the top bar's background recipe was used instead (`g8-city-1440.png`).
- **No office labels (FR-1047, G8):** no Board of Trade, Trade School, Foreign Office or Capitol label on the scene. The
  Board of Trade is no City plot (the HUD's button, FR-1050); the Capitol is no plot of its own; the whole Capital opens
  from the top bar's "Open Capital", which stays in front of the City. The left building (army layer) is the Armoury alone.
- **The Capitol in two halves (FR-1048, G8):** `capitolHalves` cuts the manifest's Capitol outline at x = width / 2
  (Sutherland-Hodgman against one edge): left half "Trade School" (its popup), right half "Foreign Office" (Diplomacy).
  Each is a button over its half, clipped to its outline (`--clip`), named by the office, tooltip "Open <name>", in the
  Tab order after the Armoury; a keyboard focus drops the clip and outlines the half. Narrow layout: two cards.
- **University and Armoury clickable (FR-1049, G8):** the campus layer is the University alone, so both pictures are
  click areas (FR-962's rule: a lone open plot). The manifest's runtimeIds stay as delivered; the table differs for the
  two layers and FR-958's test names the difference (`G8_PLOTS`).
- **Orders buttons (FR-1050, G9):** the HUD strip starts with a group "Orders": "Transport orders", "Board of Trade
  orders", "Diplomacy orders", 44 px icon buttons with the top bar's pictures (railyard, market, diplomacy from the
  interface sheet), tooltip "<name>: <what it opens>", opening `openTransportAllocation`, `openMarket`, `openDiplomacy`.
  No scroll bar at 1024x768 to 1920x1080.
- **No hover tint (FR-1051, B-U13):** `.hit:hover` (a 22% paper wash) and `.building:hover .plate` are gone; the pointer
  cursor and the accent focus outline stay. The e2e compares the scene's pixels before and while hovering five places.
- **Preload (FR-1052, B-U14):** `city/cityArtPreload.ts`. From the first pointer move, press, key or touch after the map
  mounts (`useCityArtPreload` in the City button), on idle, every City picture (base + 48 patches, the current city's
  first) is fetched once, decoded (`img.decode()`) and the `HTMLImageElement`s kept for the session. Never before an input,
  so FR-339's untouched page loads nothing more. Opening the City also starts it.
- **No patchy City (FR-1053, B-U14):** the scene carries `data-art-ready`; until its base and drawn patches are decoded
  its layers and labels are `visibility: hidden` (title, × and HUD show at once); decoded before, it shows on its first
  frame; a 5 s ceiling shows it regardless; a failed picture counts as done. Cause found: in a screenshot taken when every
  `<img>` was `complete`, the 3.9 MB base had not yet been decoded (`decoding="async"`), so the patches stood on flat
  paper (`before-city-1440.png` vs `before-city-1440-late.png`, 2.5 s later).
- **Animations (FR-1054, B-U15): none, no art.** The shipped set (`public/assets/city-development/`) is static: its
  manifest's `animation` reads "Static tier review only; animation assets and runtime integration are not included.", no
  layer has a frame/strip/sprite key, no strip file exists. The V3 animated demo described in
  `docs/art/handoff-2026-12-07/city-v3-CLAUDE-HANDOFF.md` is not in the repo and is drawn for the V3 restyled maximum city
  only ("Do not apply this maximum city's coordinates to lower levels"). Nothing was invented; `docs/art/missing-art.md`
  section 11 lists what exists and the strips, window masks and manifest anchors that would be needed. FR-1054's test
  fails when the manifest's `animation` field changes, to ask for the wiring.

## Plan-lite

- Change: `city/cityDevelopment.ts` (plots of the Capitol and campus, `labelledPlot`, `capitolHalves`, `areaClipPath`,
  `allCityArt`; `labelOrder` and the 200 px spacing removed), `city/cityView.ts` (plots, `CityTarget` without capital
  and market), `store/controls/overlaySlice.ts` (`openCityTarget`), `city/CityView.tsx` (`AreaPlot`, art-ready gate,
  preload hook), `city/CityHud.tsx` (orders group), `city/cityArtPreload.ts` (new), `city/City.module.css`.
- Consumers: the City only; the top bar and the dialogs are unchanged.
- Tests: FR-1046 CSS frame and band; FR-1047 no plates or plots; FR-1048 halves geometry, names, tooltips, Tab order,
  targets; FR-1049 hit areas; FR-1050 buttons, tooltips, flags; FR-1051 no hover rule; FR-1052 list, first-input trigger,
  order, once, failures, decode(); FR-1053 gate, first paint, ceiling; FR-1054 manifest and folder.
- Verify: `npx vitest run tests/ui/cityMapG8.test.tsx tests/ui/cityView.test.tsx tests/ui/cityDevelopment.test.ts`;
  `e2e/g8-city-map.spec.ts`, `e2e/m18-capital.spec.ts`, `e2e/m11-map.spec.ts` (FR-339).
- Objection: preloading on the first input means a player who opens the City by its key as their very first action still
  waits for the decode (behind the gate, not patchy). A timer-based start would race FR-339's measurement window.

## Red

`npx vitest run tests/ui/cityMapG8.test.tsx` before the change: "Test Files 1 failed (1), Tests no tests" (the module
`@/components/city/cityArtPreload` and the new exports did not exist). After the implementation, the amended rows failed
in the old tests as expected (9 in `cityView.test.tsx` and `cityDevelopment.test.ts`: "Unable to find an element by:
[data-testid="city-capitol"]", "expected [...] to have a length of +0 but got 3", "capitol: expected [ 'tradeSchool',
'foreignOffice' ] to deeply equal [ 'capitol', 'boardOfTrade', …(1) ]") and were re-recorded with the new FR ids.
The first phone run of `e2e/g8-city-map.spec.ts` failed for a real bug ("Trade School ... Expected: >= 44, Received:
11.265625": the halves kept their inline percent box as cards); the box moved to custom properties.

## Evidence

| Claim | Command | Result (quoted) |
|---|---|---|
| FR-1046 to FR-1054 unit and component; amended FR-726 to FR-981 rows | `npx vitest run tests/ui/cityMapG8.test.tsx tests/ui/cityView.test.tsx tests/ui/cityDevelopment.test.ts` | "Test Files 3 passed (3), Tests 60 passed (60)" (16 + 28 + 16) |
| Full unit suite | `timeout 1500 npm test` | "Test Files 289 passed (289), Tests 5708 passed (5708)" |
| Types | `npx tsc --noEmit` | no output, exit 0 |
| Lint | `npm run lint` | no findings |
| Build | `npm run build` | "○ (Static) prerendered as static content", exit 0 |
| In the app: frame, halves, University, Armoury, HUD buttons, no hover change, preload after the first input, first frame painted, phone cards; every spec that opens the City; FR-339 | `PLAYWRIGHT_BROWSERS_PATH=/home/user/pwb PORT=3125 npx playwright test -c pw.local.config.ts --workers=2 --trace off e2e/g8-city-map.spec.ts e2e/g1-city-popups.spec.ts e2e/m18-capital.spec.ts e2e/tutorial.spec.ts e2e/m11-map.spec.ts e2e/ui-theme.spec.ts` | "35 passed (1.3m)"; "FR-339 first paint: 9 pack files, 1557707 bytes", none from city-development |

## Screenshots (outside the repo, `/home/user/g8shots/`, 1440x900 at device scale 1 unless named)

- `before-city-1440.png` (patches on flat paper: the base not yet decoded), `before-city-1440-late.png` (2.5 s later),
  `before-hover-1440.png`: the City before this task.
- `g8-city-1440.png`: the brick frame, no office labels, the HUD's three buttons.
- `g8-city-first-frame-1440.png`: the first frame after "c" once preloaded, whole.
- `g8-city-hover-1440.png`: the pointer on the steel mill, no tint.
- `g8-city-focus-halves-1440.png`: keyboard focus on the Trade School half.
- `g8-city-hud-1440.png`: the strip alone; `g8-city-1024.png` (1024x768); `g8-city-390.png` (390x844, the cards).
- `zoom-frame.png`, `zoom-hud.png`, `zoom-focus.png`: crops of the above.
- They come from `e2e/g8-city-map.spec.ts` with `SCREENSHOT_DIR=/home/user/g8shots`.

## For the owner

- **Where the Capital went:** the Capitol was the City's way into the whole Capital screen. Its picture is now the Trade
  School and the Foreign Office, so the Capital opens from the top bar's "Open Capital" (always in front of the City). A
  fourth HUD button could be added if you want it in the City too.
- **The Board of Trade plot is gone** (it had no building of its own; its label sat on the Armoury's roof). It is the
  HUD's "Board of Trade orders" button.
- **Frame:** the top bar's brick at its texture size, not the game dialogs' thinner sliced frame; the dialogs keep theirs.
- **Preload starts at the first input** (mouse move, click, key, touch), not on a timer, to keep the first paint's
  budget exact. In practice the mouse moves before the City is opened.
- **Animations need art:** see `docs/art/missing-art.md` section 11 (smoke strips, lit-window masks per patch, train
  steam, soldiers and cows at the development set's scale with clean plates, and their anchors in the manifest).

### Integration gate (branch claude/project-thread-2v2yv6: main 58c01e5 + G1/G2 153f1fb + G8-G10 0ccaaa2 + review fixes)

Review fixes (no new FR): the idle preload is cancelled with its own cancel function; only the Capitol halves' clipped
buttons take the pointer (`.areaPlot` lets clicks through); at 900 px and below the building cards show while the art
decodes; CapitalModal comment no longer names the Capitol.

| Check | Result |
|---|---|
| `npm test` | Test Files 289 passed (289), Tests 5708 passed (5708) |
| `npx tsc --noEmit`, `npm run lint` | clean |
| `npm run build` | exit 0 |
| Playwright, full suite (2 workers) | 239 passed (9.0m); after the review fixes g8, g1, m18-capital: 20 passed |
| `npm run test:perf` | Test Files 4 passed (4), Tests 4 passed (4) |

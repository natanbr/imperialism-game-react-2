# C9 — Offer Sheet: how the trade phase can ask the player (design)

**Design only. Task C9, row FR-1122, card Q-40.** Written 2026-12-04 on branch `claude/phase-c-answers` (PR 126, base
`d7f22e8`, row FR-884 there); fitted to main on 2026-12-10 at `76676ba2`: its row is FR-1122, the C2 to C8 rows are main's
(PR 130), and every file and function it names was checked on main (`settlePartnerTrade` and the turn's entry points are
unchanged since `d7f22e8`). This file adds no production code and no tests. It compares three designs for the original
game's Offer Sheet, says which protected results each one moves, and recommends one. [Requirements](../requirements.md) ·
[Trade rules](../rules/06-trade-and-market.md) · [Screens](../rules/11-screens.md) · [Architecture](../ARCHITECTURE.md) ·
[Computer tuning backlog](../ai-tuning/BACKLOG.md)

## 1. The question

- The owner chose the original game's Offer Sheet (2026-12-04, roadmap Q-14, "Both follow the original game for now").
  FR-1122 records it; card Q-40 asks which design to build. It reopens the archived card Q118, "How do the two Great Powers trade with each other?"
  ([archive](../report/archive/roadmap-v3-2026-12-03.json)). Q118 had settled on option (a): last turn's orders are
  public, and the computer does not plan before the player (option (b) was "a large change to the turn loop").
- Today the whole turn resolves headless at End Turn. The Offer Sheet asks the human in the middle of the trade phase.
- The design must keep four things:
  1. the engine stays headless and pure;
  2. every human answer is an Order;
  3. saves and replays stay deterministic;
  4. the computer answers its own offers.

## 2. What the original game does

Sources: rules 06 sections 2 and 7.4, rules 11 section 1.1.

- The trade phase starts when every Great Power has ended its turn. Commodities settle in the Board order, clothing first.
- Each seller's offer goes first to its most favoured bidder. What that bidder rejects or leaves passes to the next
  bidder on the seller's list, until it is sold or no bidder is left.
- A human bidder sees an Offer Sheet: "X offers N units of Y @ $P / unit", an editable "Purchase [n] units", a box
  "No more offers of Y", REJECT and ACCEPT. Cash shows at the top. Free holds show under a ship icon.
- Accepting charges the cash at once and uses holds (Let's Play: cash $8,900 -> $8,796 and holds 4 -> 3 after 1 wool
  at $104).
- A computer bidder answers by itself ("auto-resolved"). A bidder with no free hold cannot accept, and the offer passes on.
- Great Powers send sheets too (Summer 1843: "Yakakkie offers 4 units of Steel @ $378").
- The Foreign Minister's book beside the sheet shows "Purchase Recommended", "Purchase Not Recommended", or statistics:
  Industrial Need, Warehouse, Transport, Already Purchased, "X is a Minor Nation. Their favorite trade partner is Y",
  "We have a Consulate with X".
- In the original a bid is a lit button with no quantity (rules 06 section 7.1); the quantity is chosen on each sheet
  ("Bidders accept any quantity up to the offered amount", rules 06 section 2).

## 3. What the remake does today

- The human's orders apply when they are submitted. End Turn calls `computerOrders(game)`, then
  `resolveTurn(game, computer, seed)` once (`store/gameSlice.ts`, `advanceTurn`). `resolveTurn` is pure: the same
  state, Orders and seed give the same result. The order log replays the game (FR-100, `store/sessionReplay.ts`).
- The trade phase is `tradeSystem` -> `settlePartnerTrade` (`engine/market/settlePartners.ts`). For each commodity in
  Board order (FR-186):
  - (1) each minor's offer goes to the Great Powers that bid for it, in the minor's ranking (FR-187, FR-401);
  - (2) each minor's demand is filled from the Great Powers that offer it;
  - (3) one Great Power's offer of this turn goes to another's bid, in `intentOrder`;
  - (3b) a Great Power's unsold offer of last turn goes to another's bid (FR-747, FR-748).
- Each time units reach a bidder, `take()` gives it the smallest of: the units that reached it, its bid left, its free
  holds, and what its money buys. The rest passes on (`offer-missed`).
- So the bid amount already answers every sheet, in advance, by the same rule for the human and the computer. The
  remake has the original's matching. It lacks the moment of choice and the minister's advice.
- A sheet would appear in steps (1), (3) and (3b), when the buyer is the human. There is no sheet in step (2): minors
  buy by themselves. There is no sheet when the human sells to a Great Power: the computer buyer answers. There are no
  sheets on a "world" market (Two islands): it has no sellers.
- How many sheets: one per seller per commodity bid on, at most 4 bids (`MAX_BUY_BIDS`). The continent has at most
  4 x (4 minors + 1 Great Power) = 20 a turn, usually 1 to 6. A Large Random map with 7 Great Powers and 16 minors has
  at most 4 x (16 + 6) = 88.

## 4. Design A — the trade phase stops for the human (two-step End Turn)

### 4.1 What the player sees

1. The player presses End Turn.
2. The turn runs to the trade phase. At the first offer that reaches the player's bid, the Offer Sheet opens:
   "Arvelia offers 3 units of Coal @ $110 / unit", "Purchase [2] units", "No more offers of Coal", REJECT, ACCEPT,
   cash, free holds, and the minister's book.
3. The player answers. The next sheet opens with the cash and holds after that answer.
4. After the last sheet the turn finishes as today: news, Deal Book, Battle, Council and reward screens.

### 4.2 Where the pause lives

There are two ways to hold the pause.

| | A1: a half-settled turn in the game state | A2: answers in the game state, the turn runs again to the next question |
|---|---|---|
| The pause | `GameState` holds the turn stopped inside the trade phase: the position in the loop, each Great Power's money, holds, reserve and bid left, the deals and misses so far, the events so far, and the interception draws made. An `answerOffers` Order resumes it. | `GameState` stays at the turn start. Each answer is an `answerOffer` Order. It records the answer in the market, as a bid is recorded. The store runs the turn again from its start. The trade phase uses the recorded answers and stops at the first offer to the human that has no answer. |
| Purity | The settlement's working data must become saved state. Events may carry a `finalize` callback (`resolveTurn`), which cannot be saved. | No change: `resolveTurn` stays a function of state, Orders and seed. |
| Saves | A new half-settled shape in any save made while a sheet is open. | One optional list of answers in the market, and one optional field in the session. |
| Replay | The log must record the answers apart from the Orders. | The answers are Orders in the log. A replay applies them before `resolveTurn`, which then never stops. |
| Cost | One run. | One run of the turn up to the next sheet per answer (section 4.6). |

A1 makes the settlement's working data part of the save. That is the largest risk to determinism in this whole
design. A2 keeps all of it inside one pure call. **In the rest of this file, Design A means A2.**

### 4.3 Engine changes

- **New Order** `answerOffer { nationId, commodity, sellerId, units, noMoreOffers? }`.
  - Valid when: the commodity is tradeable, the nation bids for it this turn, the seller is a minor or another Great
    Power, and `units` is a whole number of at least 0. The settlement caps it later; validation cannot know what will
    reach the nation.
  - Apply: record it in `market.offerAnswers[nationId]` (optional field; an answer for the same commodity and seller
    replaces the earlier one). No cash moves. The trade phase clears the list, as it clears the bids.
- **Settlement.** In steps (1), (3) and (3b), when units reach a bidder:

  | The bidder has | It takes | Who is in this case |
  |---|---|---|
  | a recorded answer | the smallest of the answer, the units that reached it, its free holds and its money | the human after a sheet |
  | "No more offers" for this commodity | nothing; the units pass on; its bid left is refunded at the end, as today (`bid-unfilled`) | the human |
  | no answer, and it is not asked | today's amount (the bid) | the computer; every headless run, sim and replay |
  | no answer, and it is asked | nothing yet: the phase stops and returns the sheet | the human, live |

  - The phase stops **before** any interception draw for that deal, so no draw depends on the stop.
  - No sheet when the nation cannot take one unit (no free hold, or not enough money for one). The units pass on
    (`offer-missed`), as today and as in the original.
  - A declined or reduced offer gives a new `offer-missed` reason, "declined". Deal Book line: "Arvelia offered to sell
    us 3 Coal (we declined)", like the original's "Nation offered to sell us X". Declined units do not close the bid: the
    bid left still meets the next seller. They are not counted as "passed on" against the bid (FR-244, FR-748).
  - An answer above the bid is paid as FR-189 already pays: the bid's reserve first, the rest from the treasury, up to
    the buying power. `bid` must not go below 0 after such a deal.
- **New entry point** `resolveTurnOrAsk(state, ordersByNation, seed, { ask })`. `ask` lists the nations that answer their
  own sheets. It returns `{ kind: "settled", ...TurnResult }`, or `{ kind: "offer", sheet }` when it stopped. When it
  stops, nothing settles and the input state comes back untouched. `resolveTurn` stays as it is (the same code with
  `ask` empty), so no existing caller changes: the store's replay, the sims and the tests.
- **How it stops.** `TurnContext` gets `ask` and a `stop(sheet)` callback. The trade phase calls `stop` and returns.
  `runTurnPhases` ends after a phase that called it. No exception is used for control flow.
- **`OfferSheet`**: nationId, commodity, sellerId, the units offered (what is left of the seller's offer), the unit price
  (FR-189's `dealPrice` with the subsidy, the same number the Board shows under FR-394), `suggested` (what the bid would
  take: today's amount), `most` (the smallest of the units, free holds and money), the cash and free holds at that
  moment, and the units of this commodity bought this phase.
- **Minister's advice**: a pure query `offerAdvice(state, sheet)` in `engine/market`. It reads only the human's own
  facts (FR-497). Statistics: Industrial Need (the units the mills' set production lacks, from `planProduction`),
  Warehouse, Already Purchased, the seller's favourite partner (`partnerRanking`), consulate or embassy. Headline
  (**inferred**; the original's rule is unknown): "Purchase Recommended" when our mills need it, or when one unit would
  raise relations (our first deal in this commodity with a seller where trade raises relations, FR-191); otherwise
  "Purchase Not Recommended". "Transport" in the original's statistics has no known meaning; first guess: none shown.
  Under FR-185 a minor sells only to a Great Power with a consulate, so the original's "no consulate" case can appear
  only with a Great Power seller where neither side holds an embassy.
- **No new rules revision.** With no answers the settlement runs today's path. Old saves and logs have no answers.

The key spot, step (1), before and after:

```ts
// today
const units = take(nationId, minorId, unitPrice, Math.min(left, wanted));

// Design A
const answer = answerFor(nationId, commodity, minorId); // a recorded answer, "no more offers", or undefined
if (answer === undefined && ctx.ask.has(nationId) && canTakeOne(nationId, unitPrice))
  return stop(sheetFor(nationId, minorId, left, unitPrice));   // before caught(): no interception draw yet
const reach = answer === undefined ? Math.min(left, wanted) : Math.min(left, answer);
const units = take(nationId, minorId, unitPrice, reach);
```

### 4.4 Store and screens

- **Session field** `pendingTurn?: { computer: OrdersByNation }` (optional; absent means no turn in progress;
  `SAVE_VERSION` stays 1).
- **`advanceTurn`**: `computer = pendingTurn?.computer ?? computerOrders(game)`, then
  `resolveTurnOrAsk(game, computer, seed, { ask: [activeNationId] })`.
  - "offer": keep `game`, store `pendingTurn`, show the sheet.
  - "settled": today's update. The order log gets `ordersThisTurn` (answers included) and the frozen computer Orders.
    `pendingTurn` is cleared.
- **Why the computer's Orders are frozen at the first End Turn.** On the Large Random map `computerOrders` took about
  2.1 s at the median in the probe of section 4.6, so planning again for each answer is too slow. Freezing also makes
  sure the computer cannot react to the human's answers (FR-497).
- **`answerOffer(sheet, units, noMoreOffers)`**: one store action. It is ignored unless `sheet` is the sheet now open,
  so a double click cannot answer the next sheet or end the next turn. It submits the Order, then continues the turn.
- **Guard.** While `pendingTurn` is set, `submitOrder` refuses every other Order kind. The player cannot change a bid
  after seeing what reached them. Read-only screens (Board, Trade Book, Deal Book) stay open to view.
- **Reload during the sheets.** The save holds `game` (answers recorded), `ordersThisTurn` and `pendingTurn`. Continue
  restores them and continues the turn, which opens the same sheet again. `replayBoundaryForSave` still holds: a replay
  applies `ordersThisTurn`, answers included. New game clears `pendingTurn`.
- **Dialog** `OfferSheet` (layout: rules 11 section 1.1) with the minister's book. Enter accepts the number shown;
  Escape rejects (as Accept Offer, FR-175). It cannot close without an answer. End Turn shows busy while sheets are open.
- **Preference** "Ask me about each offer", on by default. Off means the bids answer, as today (`ask` empty). The e2e
  specs that bid but do not test the sheet turn it off (open question 2).

### 4.5 The computer's answers

- A computer nation is never asked. Its answer is its bid: the smallest of the units that reached it, its bid left,
  its free holds and its money. This is the original's "auto-resolved" and today's rule.
- This covers every offer to a computer: from a minor, from another Great Power, and the human's offer (step 3).
- The computer plans before any answer exists (its Orders are frozen at the first End Turn). Its planner must not read
  `market.offerAnswers`; the FR-497 probe gains that case.
- A smarter computer answer (for example, buy more than its bid when its mills need it) would move its strength. Per
  the owner's rule (2026-11-30, CLAUDE.md) computer tuning waits; the build logs it in
  `docs/ai-tuning/BACKLOG.md` and does not tune.

### 4.6 Measured cost of running the turn again

Measured 2026-12-04 at `d7f22e8`. Main's turn has grown since (the computer's economy, army, alliances and living minors,
roadmap D2 to D7), so the build measures again before it chooses between a full re-run and the cache below.

A throwaway probe (not committed) timed the work one answer repeats: apply the computer's Orders, then development,
land purchase, diplomacy and trade. vite-node on this machine, seed 1, the warm second run of each turn. The
`computerOrders` column is a cold run. These are sizes, not limits: the FR-497 sim measures 13.6 ms p95 for
`computerOrders` on the continent under its own harness.

| Map | Apply the computer's Orders | Development, land, diplomacy (p95 summed) | Trade phase | `computerOrders` (cold) |
|---|---|---|---|---|
| Continent, 2 Great Powers, 4 minors, 40 turns | p50 1.7 ms, p95 8.2 ms | 2.5 ms | p50 0.9 ms, p95 4.7 ms | p50 144 ms, p95 739 ms |
| Large Random, 7 Great Powers, 16 minors, 25 turns | p50 89.5 ms, p95 204 ms | 8.2 ms | p50 10.7 ms, p95 23.9 ms | p50 2,132 ms, p95 3,469 ms |

- One answer costs about 3 ms on the continent and about 100 ms on the largest map at the median, up to about 240 ms at
  p95. Most of it is applying the computer's Orders again.
- If that is too slow: keep the state after the computer's Orders in memory (not in the save) and apply each new answer
  on top of it. An answer touches only `market.offerAnswers`, which no computer Order reads or writes, so the result is
  the same; a test must prove it. A re-run is then about 20 to 40 ms on the largest map.

## 5. Design B — answers in advance

- No pause. Before End Turn, the Board opens an Offer Sheet for each commodity we bid on. It lists the sellers that may
  offer it this turn: each minor's offer (public on the Board) and the other Great Power's unsold offer of last turn
  (FR-747), each with the minister's advice. Per seller: "Purchase up to [n]", REJECT (0) and ACCEPT (all). Per
  commodity: "No more offers of Y" (no seller beyond those accepted).
- Engine: an Order `setPurchaseLimit { nationId, commodity, sellerId, units }` records a standing limit in the market.
  It stays until changed. The settlement caps each deal by its limit. No limit means today's rule.
- Pros:
  - no change to the turn loop; End Turn stays one pure call;
  - saves and replays change only by one optional field;
  - no store flow, no e2e churn;
  - the computer is untouched.
- Cons:
  - It is not the original. The player answers before the offer reaches them. The sheet cannot say how many units will
    be left after a more favoured Great Power buys, because that power's bid of this turn is hidden (FR-497, NR-037).
  - It cannot show another Great Power's offer of this turn (hidden), so Q118 stays as it is: a one-turn lag.
  - Cash and holds on the sheet are forecasts, not live values.
  - It mostly splits the bid by seller; the bid already is a purchase limit per commodity.
  - Standing limits are a new kind of persistent trade order (the remake's trade orders last one turn, NR-018). A limit
    the player forgot can block a purchase many turns later.
- Note: Design A's `answerOffer` Order, given before End Turn, does the same job as B's limit for one turn. A later
  screen of standing answers could reuse it.

## 6. Design C — offers carried to the next turn (considered and dropped)

- This follows the diplomatic proposals (FR-175, Accept Offer): the trade phase of turn t would hold each offer that
  reaches the human, the human would answer it by Order during turn t+1, and the deal would settle in turn t+1.
- Dropped because: the units are held for the human for a turn, so the next bidder (the computer) loses them in turn t;
  prices move between the offer and the deal; every continent settlement changes, so every continent protected result
  moves and a new rules revision is needed; and the original answers in the same phase.

## 7. Side by side

| | Design A (stop, run again) | Design B (answers in advance) |
|---|---|---|
| Matches the original | Yes: the sheet shows what really reached us, with live cash and holds, including the other Great Power's offers of this turn | Partly: the same screen, but answered before the facts are known |
| Engine headless and pure | Yes. One new entry point; `resolveTurn` unchanged | Yes |
| Every answer is an Order | Yes, `answerOffer` | Yes, `setPurchaseLimit` |
| Saves | One optional market field, one optional session field | One optional market field |
| Replay | Unchanged path; the answers are logged Orders | Unchanged |
| The computer | Answers by its bid, as today; its Orders frozen at End Turn | Unchanged |
| Q118 | The other Great Power's offers of this turn reach the human as sheets | No change (one-turn lag) |
| Protected results | None move | None move |
| Store | A turn in progress, a guard, resume after reload | Nothing beyond the dialog |
| Main risks | Store flow, double click, many sheets late in a big game, e2e churn, run cost on big maps | A forgotten standing limit; a forecast read as a fact |
| Estimate (agent wall time) | About 10 hours, 5 tasks (8 to 12) | About 5 hours, 3 tasks (4 to 7) |

## 8. Protected results

Rows from the protected table in `docs/ai-tuning/BACKLOG.md`, plus the pins the owner named.

| Row | What it runs | Design A | Design B | Design C |
|---|---|---|---|---|
| FR-125 (NR-023) | Two islands, "world" market, `tests/engine/scriptedScore.test.ts` | No sheets on a world market: unchanged | Unchanged | Unchanged (no sellers) |
| FR-545, FR-994, FR-995 (per level since tuning 2; Normal 10 to 14 of 24) | Continent sims through `tests/engine/sim/harness.ts`, `m14Acceptance.test.ts`, `difficultyLevels.test.ts` | Unchanged | Unchanged | Moves |
| FR-546, FR-488, FR-489, FR-926 | Continent sims | Unchanged | Unchanged | Moves |
| FR-464 goldens, FR-215 seams | Two islands; continent with the "world" market | Unchanged | Unchanged | Unchanged (no sellers) |
| FR-597 random-map records | 72 Random games, store Order sequence | Unchanged | Unchanged | Moves |
| FR-260 Order digests | Continent with the "world" market (`continentScore.test.ts`) | Unchanged: no new Order in a headless run | Unchanged | Unchanged ("world") |
| FR-247 trade baseline, FR-497 p95 and probe, FR-361 and `randomMapReplay` digests | Continent and Random, store and replay | Unchanged; the FR-497 probe gains the answers case | Unchanged | Moves |

- Why Design A moves nothing: a headless run passes no `ask` and holds no answer Orders, and the settlement without
  answers is today's path. The sim harness calls `resolveTurn`, not the new entry point. `tests/engine/sim/humans.ts`
  does not change.
- The build proves it by running every pinned suite against the main commit it starts from. A moved value is a defect in the
  no-answer path, to fix at its cause. Nothing is re-pinned and no threshold is loosened.
- What would move them: (a) the original's bid without a quantity (open question 1, option b), which changes the
  default answer and needs a new rules revision; (b) a smarter computer answer (section 4.5); (c) Design C. Each needs
  the owner's decision and an old -> new record as FR-652 kept.

## 9. Risks of Design A and how the build handles them

1. **A half-finished turn in the store.** One optional session field, one action that continues, every other Order
   refused while it is set. Tests: reload with a sheet open, New game with a sheet open, the turn that ends the game.
2. **A double click on ACCEPT.** The action names the sheet it answers and is ignored for any other. After the last
   sheet no sheet is open, so a late click does nothing and cannot end the next turn.
3. **Many sheets late in a big game** (up to 88 a turn). "No more offers of Y" per commodity, and the preference
   "Ask me about each offer".
4. **Run cost on Large Random maps** (about 100 to 240 ms per answer). The memory cache of section 4.6 if needed, and a
   time limit in the build's performance test.
5. **Two code paths in the settlement.** The byte-exact pins cover the no-answer path. Two new tests: (i) every sheet
   answered with `suggested` gives today's state and events; (ii) the live sequence of stops and answers gives the same
   state as one `resolveTurn` with all the answers applied first (the replay).
6. **What a sheet tells.** The units left after a more favoured Great Power bought reveal that power's purchase this
   turn, before the Deal Book does. The original does the same. At that point the player can give no other Order, so
   it gives no advantage.
7. **E2E churn.** Seven specs bid: `m7-trade`, `m12-money`, `m13-trade`, `m15-people-ships`, `m18-readability`,
   `m18f-credit`, `m18g-books` (`m12-qa` only reads the Board's "Bids" header; review of C9; counted at `d7f22e8`,
   the build counts them again on main). With the preference off in them, only a new spec tests the sheet.
8. **Spending above the bid.** It uses the treasury and open credit, as FR-189 already allows. The sheet shows the cash
   after each answer, and `most` never exceeds the buying power.

## 10. Recommendation

**Design A, built as A2.**

- It is the only design that follows the original game, which the owner chose: the sheet arrives during the trade
  phase, shows what really reached the player, and charges cash and holds at once.
- It keeps the four constraints. `resolveTurn` stays pure and unchanged; every answer is an `answerOffer` Order; a
  replay applies the answers before the turn and never stops; the computer answers by its bid.
- No protected result moves, by construction, and the pins prove it.
- It delivers the part of Q118 that the original has: the other Great Power's offers of this turn reach the player as
  sheets.
- The cost is the store flow and about twice the work of Design B. If the owner wants the smaller change, Design B is
  safe (nothing protected moves) but does not deliver "follow the original game".

## 11. Open questions (the build uses the default)

| # | Question | Default | Other options |
|---|---|---|---|
| 1 | How many units may the player buy on a sheet? | 0 to `most` (units offered, free holds, money); the box starts at `suggested` (what the bid takes) | (b) the original: a bid with no quantity, chosen only on the sheets (moves protected results, new rules revision); (c) at most the bid left |
| 2 | May the player turn the sheets off? | Yes: "Ask me about each offer", on by default; off means the bids answer, as today | Always ask (every bidding e2e spec answers sheets) |
| 3 | Q118: may the player offer to the other Great Power without its bid of last turn? | No: FR-540 and FR-492 stay | Drop FR-540 (the computer would still answer only by its bid) |
| 4 | Keys and closing | Enter accepts, Escape rejects, no close without an answer | A close button that rejects |
| 5 | Minister's headline | The inferred rule of section 4.3 | Statistics only, no headline |
| 6 | A sheet when the player cannot pay for one unit | None; the offer passes on | Show it with ACCEPT disabled |
| 7 | Consulate rule (FR-185, card Q26) | Unchanged: a minor sells only with a consulate | The original: anyone may buy; a consulate only adds relations (moves protected results) |

## 12. Build plan and estimate (Design A)

Agent wall time, as the other specs count it; tasks of about 60 tool calls (docs/FLOW.md).

| Task | Model, effort | Work | Hours |
|---|---|---|---|
| T-01 [test] | Sonnet 5.5 high | Red engine tests: `answerOffer` validate and apply; the settlement with an answer below and above the bid, a decline that passes the units to the computer, "No more offers", no sheet without a hold; `resolveTurnOrAsk` stops and returns its input untouched; the two equality tests of risk 5; the no-answer path equal to the base on the pins | 1 |
| T-02 [impl] | Opus 5.5 xhigh | Engine: Order kind, settlement, context `ask` and `stop`, `resolveTurnOrAsk`, the "declined" reason, `offerAdvice` | 2 |
| T-03 [impl] | Opus 5.5 xhigh | Store: `pendingTurn`, frozen computer Orders, the guard, `answerOffer`, reload and New game; `tests/store` | 1.5 |
| T-04 [impl] | Sonnet 5.5 high | UI: the Offer Sheet dialog and the minister's book, the preference, the Deal Book line; `tests/ui` | 2 |
| T-05 [test] | Sonnet 5.5 high | E2E: a new spec (bid coal, End Turn, lower the number, accept, reload with a sheet open, finish, read the Deal Book); the preference off in the seven bidding specs | 1 |
| Gate | scripts | Full FLOW gate; every pinned suite against the main commit the build starts from; performance last and alone | 1 |
| Review | Opus 5.5 high (turn loop: engine-wide) | Diff against the rows, one fix round | 1.5 |
| **Total** | | | **about 10 (8 to 12)** |

Design B for comparison: engine and tests about 2 hours, the sheet on the Board about 2 hours, gate and review about
1.5 hours; about 5 hours (4 to 7).

Verify for the build (commands quoted in the journal): `npx vitest run` on `tests/engine/partnerMarket.test.ts`,
`tests/engine/standingOffers.test.ts`, `tests/engine/determinism.test.ts`, `tests/engine/purity.test.ts`,
`tests/engine/twoIslandsGolden.test.ts`, `tests/engine/scriptedScore.test.ts`, `tests/engine/continentScore.test.ts`,
`tests/engine/v2Trade40.test.ts`, `tests/engine/sim/m13Acceptance.test.ts`, `tests/engine/sim/m14Acceptance.test.ts`,
`tests/engine/sim/randomMaps.test.ts`, `tests/store/randomMapReplay.test.ts`, `tests/ui/dealBook.test.tsx`; then
`npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npx playwright test`, and `npm run test:perf` alone.

## 13. Requirement rows (draft for spec time; the orchestrator assigns the ids; FR-1122 is the umbrella row)

New rows:

- The `answerOffer` Order: fields, validation, recorded in `market.offerAnswers`, cleared by the trade phase.
- The settlement with answers and the stop (section 4.3 table), before any interception draw; no sheet without a hold
  or money for one unit.
- `resolveTurnOrAsk` and the unchanged `resolveTurn`.
- The Offer Sheet dialog, its keys, and the minister's advice (inferred rule, named as such).
- The session's `pendingTurn`, the frozen computer Orders, the guard, reload and New game.
- The preference "Ask me about each offer".
- The Deal Book line for a declined offer.
- The computer answers by its bid and plans before any answer (FR-497 probe extended).
- Protected results unchanged, proved against the main commit the build starts from.

Rows amended:

- FR-062: for an asked human the bid amount becomes the sheet's suggested answer.
- FR-186: steps (1), (3) and (3b) take a recorded answer.
- FR-189: an answer above the bid pays the rest from the treasury, as an extra cost does today.
- FR-244: `offer-missed` gains the reason "declined".
- FR-497: the computer plans before any answer and never reads one.

Rows C9 does not change (main's numbers): FR-900 to FR-904 and FR-1120 (task C2; Demo gets the same sheets as Normal), FR-908
and FR-909 (C6), FR-910 to FR-913 (C7), FR-914 to FR-917 and FR-1121 (C8), FR-394 (the sheet shows the same deal
price), FR-492, FR-540 and FR-747 to FR-749.

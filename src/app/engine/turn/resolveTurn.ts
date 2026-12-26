import type { GameState, RulesRevision } from "@/types/GameState";
import type { NavalEngagement } from "@/types/Navy";
import { rejectedOrder, type Order } from "../orders/Order";
import { tryApplyOrder } from "../orders/apply";
import { advanceClock, promoteFreightCars, resetWorkers } from "../systems/turnHousekeeping";
import { createTurnContext, type GameEvent } from "./context";
import { runTurnPhases } from "./phases";
import { isGameOver, turnLimitOf } from "./gameOver";
import { settleCapitalChoice } from "../world/capitalSite";
import { scoreTable } from "../score/score";
import { dropResolvedIntents } from "./intents";
import { conquestWinner } from "../army/conquest";
import { councilMeeting } from "../council/council";
import type { GameOver } from "@/types/Score";
import type { NationId } from "@/types/Common";
import { marketRound, type MarketRoundPage } from "../market/marketRound";
import type { OfferQuestion, OfferSheet } from "../market/offerSheet";

export type OrdersByNation = Readonly<Record<string, readonly Order[]>>;

export interface TurnResult {
  state: GameState;
  events: GameEvent[];
  navalEngagements: NavalEngagement[];
}

/**
 * Applies the turn's orders: nations in state order (then unknown keys, sorted), each nation's
 * orders in the order given. An order filed under another nation's key, or refused by
 * validation, is skipped and reported as an `order-rejected` event.
 */
/** The submitting nations: those in the state in state order, then unknown keys, sorted. */
function submitters(state: GameState, ordersByNation: OrdersByNation): string[] {
  const submitted = Object.keys(ordersByNation);
  const known = state.nations.map((n) => n.id).filter((id) => submitted.includes(id));
  const unknown = submitted.filter((id) => !known.includes(id)).sort();
  return [...known, ...unknown];
}

export function applyTurnOrders(
  state: GameState,
  ordersByNation: OrdersByNation,
  emit: (event: GameEvent) => void
): { state: GameState; accepted: Order[] } {
  let s = state;
  const accepted: Order[] = [];
  for (const nationId of submitters(state, ordersByNation)) {
    for (const order of ordersByNation[nationId] ?? []) {
      if (order.nationId !== nationId) {
        emit({ type: "order-rejected", nationId, order, reason: "not-owner" });
        continue;
      }
      const { state: next, result } = tryApplyOrder(s, order);
      if (result.ok) {
        s = next;
        accepted.push(order);
      } else {
        emit({ type: "order-rejected", nationId, ...rejectedOrder(order, result) });
      }
    }
  }
  return { state: s, accepted };
}

/**
 * Resolves one turn (FR-011). This is the only place where the turn's orders are applied, every
 * system runs (the production phase builds the freight cars ordered this turn; they go into
 * service after the phases, FR-101), workers are reset and the turn and year advance. `seed` is
 * the game seed (normally `state.seed`); the RNG is
 * derived from it and the turn number, so the same state and orders always give the same result.
 *
 * Giving the orders here is equivalent to applying them with applyOrder first and passing none.
 *
 * Resolving the turn numbered `turnLimitOf(state)` ends the game (FR-068): `gameOver` records the
 * final scores, after the clock; so does a turn after which one Great Power is left standing, with
 * `reason` "conquest" and `winnerId` (FR-223), and, failing that, a Council meeting with a winner, with
 * `reason` "council" (FR-290, FR-295), which writes nothing else. Once the game is over this is a no-op
 * (FR-069): the same state object comes back and every given order is reported as refused with `game-over`.
 *
 * `rulesRevision` replays a historical turn under the rules it settled with (FR-641); a live End Turn leaves it out.
 */
export function resolveTurn(
  state: GameState,
  ordersByNation: OrdersByNation,
  seed: number = state.seed,
  { rulesRevision }: { rulesRevision?: RulesRevision } = {}
): TurnResult {
  return runTurn(state, ordersByNation, seed, { rulesRevision });
}

/** FR-1521: a turn settled, or stopped at an offer to ask about, with the round's market pages for the Trade Book. */
export type TurnOrOffer = ({ kind: "settled" } & TurnResult) | { kind: "offer"; sheet: OfferSheet; pages: MarketRoundPage[] };

/**
 * FR-1521: resolves the turn as `resolveTurn` does, unless a seller's offer reaches `askedNationId` that its `answerOffer`
 * Orders do not answer yet: then nothing is settled, and the first such offer comes back. The caller adds the answer and
 * calls again with the same orders and seed; the turn runs from its start to the next offer. With every offer answered the
 * result equals `resolveTurn` on the same state and orders, so a replay never asks.
 */
export function resolveTurnOrAsk(state: GameState, ordersByNation: OrdersByNation, askedNationId: NationId, seed: number = state.seed): TurnOrOffer {
  const asking: OfferQuestion = { nationId: askedNationId };
  const result = runTurn(state, ordersByNation, seed, { asking });
  return asking.sheet ? { kind: "offer", sheet: asking.sheet, pages: marketRound(result.events) ?? [] } : { kind: "settled", ...result };
}

function runTurn(
  state: GameState,
  ordersByNation: OrdersByNation,
  seed: number,
  { rulesRevision, asking }: { rulesRevision?: RulesRevision; asking?: OfferQuestion }
): TurnResult {
  const events: GameEvent[] = [];
  const navalEngagements: NavalEngagement[] = [];
  const pendingReports: { index: number; finalize: (end: GameState) => GameEvent }[] = [];
  const emit = (event: GameEvent, finalize?: (end: GameState) => GameEvent) => {
    if (finalize) pendingReports.push({ index: events.length, finalize });
    events.push(event);
  };

  if (isGameOver(state)) {
    for (const nationId of submitters(state, ordersByNation)) {
      for (const order of ordersByNation[nationId] ?? []) emit({ type: "order-rejected", nationId, order, reason: "game-over" });
    }
    return { state, events, navalEngagements };
  }

  // FR-1571: the suggested site stands unless these orders choose one
  const choosesNow = Object.values(ordersByNation).some((orders) => orders?.some((o) => o.kind === "chooseCapitalSite"));
  const applied = applyTurnOrders(choosesNow ? state : settleCapitalChoice(state), ordersByNation, emit);
  const ordered = settleCapitalChoice(applied.state);
  const ctx = createTurnContext({ turn: ordered.turn, seed, orders: applied.accepted, emit, rulesRevision, asking,
    onNavalEngagement: engagement => navalEngagements.push(engagement) });

  let s = runTurnPhases(ordered, ctx);
  if (asking?.sheet) return { state, events, navalEngagements };
  // Every phase that resolves intents has run: none of this turn is left (FR-152).
  s = dropResolvedIntents(s, ordered.turn);
  s = promoteFreightCars(s, ctx);
  s = resetWorkers(s, ctx);
  s = advanceClock(s, ctx);

  emit({ type: "turn-ended", turn: s.turn, year: s.year });

  // FR-223: one Great Power left standing ends the game at once, and no Council meets (FR-295)
  const conqueror = conquestWinner(s);
  // FR-290: the Council counts the state after the clock, so this turn's conquests vote for their new owners
  const council = conqueror === undefined ? councilMeeting(s, ordered.turn) : undefined;
  if (council) emit({ type: "council-met", turn: ordered.turn, year: ordered.year, ...council });

  // FR-295: a Council winner ends the game; else the turn limit does (FR-068)
  const end = conqueror !== undefined
    ? { reason: "conquest" as const, winnerId: conqueror }
    : council?.winnerId !== undefined
      ? { reason: "council" as const, winnerId: council.winnerId, decidedBy: council.decidedBy, council }
      : undefined;
  if (end || ordered.turn >= turnLimitOf(ordered)) {
    const gameOver: GameOver = { turn: ordered.turn, year: ordered.year, scores: scoreTable(s), ...end };
    s = { ...s, gameOver };
    emit({ type: "game-over", ...gameOver });
  }
  for (const { index, finalize } of pendingReports) events[index] = finalize(s);
  return { state: s, events, navalEngagements };
}

// FR-1761 to FR-1765 (owner's picks 2027-01-02: "info: 2 country page", "treaties: option 2 but moving the declare war to more
// visible place (perhaps similar to the "offer" card?)", "trade: option 2"): what a country's page shows, from our side. A read
// of the game and of its row (diplomacyView); every order and refusal is the row's. No React, no store.
import { computerSettings, marketModeOf, minorDemand, minorOffers, OVERTURE_COST, RELATION_WORDS, type Overture } from "@/engine";
import type { NationId } from "@/types/Common";
import type { GameState } from "@/types/GameState";
import type { TradeCommodity } from "@/types/Market";
import { lastTradeOrdersOf } from "@/engine/market/partners";
import { commodityName, money } from "../gameText";
import type { ControlView, CountryRowView, OrderedView } from "./diplomacyView";

/** One step of friendship: signed, ordered this turn, open now, or not yet (and why). */
export interface TreatyStep {
  overture: Overture;
  name: string;
  state: "signed" | "ordered" | "open" | "later";
  /** "$5,000"; absent when it is free. */
  cost?: string;
  /** What it is for, in one short line. */
  purpose: string;
  control: ControlView;
  /** The order that takes it back (state "ordered"). */
  withdraw?: ControlView;
}

const overtureOf = (c: ControlView): Overture | undefined => (c.order.kind === "proposeOverture" ? c.order.overture : undefined);

function purposeOf(state: GameState, row: CountryRowView, overture: Overture): string {
  const minor = row.kind === "Minor nation";
  switch (overture) {
    case "consulate":
      return minor && marketModeOf(state) === "partners" ? "Opens trade: every deal makes them like us more." : "Opens the way to an embassy.";
    case "embassy":
      return minor ? "Lets us give grants and send our workers in." : "Lets us give grants.";
    case "pact":
      return "They like us one step more.";
    case "alliance":
      return `We defend each other. They accept when ${RELATION_WORDS[computerSettings(state).diplomacy.allianceLevel]} or better.`;
    case "empire":
      return `They become our colony. They must be devoted to us${row.level === undefined ? "" : `; now ${RELATION_WORDS[row.level]}`}.`;
    case "peace":
      return "Ends the war at End Turn, if they accept.";
    case "war":
      return "The war starts next turn.";
  }
}

const orderedStep = (row: CountryRowView, overture: Overture): OrderedView | undefined => row.ordered.find((o) => o.icon === overture);

function stepOf(state: GameState, row: CountryRowView, control: ControlView, overture: Overture): TreatyStep {
  const ordered = orderedStep(row, overture);
  const signed = row.treaties.some((t) => t.icon === overture);
  return {
    overture,
    name: control.name,
    state: signed ? "signed" : ordered ? "ordered" : control.refusal === undefined ? "open" : "later",
    ...(OVERTURE_COST[overture] > 0 && { cost: money(OVERTURE_COST[overture]) }),
    purpose: purposeOf(state, row, overture),
    control,
    withdraw: ordered?.withdraw,
  };
}

/** The steps of friendship in their order: consulate, embassy, then a minor's pact and empire or a Great Power's alliance. */
export function treatySteps(state: GameState, row: CountryRowView): TreatyStep[] {
  return row.overtures.flatMap((c) => {
    const overture = overtureOf(c);
    return overture && overture !== "war" && overture !== "peace" ? [stepOf(state, row, c, overture)] : [];
  });
}

/** War and peace, a card each: "Declare war" at peace; at war "Propose peace" alone. */
export function warStep(state: GameState, row: CountryRowView): { atWar?: string; step?: TreatyStep } {
  const war = row.treaties.find((t) => t.war);
  const control = row.overtures.find((c) => overtureOf(c) === (war ? "peace" : "war"));
  const step = control && stepOf(state, row, control, war ? "peace" : "war");
  return { atWar: war?.text, step };
}

/** A good with its units: "5 Timber". */
export interface GoodView {
  good: TradeCommodity;
  name: string;
  units: number;
}

/**
 * FR-1765: what the country sells and wants to buy: a free minor's offers and demand of this turn, a Great Power's orders of the
 * last round (this turn's are its own, FR-497); most units first. A colony trades through its ruler.
 */
export function shopWindow(state: GameState, row: CountryRowView): { sells: GoodView[]; buys: GoodView[]; lastTurn: boolean } {
  const list = (amounts: Partial<Record<TradeCommodity, number>>): GoodView[] =>
    (Object.entries(amounts) as [TradeCommodity, number | undefined][])
      .filter(([, units]) => (units ?? 0) > 0)
      .map(([good, units]) => ({ good, name: commodityName(good), units: units! }))
      .sort((a, b) => b.units - a.units || a.name.localeCompare(b.name));
  const minor = state.minorNations.find((m) => m.id === row.id);
  if (!minor) {
    const last = lastTradeOrdersOf(state, row.id as NationId);
    return { sells: list(last.sell), buys: list(last.buy), lastTurn: true };
  }
  if (minor.colonyOf !== undefined) return { sells: [], buys: [], lastTurn: false };
  return { sells: list(minorOffers(state, row.id)), buys: list(minorDemand(state, row.id)), lastTurn: false };
}

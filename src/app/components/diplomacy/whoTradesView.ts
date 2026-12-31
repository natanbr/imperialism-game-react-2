// FR-1688, FR-1689 (owner 2026-12-30: "the who trades this should probably be part of 'diplomacy > trade' screen"): who sells
// and who buys a good, for the Trade screen's map and panel. It informs only: a bid or an offer may be placed with nobody
// trading the good. No React, no store.
import { boardOfTrade, countryName, tradeBarrier, type CountryId } from "@/engine";
import { lastTradeOrdersOf } from "@/engine/market/partners";
import type { TradeBarrier } from "@/engine/market/partners";
import type { GameState } from "@/types/GameState";
import type { TradeCommodity } from "@/types/Market";
import type { Nation } from "@/types/Nation";
import { UNKNOWN_FILL } from "../market/diplomaticMapView";
import { boardView } from "../market/boardView";
import type { DiplomacyIconName } from "./iconNames";
import type { MapBadge, WorldMapCountry } from "./worldMapView";

export type TradeSide = "sells" | "buys";

export interface Trader {
  id: CountryId;
  name: string;
  side: TradeSide;
  units: number;
  /** A Great Power's units are those of the last trade round: its orders of this turn are its own (FR-497). */
  lastTurn?: true;
  /** Why we cannot trade with it this turn, and that reason's picture; absent when we can. */
  barred?: { text: string; icon: DiplomacyIconName };
  /** "Arvelia sells 3", "Valdoria sold 2 last turn; at war with us": the tooltip, and what is read. */
  text: string;
}

const BARRED: Record<TradeBarrier, { text: string; icon: DiplomacyIconName }> = {
  "no-consulate": { text: "we need a consulate there first", icon: "consulate" },
  "at-war": { text: "at war with us", icon: "war" },
  boycott: { text: "a boycott stands between us", icon: "boycott" },
  "not-a-partner": { text: "no trade with us", icon: "boycott" },
};

/** The goods the picker offers, in the Board's order and with the Board's own rule for Oil and Fuel. */
export const tradedGoods = (state: GameState, nation: Nation): { good: TradeCommodity; name: string }[] =>
  boardView(state, nation).rows.map((r) => ({ good: r.commodity, name: r.name }));

/** Who sells and who buys `good`: the minors this turn, then the other Great Powers by their last round; open ones first. */
export function tradersOf(state: GameState, nationId: string, good: TradeCommodity): Trader[] {
  const trader = (id: CountryId, side: TradeSide, units: number, barrier: TradeBarrier | undefined, lastTurn?: true): Trader => {
    const name = countryName(state, id) ?? id;
    const did = lastTurn ? (side === "sells" ? `offered ${units} last turn` : `wanted ${units} last turn`) : `${side} ${units}`;
    const barred = barrier && BARRED[barrier];
    return { id, name, side, units, ...(lastTurn ? { lastTurn } : {}), ...(barred ? { barred } : {}), text: `${name} ${did}${barred ? `; ${barred.text}` : ""}` };
  };
  const row = boardOfTrade(state, nationId).find((r) => r.commodity === good);
  const powers = state.nations.filter((n) => n.id !== nationId).map((n) => ({ id: n.id, last: lastTradeOrdersOf(state, n.id), barrier: tradeBarrier(state, nationId, n.id) }));
  const all = [
    ...(row?.sellers ?? []).map((s) => trader(s.minorId, "sells", s.units, s.barrier)),
    ...powers.filter((p) => (p.last.sell[good] ?? 0) > 0).map((p) => trader(p.id, "sells", p.last.sell[good]!, p.barrier, true)),
    ...(row?.buyers ?? []).map((b) => trader(b.minorId, "buys", b.units, b.barrier)),
    ...powers.filter((p) => (p.last.buy[good] ?? 0) > 0).map((p) => trader(p.id, "buys", p.last.buy[good]!, p.barrier, true)),
  ];
  return [...all.filter((t) => !t.barred), ...all.filter((t) => t.barred)];
}

/** The traders we cannot trade with, by what stands in the way. */
export function barredBy(traders: readonly Trader[]): { icon: DiplomacyIconName; text: string; traders: Trader[] }[] {
  const groups = new Map<DiplomacyIconName, { icon: DiplomacyIconName; text: string; traders: Trader[] }>();
  for (const t of traders) {
    if (!t.barred) continue;
    const group = groups.get(t.barred.icon) ?? { ...t.barred, traders: [] };
    group.traders.push(t);
    groups.set(t.barred.icon, group);
  }
  return [...groups.values()];
}

/** The Trade map with a good picked: its traders keep their colour and say what they trade; every other land turns pale. */
export function traderMap(countries: readonly WorldMapCountry[], traders: readonly Trader[]): WorldMapCountry[] {
  return countries.map((country) => {
    if (country.home) return country;
    const here = traders.filter((t) => t.id === country.id);
    const badges = here.map((t): MapBadge => ({
      kind: t.side, icon: t.side === "sells" ? "exports" : "imports", title: t.text, text: String(t.units), ...(t.barred ? { barred: t.barred.icon } : {}),
    }));
    const words = here.length > 0 ? here.map((t) => t.text.slice(t.name.length + 1)) : ["does not trade it"];
    return { ...country, badges, fill: here.length > 0 ? country.fill : UNKNOWN_FILL, label: [country.name, ...words].join(", ") };
  });
}

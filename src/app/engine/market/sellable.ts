// FR-1123, FR-1124 (J8, OC-10): what a Great Power may offer for sale this turn. Rules 06 section 2 [M p66]: the
// sellable stock is the warehouse less what industry was ordered to use this turn, so an offer never takes the inputs of
// this turn's production orders. Pure reads shared by the sell-order check and the Board of Trade's Available column.
import { settlementRevision, settlesUnder, type GameState, type RulesRevision } from "@/types/GameState";
import type { Nation } from "@/types/Nation";
import type { TradeCommodity } from "@/types/Market";
import { planProduction, refinesOil } from "../industry/productionPlan";

/**
 * FR-1123: whether offers leave this turn's industry inputs at home: on a province map from rules "j8" on (orders and
 * views ask under this build's rules); two islands keeps its v1 rule, the whole warehouse.
 */
export const sellsAfterIndustry = (state: GameState, revision: RulesRevision = settlementRevision(state)): boolean =>
  settlementRevision(state) !== "m18d" && settlesUnder(revision, "j8");

/**
 * FR-1123: the units of the commodity the nation may still offer: its warehouse (offered units already left it, FR-061)
 * less the units this turn's production plan takes (`planProduction`: freight cars, the Power Plant's fuel, each
 * building's orders as the stock and labour allow), never below 0. The whole warehouse where `sellsAfterIndustry` fails.
 */
export function sellableStock(state: GameState, nation: Nation, commodity: TradeCommodity): number {
  const held = (nation.warehouse as Record<string, number>)[commodity] ?? 0;
  if (!sellsAfterIndustry(state)) return held;
  const after = planProduction(nation, { refinesOil: refinesOil(state) }).stock[commodity] ?? 0;
  return Math.max(0, Math.min(held, after));
}

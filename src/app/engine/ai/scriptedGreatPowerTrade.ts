// The scripted Great Power's trade with the other Great Power in a "partners" market (M13, FR-493, card Q118 (a)).
// economy.ts `planTrade` adds these amounts to the caps it takes from the minors (scriptedPartners.ts) and bids for the
// `buy` amounts after the bids for its mills' inputs (the `standing` steel bid, FR-539, before them). It reads only what a
// human of the nation could see (FR-497):
// its own state, the diplomacy record (the Diplomacy screen) and the other Great Powers' public orders of last turn
// (FR-491), never another nation's orders of this turn.
import type { NationId } from "@/types/Common";
import type { GameState } from "@/types/GameState";
import type { TradeAmounts, TradeCommodity } from "@/types/Market";
import { GoodsType, MaterialType, ResourceType } from "@/types/Resource";
import { SCORE_WEIGHTS } from "@/definisions/scoreWeights";
import { marketOf, priceOf } from "../market/market";
import { lastTradeOrdersOf, marketModeOf, tradeBarrier, tradeOrdersTwoTurnsAgoOf, unsoldOffersOf } from "../market/partners";
import { turnLimitOf } from "../turn/gameOver";
import { computerSettings } from "./computerSettings";
import { livesMinors } from "../market/minorMarkets";

/** What the nation may trade with another Great Power this turn, beyond what the minors it may trade with offer and want. */
export interface GreatPowerTradeCaps {
  /** FR-493 (a): units it bids for from another Great Power; each is both the bid and its cap above the minors' supply. */
  buy: TradeAmounts;
  /** FR-493 (b): units its offers may add above the minors' demand (another Great Power's bids of last turn). */
  sell: TradeAmounts;
  /**
   * FR-493 (a), M13 T-15: the commodities of `buy` another Great Power it may trade with offered last turn (FR-491).
   * `planTrade` bids for these before its mills' inputs, so a rival that answers its bid finds it again; the others after.
   * FR-541: also a commodity it bid for last turn in answer to that Great Power's offer of the turn before, which the
   * other one sees on its Board now and may be answering.
   */
  offeredLastTurn: TradeCommodity[];
  /**
   * FR-539 (card Q136 (b)): the standing bid, the level's `trade.rivalStandingBid` steel (Normal 1) toward a Great Power
   * a person plays, from turn `trade.rivalStandingFromTurn` (Normal 7), while `buy` has steel. `planTrade` places it before its mills' inputs, so the person's
   * Board shows "Valdoria bid for 1 last turn" on the Steel row and may offer steel (FR-494, FR-540).
   */
  standing: TradeAmounts;
  /**
   * FR-1012 (D7): in a game begun with living minors, the standing bid on the turns `standing` is empty because next turn's
   * stock does not pair with steel, while a pair is worth buying: `planTrade` places it last, only into a hold nothing else
   * took, so it moves none of its other orders (unanswered, it is refunded in the trade phase).
   */
  lateStanding: TradeAmounts;
  /**
   * FR-1032 (D2, T-009): the raw inputs (`RAW_INPUTS`) the Great Powers it may trade with offered last turn and nobody
   * bought (FR-747's `unsoldOffers`; such an offer stays buyable, FR-748), which its bids for its mills' inputs may take on
   * top of the minors' offers.
   * Empty on a level without `trade.rivalSupply`.
   */
  supply: TradeAmounts;
  /**
   * FR-1031 (D2, T-009): the lumber, steel and raw inputs (`SURPLUS`) the Great Powers it may trade with bid for last turn
   * (FR-491): `planTrade` offers its own beyond next turn's use, up to these. Empty on a level without `trade.surplusOffers`.
   */
  wanted: TradeAmounts;
}

// FR-493 (a), FR-539: at most `trade.rivalPairBid` lumber and as many steel a turn (Normal 2: two pairs, the 4 holds of
// FR-063); the standing steel bid of `trade.rivalStandingBid` (Normal 1; steel only: the standing lumber bid of card Q136
// moved the both-scripted games more, Valdoria's wars on Testland 10 -> 21 of 24 against 10 -> 11, and the Lumber row
// already works for a person who answers the Board, FR-541) from turn `trade.rivalStandingFromTurn` (Normal 7: turns 1 to
// 6 stay as they were, so M12's continent pin of turn 6 in tests/engine/scriptedScore.test.ts does not move). Each is the
// level's (engine/ai/computerSettings.ts, FR-920).

/** FR-1032: the mills' raw inputs (FR-245 (b)) it may buy from another Great Power's offer of last turn. */
const RAW_INPUTS: readonly TradeCommodity[] = [ResourceType.Timber, ResourceType.Coal, ResourceType.IronOre, ResourceType.Cotton, ResourceType.Wool];
/** FR-1031: what it may offer another Great Power that bid for it: the pair's materials and the mills' raw inputs. */
const SURPLUS: readonly TradeCommodity[] = [MaterialType.Lumber, MaterialType.Steel, ...RAW_INPUTS];

// Shared by every call without trade caps: frozen to the leaves (D2 review), so no caller can change the next one's.
const NONE: GreatPowerTradeCaps = Object.freeze({
  buy: Object.freeze({}), sell: Object.freeze({}), offeredLastTurn: Object.freeze([]) as unknown as TradeCommodity[], standing: Object.freeze({}),
  lateStanding: Object.freeze({}), supply: Object.freeze({}), wanted: Object.freeze({}),
});

/** The goods it offers in "partners" (FR-245 (c)); FR-493 (b) raises only their caps. */
const GOODS: readonly TradeCommodity[] = [GoodsType.Clothing, GoodsType.Furniture, GoodsType.Hardware];

/** A lumber + steel pair expands one capacity point (FR-128's PAIR_VALUE, economy.ts; not imported: economy.ts imports this file). */
const PAIR_VALUE = SCORE_WEIGHTS.pointsPerCapacity * SCORE_WEIGHTS.dollarsPerPoint;

/**
 * FR-493: the caps of this turn, from the state as `planTrade` sees it after the consulate and the grants, and the
 * projected warehouse at the start of next turn (`next`: this turn's run and shipment in, before trade). Only in
 * "partners" (FR-498), and only toward a Great Power it may trade with in this End Turn's trade phase as it knows it
 * (`tradeBarrier`, FR-185, FR-246: not at war, no boycott). M13 review EFD-1: its own war or boycott ordered this turn
 * already counts (planWarDeclaration runs first); the order-time check alone did not stop an offer raised for a rival it
 * was declaring war on, because the minors that want the good are buyers too. The other nation's orders of this turn
 * are not read (FR-497).
 */
export function greatPowerTradeCaps(state: GameState, nationId: NationId, next: Readonly<Record<string, number>>, shipLumber = 0): GreatPowerTradeCaps {
  if (marketModeOf(state) !== "partners") return NONE;
  const rivals = state.nations
    .map((n) => n.id)
    .filter((id) => id !== nationId && tradeBarrier(state, nationId, id) === undefined)
    .sort();
  if (rivals.length === 0) return NONE;
  // A partner can answer our published bid one turn later. Lumber earmarked for a hull cannot
  // also expand a mill, so include that need while a recent public offer identifies a supplier.
  const supplier = shipLumber > 0 && rivals.some(id =>
    (lastTradeOrdersOf(state, id).sell.lumber ?? 0) > 0 || (tradeOrdersTwoTurnsAgoOf(state, id).sell.lumber ?? 0) > 0);
  const available = supplier ? { ...next, lumber: Math.max(0, (next.lumber ?? 0) - shipLumber) } : next;
  const buy = pairBids(state, nationId, available);
  // FR-539: only toward a person, who reads the Board; a computer Great Power offers goods only (FR-245 (c)), so a
  // standing bid toward it would only take a hold. Who plays a nation is public, as the Diplomacy screen's answers use it.
  const toPerson = rivals.some((id) => state.nations.find((n) => n.id === id)?.controller === "human");
  const steel = buy[MaterialType.Steel] ?? 0;
  const { rivalStandingBid, rivalStandingFromTurn, rivalSupply, surplusOffers, lateStanding: lateEverywhere } = computerSettings(state, nationId).trade;
  const standing: TradeAmounts =
    toPerson && state.turn >= rivalStandingFromTurn && steel > 0 ? { [MaterialType.Steel]: Math.min(rivalStandingBid, steel) } : {};
  // FR-1012 (D7): measured with living minors, FR-539 (Board) fell from 18 to 15 of 24 games on the same mean (9.1 bids
  // of the 13 turns from turn 7): the stock-paired bid is a coin flip at the row's bar (T-026). FR-1274 (T2): on a level with
  // `trade.lateStanding`, in every game (with deals at this turn's price, FR-1125, the row fell from 18 to 15 the same way)
  const lateStanding: TradeAmounts =
    (livesMinors(state) || lateEverywhere) && toPerson && state.turn >= rivalStandingFromTurn && steel === 0 && rivalStandingBid > 0 && pairWorthBuying(state)
      ? { [MaterialType.Steel]: rivalStandingBid } : {};
  const own = lastTradeOrdersOf(state, nationId);
  const offeredLastTurn = (Object.keys(buy) as TradeCommodity[]).filter((c) =>
    rivals.some((id) => {
      const theirs = lastTradeOrdersOf(state, id);
      if ((theirs.sell[c] ?? 0) > 0) return true;
      // FR-541: the other one may offer only after our bid of the turn before (Q118 (a)), so it can never offer on two
      // turns running unless we bid on two turns running. Without this, answer and offer stayed one turn apart.
      if ((own.buy[c] ?? 0) > 0 && (tradeOrdersTwoTurnsAgoOf(state, id).sell[c] ?? 0) > 0) return true;
      const traded = [...Object.values(theirs.sell), ...Object.values(theirs.buy)].some((n) => (n ?? 0) > 0);
      return (own.buy[c] ?? 0) > 0 && traded && (theirs.buy[c] ?? 0) === 0;
    })
  );
  const supply = rivalSupply ? unsold(state, rivals) : {};
  const wanted = surplusOffers ? summed(state, rivals, SURPLUS) : {};
  return { buy, sell: rivalBids(state, rivals), offeredLastTurn, standing, lateStanding, supply, wanted };
}

/** FR-1031: the units of each commodity the rivals bid for last turn (FR-491). */
function summed(state: GameState, rivals: readonly NationId[], commodities: readonly TradeCommodity[]): TradeAmounts {
  const amounts: TradeAmounts = {};
  for (const commodity of commodities) {
    const units = rivals.reduce((sum, id) => sum + (lastTradeOrdersOf(state, id).buy[commodity] ?? 0), 0);
    if (units > 0) amounts[commodity] = units;
  }
  return amounts;
}

/**
 * FR-1032: the units of each raw input (`RAW_INPUTS`) the rivals offered last turn that nobody bought (FR-747's
 * `unsoldOffersOf`), the part of their offers still buyable this turn (FR-748). D2 review: not their offers as placed
 * (`lastOrders`), whose sold units are gone.
 */
function unsold(state: GameState, rivals: readonly NationId[]): TradeAmounts {
  const amounts: TradeAmounts = {};
  for (const commodity of RAW_INPUTS) {
    const units = rivals.reduce((sum, id) => sum + (unsoldOffersOf(state, id)[commodity] ?? 0), 0);
    if (units > 0) amounts[commodity] = units;
  }
  return amounts;
}

/**
 * FR-493 (a), the pairs FR-128 would buy in "world": while a lumber + steel pair costs less than PAIR_VALUE and a turn
 * follows, the side that pairs next turn's stock first (steel for lumber over steel, and the other way round), then
 * whole pairs, at most the level's `trade.rivalPairBid` of each. Cash, holds and the reserve are `planTrade`'s `bid` limits.
 */
/** FR-493 (a): a turn follows and a lumber + steel pair costs less than PAIR_VALUE. */
function pairWorthBuying(state: GameState): boolean {
  if (turnLimitOf(state) - state.turn <= 0) return false;
  const market = marketOf(state);
  return priceOf(market, MaterialType.Lumber) + priceOf(market, MaterialType.Steel) < PAIR_VALUE;
}

function pairBids(state: GameState, nationId: NationId, next: Readonly<Record<string, number>>): TradeAmounts {
  if (!pairWorthBuying(state)) return {};
  const lumber = next[MaterialType.Lumber] ?? 0;
  const steel = next[MaterialType.Steel] ?? 0;
  const { rivalPairBid } = computerSettings(state, nationId).trade;
  const lumberUp = Math.min(rivalPairBid, Math.max(0, steel - lumber));
  const steelUp = Math.min(rivalPairBid, Math.max(0, lumber - steel));
  const pairs = rivalPairBid - Math.max(lumberUp, steelUp);
  const bids: TradeAmounts = {};
  if (lumberUp + pairs > 0) bids[MaterialType.Lumber] = lumberUp + pairs;
  if (steelUp + pairs > 0) bids[MaterialType.Steel] = steelUp + pairs;
  return bids;
}

/** FR-493 (b): what the other Great Powers it may trade with bid last turn for each good (FR-491). */
function rivalBids(state: GameState, rivals: readonly NationId[]): TradeAmounts {
  const caps: TradeAmounts = {};
  for (const commodity of GOODS) {
    const units = rivals.reduce((sum, id) => sum + (lastTradeOrdersOf(state, id).buy[commodity] ?? 0), 0);
    if (units > 0) caps[commodity] = units;
  }
  return caps;
}

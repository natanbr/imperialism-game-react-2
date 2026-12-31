// Nation-to-nation trade (M7): who offers and wants what, who may trade with whom, and whom a minor favours.
// Pure reads shared by the trade phase, the scripted player and the Board of Trade screen.
import type { CountryId, MinorNationId, NationId } from "@/types/Common";
import { settlementRevision, settlesUnder, type GameState, type RulesRevision } from "@/types/GameState";
import type { MarketMode, TradeAmounts, TradeCommodity, TradeOrders } from "@/types/Market";
import { BOARD_ORDER, MINOR_DEMAND, MINOR_OFFER_CAP } from "@/definisions/partnersMarket";
import { pairKey, relationOf } from "../diplomacy/relations";
import { SUBSIDY_PERCENTS } from "@/definisions/diplomacyRules";
import type { SubsidyPercent } from "@/types/Diplomacy";
import { diplomacySystem } from "../systems/diplomacySystem";
import { createTurnContext } from "../turn/context";
import { intentOrder } from "../turn/intents";
import { fnv1a32 } from "../rng";
import { isGreatPower, minorNationById } from "../world/countries";
import { isTradeCommodity, marketOf, priceOf, tradeOrdersOf } from "./market";
import { demandResponse, growthFactor, livesMinors, livingUnits, supplyResponse } from "./minorMarkets";
import { START_PRICES } from "@/definisions/marketPrices";
import { nationById } from "../orders/queries";
import { sellableStock } from "./sellable";
import { yieldOf } from "../map/mapHelpers";

/** The market's mode (FR-242; read as "world" when the market has no mode, or there is no market). */
export const marketModeOf = (state: GameState): MarketMode => state.market?.mode ?? "world";

/**
 * The minor's land offer of 1815 (FR-183, Q27): for each tradeable resource, one unit per tile of its provinces that holds it
 * (found), at most MINOR_OFFER_CAP, leaving out the tiles a Great Power holds (FR-634); and, apart, those held tiles'
 * `yieldOf` units at the held level (FR-635). Empty for an unknown id.
 */
function minorLandOffers(state: GameState, minorId: MinorNationId): { land: TradeAmounts; developed: TradeAmounts } {
  const land: TradeAmounts = {};
  const developed: TradeAmounts = {};
  if (!minorNationById(state, minorId)) return { land, developed };
  const tileIds = new Set(state.provinces.filter((p) => p.ownerId === minorId).flatMap((p) => p.tileIds));
  for (const tile of state.map.tiles.flat()) {
    const resource = tile.resource;
    if (!tileIds.has(tile.id) || !resource || resource.discovered === false || !isTradeCommodity(resource.type)) continue;
    if (state.overseasLand?.[tile.id]) developed[resource.type] = (developed[resource.type] ?? 0) + yieldOf(tile);
    else land[resource.type] = Math.min(MINOR_OFFER_CAP, (land[resource.type] ?? 0) + 1);
  }
  return { land, developed };
}

/**
 * What the minor offers this turn (FR-183, Q27): for each tradeable resource, one unit per tile of its provinces that holds it
 * (found), at most MINOR_OFFER_CAP; nothing for an unknown id. The stock is endless: units not sold vanish and the same
 * offer comes every turn.
 * FR-635: a tile a Great Power holds (FR-634) leaves that count, and its `yieldOf` units at the held level join the
 * offer outside the cap; a colony offers those developed units, which only its owner may buy (`settledTradeBarrier`).
 * FR-1007 (D7): in a game begun with living minors the land's count is `livingUnits(count, growthFactor, supplyResponse)`:
 * times the minor's growth and P / P0 at the board price (within bounds), rounded; the developed units stay as they are.
 */
export function minorOffers(state: GameState, minorId: MinorNationId): TradeAmounts {
  // FR-744: a colony offers the raw materials of the land it kept (joined or protected, FR-740, FR-742), to its owner only;
  // a conquered colony owns no province (FR-224), so its own count is empty
  const { land, developed } = minorLandOffers(state, minorId);
  const offers: TradeAmounts = { ...land };
  if (livesMinors(state)) {
    const factor = growthFactor(minorNationById(state, minorId));
    const market = marketOf(state);
    for (const [commodity, units] of Object.entries(land) as [TradeCommodity, number][]) {
      offers[commodity] = livingUnits(units, factor, supplyResponse(priceOf(market, commodity), START_PRICES[commodity]));
    }
  }
  for (const [commodity, units] of Object.entries(developed) as [TradeCommodity, number][]) {
    if (units > 0) offers[commodity] = (offers[commodity] ?? 0) + units;
  }
  return offers;
}

/**
 * What the minor bids for this turn (FR-184, Q27): 2 clothing, 2 furniture, 2 hardware; a colony too (FR-224, which
 * replaces FR-249's empty colony demand), and only its owner may fill it (`settledTradeBarrier`); nothing for an
 * unknown id. FR-1008 (D7): in a game begun with living minors each is `livingUnits(2, growthFactor, demandResponse)`:
 * times the minor's growth and P0 / P at the board price (within bounds), rounded.
 */
export function minorDemand(state: GameState, minorId: MinorNationId): TradeAmounts {
  const minor = minorNationById(state, minorId);
  if (!minor) return {};
  if (!livesMinors(state)) return { ...MINOR_DEMAND };
  const factor = growthFactor(minor);
  const market = marketOf(state);
  const demand: TradeAmounts = {};
  for (const [commodity, units] of Object.entries(MINOR_DEMAND) as [TradeCommodity, number][]) {
    demand[commodity] = livingUnits(units, factor, demandResponse(priceOf(market, commodity), START_PRICES[commodity]));
  }
  return demand;
}

/**
 * FR-1009 (D7): what the minors' market adds to this turn's price step, per commodity, in units (not rounded): the units
 * they want beyond their 1815 demand at the start price, minus the units they offer beyond their 1815 land offer, both
 * before rounding (`growthFactor` times the price's answer); the developed land's units (FR-635) are left out. Empty
 * without living minors, and at the start too (factor 1 at the start price): only the minors' growth and the price's
 * answer move it.
 */
export function minorMarketPressure(state: GameState): TradeAmounts {
  const pressure: TradeAmounts = {};
  if (!livesMinors(state)) return pressure;
  const market = marketOf(state);
  const add = (commodity: TradeCommodity, units: number) => {
    if (units !== 0) pressure[commodity] = (pressure[commodity] ?? 0) + units;
  };
  for (const minor of [...state.minorNations].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
    const factor = growthFactor(minor);
    const { land } = minorLandOffers(state, minor.id);
    for (const [commodity, units] of Object.entries(land) as [TradeCommodity, number][]) {
      add(commodity, -(units * factor * supplyResponse(priceOf(market, commodity), START_PRICES[commodity]) - units));
    }
    for (const [commodity, units] of Object.entries(MINOR_DEMAND) as [TradeCommodity, number][]) {
      add(commodity, units * factor * demandResponse(priceOf(market, commodity), START_PRICES[commodity]) - units);
    }
  }
  return pressure;
}

/**
 * FR-401 (card Q90): the order in which a minor breaks a tie between Great Powers, fixed for the whole game: the
 * founding order rotated by a hash of the game's seed and the minor's id (FNV-1a, then MurmurHash3's finaliser so that
 * close strings spread). No random stream is drawn (FR-019) and the turn plays no part.
 */
export function partnerTieOrder(state: GameState, minorId: MinorNationId): NationId[] {
  const founding = intentOrder(state, 1);
  if (founding.length === 0) return [];
  let h = fnv1a32(`${state.seed}:${minorId}`);
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  const start = (h >>> 0) % founding.length;
  return [...founding.slice(start), ...founding.slice(0, start)];
}

/**
 * The Great Powers in the order the minor deals with them (FR-187, Q28): highest relation points plus half
 * the subsidy percent that Great Power set toward it first; ties in the minor's `partnerTieOrder` (FR-401; until M12 the
 * turn's `intentOrder`, so an untouched minor changed its favourite every turn).
 */
export function partnerRanking(state: GameState, minorId: MinorNationId): NationId[] {
  const order = partnerTieOrder(state, minorId);
  const weight = (nationId: NationId): number => {
    const entry = relationOf(state, nationId, minorId);
    return entry ? entry.points + (entry.subsidies[nationId] ?? 0) / 2 : -Infinity;
  };
  return order
    .map((nationId, index) => ({ nationId, index, weight: weight(nationId) }))
    .sort((a, b) => b.weight - a.weight || a.index - b.index)
    .map(({ nationId }) => nationId);
}

/**
 * The first of the minor's `partnerRanking` (FR-187), whether or not it may trade there. The trade phase passes over a
 * barred one (`firstOpenPartner`); the computer's consulate plan still reads this (BACKLOG T-090).
 */
export const favouritePartner = (state: GameState, minorId: MinorNationId): NationId | undefined => partnerRanking(state, minorId)[0];

/**
 * FR-1503: the Great Power the minor offers to first and sells to first this turn: the first of its `partnerRanking`
 * that may trade with it (FR-185), as `settlePartnerTrade` deals; undefined when none may.
 */
export const firstOpenPartner = (state: GameState, minorId: MinorNationId): NationId | undefined =>
  partnerRanking(state, minorId).find((id) => settledTradeBarrier(state, id, minorId) === undefined);

/**
 * FR-914 (roadmap C8, Q-14; rules 06 section 5, rules 11 section 3.4: the Foreign Minister's Ctrl-click): the smallest
 * subsidy step (`SUBSIDY_PERCENTS`, None first) that puts `nationId` first in the minor's `partnerRanking` with its own
 * subsidy set to that step and every other figure as recorded (points, the rivals' subsidies, the FR-401 tie order);
 * 100 when no step does, and for a minor with no relation entry. A subsidy in force larger than needed gives the smaller
 * step. The ranking formula is the remake's (gaps A3), so the step can differ from the original's.
 * FR-1501: a rival that may not trade with the minor (FR-185) is passed over, as the trade phase passes over it
 * (`settlePartnerTrade`); our own barrier is the trade policy's refusal (FR-162), not the ranking's.
 */
export function favouriteSubsidyStep(state: GameState, nationId: NationId, minorId: MinorNationId): 0 | SubsidyPercent {
  const key = pairKey(nationId, minorId);
  const entry = relationOf(state, nationId, minorId);
  if (!entry) return 100;
  const withStep = (percent: 0 | SubsidyPercent): GameState => {
    const subsidies = { ...entry.subsidies };
    if (percent === 0) delete subsidies[nationId];
    else subsidies[nationId] = percent;
    return { ...state, diplomacy: { ...state.diplomacy, [key]: { ...entry, subsidies } } };
  };
  // Our own subsidy moves no barrier, so the rivals barred on `state` stay barred at every step
  const barred = new Set(
    state.nations.filter((n) => n.id !== nationId && settledTradeBarrier(state, n.id, minorId) !== undefined).map((n) => n.id)
  );
  const dealsFirst = (s: GameState) => partnerRanking(s, minorId).find((id) => !barred.has(id));
  return SUBSIDY_PERCENTS.find((percent) => dealsFirst(withStep(percent)) === nationId) ?? 100;
}

/**
 * FR-915: `favouriteSubsidyStep` on the record this End Turn's trade phase will find as `nationId` knows it
 * (`diplomacyAfterThisTurn`, FR-246, FR-497): its own grants and policies of this turn count, no other nation's orders.
 */
export const autoSubsidyStep = (state: GameState, nationId: NationId, minorId: MinorNationId): 0 | SubsidyPercent =>
  favouriteSubsidyStep(diplomacyAfterThisTurn(state, nationId), nationId, minorId);

/** Why two countries may not trade this turn (FR-185); undefined when they may. */
export type TradeBarrier = "not-a-partner" | "at-war" | "boycott" | "no-consulate";

/**
 * FR-1263, FR-1268 (rules "j21", OC-46; rules 06 sections 2 and 7.4): whether a Great Power trades with a minor where it
 * holds no consulate: in a game begun with the marker `tradeWithoutConsulate` (New game leaves it off, BACKLOG T-066), on
 * a province map, from rules "j21" on (orders and views ask under this build's rules, the trade phase under the turn's).
 * Every other game, two islands and older revisions keep FR-185's consulate barrier.
 */
export const tradesWithoutConsulate = (state: GameState, revision: RulesRevision = settlementRevision(state)): boolean =>
  state.tradeWithoutConsulate === true && settlementRevision(state) !== "m18d" && settlesUnder(revision, "j21");

/**
 * Why `nationId` (a Great Power) may not trade with `countryId` on the diplomacy record as it stands, or
 * undefined when it may (FR-185): at war, a boycott by either side, or, with a minor, no consulate (FR-1263: not from
 * rules "j21" on, `tradesWithoutConsulate`). Minors never trade with each other, nor anyone with itself or an unknown
 * country. A colony trades with its owner alone (FR-224). The trade phase reads this with the turn's `revision`: the
 * diplomacy phase before it has already settled this turn's intents.
 */
export function settledTradeBarrier(state: GameState, nationId: NationId, countryId: CountryId, revision?: RulesRevision): TradeBarrier | undefined {
  if (!isGreatPower(state, nationId) || nationId === countryId) return "not-a-partner";
  // FR-224: a colony trades with its owner only, with no consulate needed (Imp1: it buys only from its conqueror)
  const colonyOf = minorNationById(state, countryId)?.colonyOf;
  if (colonyOf !== undefined) return colonyOf === nationId ? undefined : "not-a-partner";
  const entry = relationOf(state, nationId, countryId);
  if (!entry) return "not-a-partner";
  if (entry.war) return "at-war";
  if (entry.boycotts.length > 0) return "boycott";
  if (isGreatPower(state, countryId)) return undefined;
  if (entry.consulates.includes(nationId) || tradesWithoutConsulate(state, revision)) return undefined;
  return "no-consulate";
}

/**
 * FR-1267 (J21, BACKLOG T-066): the barrier the computer plans its minor trade by: `tradeBarrier`, and "no-consulate"
 * with a free minor where it holds no consulate (as the trade phase will find it, FR-246), so that under rules "j21" its
 * consulates, bid caps and offer caps stay as before; the trade phase itself lets it deal with any open minor.
 */
export function plannedTradeBarrier(state: GameState, nationId: NationId, countryId: CountryId): TradeBarrier | undefined {
  const barrier = tradeBarrier(state, nationId, countryId);
  if (barrier !== undefined || !tradesWithoutConsulate(state) || isGreatPower(state, countryId) || minorNationById(state, countryId)?.colonyOf !== undefined) return barrier;
  const entry = relationOf(diplomacyAfterThisTurn(state, nationId), nationId, countryId);
  return entry && !entry.consulates.includes(nationId) ? "no-consulate" : undefined;
}

/** By state (states are never changed), then by the nation whose intents were resolved: the state after this turn's diplomacy phase. */
const afterDiplomacy = new WeakMap<GameState, Map<NationId, GameState>>();

/**
 * The state as the trade phase of this End Turn will find it as far as `viewerId` knows (FR-246): its own diplomacy
 * intents of this turn resolved by the diplomacy phase itself (a consulate, a war, a peace, a boycott set or lifted, and
 * any of them failing), events dropped. Only the viewer's intents and market orders enter the forecast (FR-497).
 * Only its own cash is available for payments: a rival's balance would reveal money its private orders reserved.
 * A peace or an alliance a human Great Power still has to answer is not made until it answers.
 */
export function diplomacyAfterThisTurn(state: GameState, viewerId: NationId): GameState {
  let byViewer = afterDiplomacy.get(state);
  if (!byViewer) {
    byViewer = new Map();
    afterDiplomacy.set(state, byViewer);
  }
  let next = byViewer.get(viewerId);
  if (!next) {
    const own: GameState = {
      ...state,
      intents: state.intents.filter((i) => i.nationId === viewerId),
      nations: state.nations.map((nation) => {
        if (nation.id === viewerId) return nation;
        const rival = { ...nation, treasury: 0 };
        delete rival.creditAccount;
        return rival;
      }),
      ...(state.market && { market: { ...state.market, orders: { [viewerId]: tradeOrdersOf(state, viewerId) } } }),
    };
    next = diplomacySystem(own, createTurnContext({ turn: state.turn, seed: state.seed }));
    byViewer.set(viewerId, next);
  }
  return next;
}

/**
 * Why `nationId` may not trade with `countryId` in this End Turn's trade phase, or undefined when it may
 * (FR-185, FR-246): `settledTradeBarrier` on the record after this turn's diplomacy phase as `viewerId` (by default
 * `nationId`) knows it (`diplomacyAfterThisTurn`), so the Board of Trade and the scripted player see what the trade phase
 * will (a consulate ordered this turn counts; a war declared this turn already stops trade; a boycott set or lifted this
 * turn already counts), and never another nation's orders of this turn (FR-497).
 */
export const tradeBarrier = (state: GameState, nationId: NationId, countryId: CountryId, viewerId: NationId = nationId): TradeBarrier | undefined =>
  settledTradeBarrier(diplomacyAfterThisTurn(state, viewerId), nationId, countryId);

const sortedMinorIds = (state: GameState): MinorNationId[] => state.minorNations.map((m) => m.id).sort();

/** The other Great Powers, in id order. */
const otherPowersOf = (state: GameState, nationId: NationId): NationId[] =>
  state.nations
    .map((n) => n.id)
    .filter((id) => id !== nationId)
    .sort();

/**
 * FR-491: the nation's public trade orders of last turn (`market.lastOrders`), as copies; empty when it had none, in
 * "world", and in a game saved before M13 (no field). What the other Great Power's rules and the Board of Trade may read
 * of another nation's trade (FR-497): never this turn's `market.orders`.
 */
export function lastTradeOrdersOf(state: GameState, nationId: NationId): TradeOrders {
  const last = state.market?.lastOrders?.[nationId];
  return { sell: { ...(last?.sell ?? {}) }, buy: { ...(last?.buy ?? {}) } };
}

/** FR-747: the nation's offers the last trade phase sold to nobody (`market.unsoldOffers`), as a copy; empty when none. */
export function unsoldOffersOf(state: GameState, nationId: NationId): TradeAmounts {
  return { ...(state.market?.unsoldOffers?.[nationId] ?? {}) };
}

/** FR-541: the nation's public trade orders of the trade phase before the last one (`market.ordersTwoTurnsAgo`); empty as above. */
export function tradeOrdersTwoTurnsAgoOf(state: GameState, nationId: NationId): TradeOrders {
  const before = state.market?.ordersTwoTurnsAgo?.[nationId];
  return { sell: { ...(before?.sell ?? {}) }, buy: { ...(before?.buy ?? {}) } };
}

/** The minors that offer the commodity this turn (FR-183), in id order. */
export const sellersOf = (state: GameState, commodity: TradeCommodity): MinorNationId[] =>
  sortedMinorIds(state).filter((m) => (minorOffers(state, m)[commodity] ?? 0) > 0);

/**
 * Who could sell the nation one more unit of a bid this turn (FR-252, FR-492), in id order: the minors that offer the
 * commodity; where none does, the other Great Powers (card Q118 (a): a bid toward the rival is allowed, refunded if it
 * does not sell). The nation's own barriers are not applied.
 */
export function bidSellersOf(state: GameState, nationId: NationId, commodity: TradeCommodity): CountryId[] {
  const minors = sellersOf(state, commodity);
  return minors.length > 0 ? minors : otherPowersOf(state, nationId);
}

/**
 * Who could buy one more unit of the nation's offer this turn (FR-253, FR-492, FR-540), in id order: the minors that want
 * the commodity (FR-184), then the other Great Powers that bid for it last turn (`lastTradeOrdersOf`; card Q118 (a): an
 * offer toward the rival only after its bid). FR-540 (M13 review UTH-1, EFD-2) replaced FR-253's two other Great Power
 * buyers: one whose consulate let it buy the commodity from a minor (the Board invited offers that always came back
 * unsold, audit MKT-02), and one that bid for it this turn (another nation's order of this turn, FR-497). The nation's
 * own barriers are not applied.
 */
export function buyersOf(state: GameState, nationId: NationId, commodity: TradeCommodity): CountryId[] {
  const minors = sortedMinorIds(state).filter((m) => (minorDemand(state, m)[commodity] ?? 0) > 0);
  const powers = otherPowersOf(state, nationId).filter((id) => (lastTradeOrdersOf(state, id).buy[commodity] ?? 0) > 0);
  return [...minors, ...powers];
}

/**
 * Why the nation can find nobody to trade one more unit with on that side this turn (FR-252, FR-253). Since FR-1678 it
 * refuses no order: the Board says it, and the computer plans by it.
 */
export type PartnerRefusal = "no-seller" | "sellers-barred" | "no-buyer" | "buyers-barred";

/**
 * FR-252, FR-253, FR-492: in "partners", why one more unit of the nation's bid ("buy") or offer ("sell") of the
 * commodity would find no counterparty this turn, or undefined when one may trade it. A bid needs a seller of
 * `bidSellersOf` that the nation may trade with (FR-246's `tradeBarrier`): a minor that offers the commodity, or, where no
 * minor does, another Great Power (so "no-seller" only without one). An offer needs a buyer of `buyersOf` that the
 * nation may trade with. A counterparty that favours another Great Power still counts: the rival may be served first,
 * but the order stands. The settlement is unchanged (FR-186): an unfilled bid is refunded, an unsold offer comes back.
 * Always undefined in "world".
 */
export function partnerRefusal(state: GameState, nationId: NationId, side: "buy" | "sell", commodity: TradeCommodity): PartnerRefusal | undefined {
  if (marketModeOf(state) !== "partners") return undefined;
  const counterparties = side === "buy" ? bidSellersOf(state, nationId, commodity) : buyersOf(state, nationId, commodity);
  if (counterparties.length === 0) return side === "buy" ? "no-seller" : "no-buyer";
  if (counterparties.some((id) => tradeBarrier(state, nationId, id) === undefined)) return undefined;
  return side === "buy" ? "sellers-barred" : "buyers-barred";
}

export interface BoardSeller {
  minorId: MinorNationId;
  units: number;
  /** The Great Power the minor offers to first this turn (FR-187). */
  favouriteId?: NationId;
  /** Why the nation the board is for may not buy from it; absent when it may. */
  barrier?: TradeBarrier;
  /**
   * FR-394: the subsidy percent the nation sets toward the minor as the trade phase will find it (FR-162, FR-246); a
   * deal with it is at `dealPrice` (FR-189). Absent when none, and for a colony (its own price, FR-224).
   */
  subsidy?: number;
}

export interface BoardBuyer {
  minorId: MinorNationId;
  units: number;
  favouriteId?: NationId;
  barrier?: TradeBarrier;
  /** FR-394: as `BoardSeller.subsidy`. */
  subsidy?: number;
}

export interface BoardRow {
  commodity: TradeCommodity;
  /** The board price: last turn's world price, the base of every deal this turn (FR-189). */
  price: number;
  /**
   * What the nation may still offer (FR-1124, `sellableStock`): its warehouse now (offered units have already left it,
   * FR-061) less this turn's industry inputs on a province map (FR-1123).
   */
  available: number;
  /** The nation's bid and offer this turn, in units. */
  bid: number;
  offer: number;
  /** The minors that offer the commodity this turn, in id order (FR-183). */
  sellers: BoardSeller[];
  /** The minors that bid for it this turn, in id order (FR-184). */
  buyers: BoardBuyer[];
}

/**
 * The Board of Trade for one Great Power (FR-194): a row per tradeable commodity in BOARD_ORDER with the
 * board price, its stock, its bid and offer, and the minors that offer or want the commodity, each with
 * its favourite, our subsidy toward it (FR-394) and, when the nation may not trade with it, why; the barriers,
 * subsidies and favourites as the trade phase of this End Turn will find them (FR-246). Works in either mode; the
 * screen shows the minors' columns in "partners" only.
 */
export function boardOfTrade(state: GameState, nationId: NationId): BoardRow[] {
  const market = marketOf(state);
  const { sell, buy } = tradeOrdersOf(state, nationId);
  const nation = nationById(state, nationId);
  const after = diplomacyAfterThisTurn(state, nationId);
  const minors = [...state.minorNations].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).map((minor) => {
    const barrier = settledTradeBarrier(after, nationId, minor.id);
    const subsidy = minor.colonyOf === undefined ? (relationOf(after, nationId, minor.id)?.subsidies[nationId] ?? 0) : 0;
    return {
      minorId: minor.id,
      offers: minorOffers(state, minor.id),
      demand: minorDemand(state, minor.id),
      favouriteId: favouritePartner(after, minor.id),
      ...(barrier ? { barrier } : {}),
      ...(subsidy > 0 ? { subsidy } : {}),
    };
  });
  const entry = (m: (typeof minors)[number], units: number) => ({
    minorId: m.minorId,
    units,
    ...(m.favouriteId ? { favouriteId: m.favouriteId } : {}),
    ...(m.barrier ? { barrier: m.barrier } : {}),
    ...(m.subsidy ? { subsidy: m.subsidy } : {}),
  });
  return BOARD_ORDER.map((commodity): BoardRow => ({
    commodity,
    price: priceOf(market, commodity),
    available: nation ? sellableStock(state, nation, commodity) : 0,
    bid: buy[commodity] ?? 0,
    offer: sell[commodity] ?? 0,
    sellers: minors.filter((m) => (m.offers[commodity] ?? 0) > 0).map((m) => entry(m, m.offers[commodity]!)),
    buyers: minors.filter((m) => (m.demand[commodity] ?? 0) > 0).map((m) => entry(m, m.demand[commodity]!)),
  }));
}

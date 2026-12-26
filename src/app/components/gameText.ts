// Display text for engine data: worker jobs, refused orders and turn events (FR-024).
import {
  battleOutcome,
  provinceOf,
  RELATION_SWATCHES,
  seasonOf,
  type BattleOutcome,
  type BattleResolvedEvent,
  type CouncilMetEvent,
  type CouncilVote,
  type FoodForecast,
  type GameEvent,
  type GrantStopReason,
  type Order,
  type OfferMissedReason,
  type OrderKind,
  type RejectReason,
  type Season,
  type UpkeepForecast,
  type WithdrawableOverture,
} from "@/engine";
import type { GameState } from "@/types/GameState";
import { isWarship, SHIPS, WARSHIPS } from "@/definisions/ships";
import { technologyById } from "@/definisions/technologies";
import { TerrainType, type Tile } from "@/types/Tile";
import { REGIMENTS, regimentCountText, UPKEEP_PER_ARMS } from "@/definisions/regiments";
import type { BuildingType } from "@/types/Industry";
import { GoodsType, MaterialType, ResourceType, type WarehouseCommodities } from "@/types/Resource";
import { WorkerStatus, WorkerType, type Worker } from "@/types/Workers";

const ORDER_TEXT: Record<OrderKind, string> = {
  openCredit: "Open credit",
  chooseCapitalSite: "City site",
  moveWorker: "Move",
  moveAndBuildRail: "Build rail",
  startProspecting: "Prospect",
  startDevelopment: "Develop",
  startConstruction: "Build",
  moveAndStartProspecting: "Move and prospect",
  moveAndStartDevelopment: "Move and develop",
  moveAndStartConstruction: "Move and build",
  cancelWorkerAction: "Cancel",
  setTransportAllocations: "Transport plan",
  changeTransportCapacity: "Freight cars",
  setProduction: "Production",
  expandBuilding: "Expansion",
  trainWorkers: "Training",
  recruitWorkers: "Migration",
  sellCommodity: "Sale",
  buyCommodity: "Purchase",
  buyFrom: "Buy from",
  answerOffer: "Offer Sheet",
  proposeOverture: "Overture",
  giveGrant: "Grant",
  setTradePolicy: "Trade policy",
  withdrawOverture: "Withdrawal",
  answerProposal: "Answer",
  setRecruitment: "Recruiting",
  setUpgrade: "Upgrade",
  moveGeneral: "Move General",
  setStance: "Defend or activate",
  moveArmy: "March",
  cancelArmyMove: "Cancel march",
  disbandRegiments: "Disband",
  cancelDisband: "Cancel disband",
  setUniversity: "University",
  disbandCivilian: "Disband civilian",
  cancelDisbandCivilian: "Cancel civilian disband",
  setShipyard: "Shipyard",
  setFleetMission: "Fleet order",
  setFleetAggression: "Fleet aggression",
  buyTechnology: "Buy technology",
  withdrawTechnology: "Cancel technology purchase",
  buyLand: "Buy land",
  setDebugOption: "Set a Demo testing switch",
  expandPowerPlant: "Power Plant",
  setPowerPlant: "Power Plant fuel",
  declineCouncil: "Decline the Council's election",
};

export const REFUSAL_TEXT: Record<RejectReason, string> = {
  "unknown-nation": "unknown nation",
  "unknown-worker": "that worker no longer exists",
  "not-owner": "that is not yours",
  "wrong-worker-type": "this worker cannot do that job",
  "worker-busy": "the worker is busy with a job",
  "worker-moved": "the worker already moved this turn",
  "invalid-target": "not possible on that tile",
  "tile-has-job": "another civilian is already working that tile",
  "invalid-site": "that tile is not a valid site",
  "insufficient-funds": "not enough money",
  "not-available": "that technology is unavailable for this order",
  "missing-prerequisite": "a prerequisite technology is missing",
  "already-owned": "that technology is already owned or ordered",
  "missing-technology": "the required technology is missing",
  "insufficient-resources": "not enough goods in the warehouse",
  "insufficient-labour": "not enough free labour",
  "no-expert": "No expert worker free",
  "limit-reached": "over the limit",
  "invalid-amount": "invalid amount",
  "game-over": "the game is over",
  "capital-first": "choose the site of our capital first",
  "capital-chosen": "our capital already has its site",
  "site-not-flat": "a capital needs flat land, not hills, mountains, forest or swamp",
  "site-no-water": "a capital needs the coast or a river",
  "site-no-coast": "that province has no coast for our ships",
  "needs-consulate": "we need a consulate there first",
  "needs-embassy": "we need an embassy there first",
  "already-in-place": "that is already in place",
  "at-war": "we are at war with them",
  boycott: "one of us boycotts the other",
  "not-at-war": "we are not at war with them",
  "relations-too-low": "relations must be dark green (level 9 of 9)",
  colony: "it is a colony, ruled by its owner",
  "no-seller": "no minor nation sells this",
  "sellers-barred": "we may not trade with any seller",
  "no-buyer": "no one buys this",
  "buyers-barred": "we may not trade with any buyer",
  "not-adjacent": "that province does not border the army's province",
  "no-land-route": "no reachable land or sea route",
  "no-landing-site": "there is no usable landing site at that coast",
  "no-port-route": "an open port on the destination's sea is required",
  "port-closed": "the port is blockaded",
  "insufficient-naval-support": "the selected troops exceed the remaining naval ARMS allowance",
};

/** FR-633: why a Minor Nation did not sell a tile its Developer bought, in the buyer's news. */
const LAND_REFUSAL_TEXT: Record<Extract<GameEvent, { type: "land-purchase-refused" }>["reason"], string> = {
  "not-owner": "the tile is no longer theirs",
  "already-owned": "another nation already holds it",
  "needs-embassy": "we no longer hold an embassy there",
  "at-war": "we are at war with them",
  boycott: "one of us boycotts the other",
  colony: "it is now another power's colony",
  outbid: "it sold to a partner it favours more",
};

/** FR-637, FR-639: why a holding ended, in the holder's news. */
const HOLDING_LOSS_TEXT: Record<Extract<GameEvent, { type: "overseas-land-lost" }>["cause"], string> = {
  conquest: "its province was conquered",
  colonisation: "the Minor Nation was colonised",
  fall: "we have fallen",
  "colony-boycott": "the colony's owner boycotts us",
};

/** Why an offer passed the nation by, in the news and the Deal Book (FR-244). */
export const MISSED_TEXT: Record<OfferMissedReason, string> = {
  "no-hold": "no free hold",
  "no-cash": "not enough money",
  declined: "we declined",
};

export function fundsNeededText(cost: number, available: number, cashOnly = false): string {
  return `Needs ${money(cost)}, ${money(available)} ${cashOnly ? "cash available" : "buying power available"}`;
}

export function refusalText({ order, reason, cost, buyingPower }: { order: Order; reason: RejectReason; cost?: number; buyingPower?: number }): string {
  const action = order.kind === "moveArmy" && order.via ? (order.via === "rail" ? "Rail deployment" : "Sea deployment") : ORDER_TEXT[order.kind];
  if (reason === "insufficient-funds" && cost !== undefined && buyingPower !== undefined) {
    return `${action} refused. ${fundsNeededText(cost, buyingPower, order.kind === "proposeOverture" && order.overture === "embassy")}.`;
  }
  // FR-634: "already-owned" is worded for technology; for land it means the tile is held
  if (order.kind === "buyLand" && reason === "already-owned") return `${action} refused: that tile is already held.`;
  return `${action} refused: ${REFUSAL_TEXT[reason]}.`;
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/**
 * Dollars with thousands separators and a loss's minus sign in front: "$1,800", "-$1,369". The one money format of the
 * HUD, the market dialogs, the Deal Book, Diplomacy and the capital (FR-258).
 */
export const money = (n: number) => `${n < 0 ? "-" : ""}$${groupedNumber(Math.abs(n))}`;

export const groupedNumber = (n: number): string => n.toLocaleString("en-US");

export const BUILDING_TEXT: Record<BuildingType, string> = {
  textileMill: "Textile mill",
  clothingFactory: "Clothing factory",
  lumberMill: "Lumber mill",
  furnitureFactory: "Furniture factory",
  steelMill: "Steel mill",
  metalWorks: "Metal works",
  refinery: "Refinery",
  foodProcessing: "Food processing",
};

/** Display names of the warehouse commodities (FR-050). */
export const COMMODITY_TEXT: Record<WarehouseCommodities, string> = {
  [ResourceType.Grain]: "Grain",
  [ResourceType.Livestock]: "Livestock",
  [ResourceType.Fruit]: "Fruit",
  [ResourceType.Fish]: "Fish",
  [ResourceType.Cotton]: "Cotton",
  [ResourceType.Wool]: "Wool",
  [ResourceType.Horses]: "Horses",
  [ResourceType.Timber]: "Timber",
  [ResourceType.Coal]: "Coal",
  [ResourceType.IronOre]: "Iron Ore",
  [ResourceType.Oil]: "Oil",
  [ResourceType.Gold]: "Gold",
  [ResourceType.Gems]: "Gems",
  [MaterialType.CannedFood]: "Canned Food",
  [MaterialType.Fabric]: "Fabric",
  [MaterialType.Paper]: "Paper",
  [MaterialType.Lumber]: "Lumber",
  [MaterialType.Steel]: "Steel",
  [MaterialType.Fuel]: "Fuel",
  [GoodsType.Clothing]: "Clothing",
  [GoodsType.Furniture]: "Furniture",
  [GoodsType.Hardware]: "Hardware",
  [GoodsType.Armaments]: "Armaments",
};

/** Display names of the terrain types (FR-095). */
export const TERRAIN_TEXT: Record<TerrainType, string> = {
  [TerrainType.DryPlains]: "Dry plains",
  [TerrainType.OpenRange]: "Open range",
  [TerrainType.HorseRanch]: "Horse Ranch",
  [TerrainType.Plantation]: "Plantation",
  [TerrainType.Farm]: "Farm",
  [TerrainType.Orchard]: "Orchard",
  [TerrainType.FertileHills]: "Fertile hills",
  [TerrainType.BarrenHills]: "Barren hills",
  [TerrainType.Mountains]: "Mountains",
  [TerrainType.HardwoodForest]: "Hardwood forest",
  [TerrainType.ScrubForest]: "Scrub forest",
  [TerrainType.Swamp]: "Swamp",
  [TerrainType.Desert]: "Desert",
  [TerrainType.Tundra]: "Tundra",
  [TerrainType.Water]: "Sea",
  [TerrainType.River]: "River",
  [TerrainType.Town]: "Town",
  [TerrainType.Capital]: "Capital",
  [TerrainType.Coast]: "Coast",
};

/**
 * A tile's accessible name (FR-095): terrain, then the resource and its level when known, then the
 * owner. "Farm, grain, level 1, owned by Testland"; a hidden resource is left out; the sea is "Sea".
 * The owner is the country the tile belongs to, a Great Power or a minor nation ("owned by Arvelia",
 * FR-155), named by the caller; a tile of nobody is "not owned".
 */
/** FR-639: a held Minor Nation tile adds its holder after its owner ("..., owned by Arvelia, held by Valdoria"). */
export function tileLabel(tile: Pick<Tile, "terrain" | "resource" | "ownerNationId">, ownerName: string | undefined, holderName?: string): string {
  if (tile.terrain === TerrainType.Water) return TERRAIN_TEXT[TerrainType.Water];
  const parts = [TERRAIN_TEXT[tile.terrain]];
  const { resource } = tile;
  if (resource && resource.discovered !== false) {
    parts.push(commodityName(resource.type).toLowerCase());
    if (tile.terrain !== TerrainType.HorseRanch) parts.push(`level ${resource.level}`);
  }
  const owner = ownerName ?? tile.ownerNationId;
  parts.push(owner ? `owned by ${owner}` : "not owned");
  if (holderName) parts.push(`held by ${holderName}`);
  return parts.join(", ");
}

/** The display name of a commodity; an unknown key is shown as it is. */
export const commodityName = (key: string): string =>
  Object.hasOwn(COMMODITY_TEXT, key) ? COMMODITY_TEXT[key as WarehouseCommodities] : key;

const SEASON_TEXT: Record<Season, string> = { spring: "Spring", summer: "Summer", fall: "Fall", winter: "Winter" };

/** The date of a turn: "Spring 1815" (FR-048). */
export const dateText = (turn: number, year: number): string => `${SEASON_TEXT[seasonOf(turn)]} ${year}`;

const workers = (n: number) => `${n} worker${n === 1 ? "" : "s"}`;

/** The HUD's warning for a short meal, or null when everyone would eat well (FR-049). */
export function foodWarningText(forecast: FoodForecast): string | null {
  if (!forecast.short) return null;
  const parts: string[] = [];
  if (forecast.sick > 0) parts.push(`${workers(forecast.sick)} will eat the wrong food and fall sick`);
  if (forecast.starved > 0) parts.push(`${workers(forecast.starved)} will starve`);
  return `Food is short: at the end of this turn ${parts.join("; ")}.`;
}

/** "Army upkeep at End Turn: $100" (FR-261): what the upkeep step will charge (FR-202). */
export const upkeepDueText = (forecast: Pick<UpkeepForecast, "due">): string => `Army upkeep at End Turn: ${money(forecast.due)}`;

export function creditUpkeepText(forecast: Pick<UpkeepForecast, "due" | "projectedDebt" | "overLimitBy" | "forcedSaleRisk" | "bank">): string | null {
  if (!forecast.projectedDebt) return null;
  const debt = `Projected debt after ${money(forecast.due)} upkeep: ${money(forecast.projectedDebt)} before interest and sale receipts.`;
  if (forecast.bank?.action) {
    return `${debt} This is ${money(forecast.overLimitBy ?? 0)} over the limit. Unless sales cover that, the bank will ${{
      "first-warning": "send its first warning.",
      "last-warning": "send its last warning, and sell our goods the turn after.",
      auction: "sell our goods.",
    }[forecast.bank.action]}`;
  }
  const before = forecast.overLimitBy ? `${debt} This is ${money(forecast.overLimitBy)} over the current limit.` : debt;
  const risk = forecast.forcedSaleRisk;
  if (!risk) return before;
  return `${before} At the posted limit, ${money(risk.interest)} interest would bring debt to ${money(risk.debt)}, ${money(risk.excess)} over. A forced sale may follow.`;
}

export function spendingWarningText(forecast: UpkeepForecast, cashAfterOrder: number): string | undefined {
  const warning = upkeepWarningText(forecast);
  if (forecast.projectedDebt !== undefined && cashAfterOrder < 0) {
    return `Debt after this order: ${money(-cashAfterOrder)}. ${warning ?? ""}`.trim();
  }
  return warning ?? undefined;
}

/**
 * FR-261, worded by FR-393 (M12): shown while the cash End Turn's upkeep step will find is below the upkeep: "Army upkeep
 * of $50 is due at End Turn and the treasury will hold $16: $34 short. Unless this turn's sales bring in $34, 1 regiment
 * is disbanded (2nd Hussars)."; when the lost regiments' upkeep is the whole of it, "... all 3 regiments are disbanded."
 */
export function upkeepWarningText(forecast: UpkeepForecast): string | null {
  if (forecast.projectedDebt !== undefined) return creditUpkeepText(forecast);
  if (!forecast.short) return null;
  const lost = forecast.regimentsLost;
  const lostUpkeep = lost.reduce((sum, r) => sum + UPKEEP_PER_ARMS * REGIMENTS[r.type].stats.armamentsCost, 0);
  const who =
    lost.length > 1 && lostUpkeep >= forecast.due
      ? `all ${lost.length} regiments are disbanded`
      : `${regiments(lost.length)} ${lost.length === 1 ? "is" : "are"} disbanded (${lost.map((r) => r.name).join(", ")})`;
  const gap = money(forecast.shortBy);
  return `Army upkeep of ${money(forecast.due)} is due at End Turn and the treasury will hold ${money(Math.max(0, forecast.cash))}: ${gap} short. Unless this turn's sales bring in ${gap}, ${who}.`;
}

/** News of a meal: only bad news is news. */
function foodNews(sick: number, starved: number): string | null {
  const parts: string[] = [];
  if (sick > 0) parts.push(`${sick} worker${sick === 1 ? "" : "s"} ate the wrong food and fell sick`);
  if (starved > 0) parts.push(`${starved} worker${starved === 1 ? "" : "s"} starved`);
  return parts.length > 0 ? `${capitalize(parts.join("; "))}.` : null;
}

/** How an overture that failed is named in the news (FR-176): "Embassy in Arvelia failed: ...". */
const FAILED_OVERTURE: Record<WithdrawableOverture, (name: string) => string> = {
  consulate: (name) => `Consulate in ${name}`,
  embassy: (name) => `Embassy in ${name}`,
  pact: (name) => `Pact with ${name}`,
  alliance: (name) => `Alliance with ${name}`,
  war: (name) => `War on ${name}`,
  peace: (name) => `Peace with ${name}`,
  empire: (name) => `${name} joining the Empire`,
  grant: (name) => `Grant to ${name}`,
  "trade-policy": (name) => `Trade policy for ${name}`,
};

const GRANT_STOP_TEXT: Record<GrantStopReason, string> = {
  "insufficient-funds": "not enough money",
  withdrawn: "we withdrew it",
  war: "we are at war with them",
  colony: "it is now another power's colony",
};

/** FR-166, FR-742, FR-743: a proposal's line, seen by the nation ("us", "our") or by another ("it", "their"). */
function proposalNews(event: Extract<GameEvent, { type: "proposal-received" }>, name: (id: string) => string, us: string, our: string): string {
  const from = name(event.fromId);
  const aggressor = event.aggressorId ? name(event.aggressorId) : "a Great Power";
  switch (event.kind) {
    case "alliance":
      return `${from} offers ${us} an alliance.`;
    case "peace":
      return us === "us" ? `${from} asks for an end to our war.` : `${from} asks it for an end to their war.`;
    case "defence":
      return `${aggressor} declared war on ${our} ally ${from}, which calls on ${us} to defend it.`;
    case "intervention":
      return `${aggressor} invaded ${from}, which asks for ${our} protection.`;
  }
}

/** FR-743: an alliance that ended, seen by the nation ("us", "we") or by another ("it", "it"). */
function allianceBrokenNews(event: Extract<GameEvent, { type: "alliance-broken" }>, name: (id: string) => string, us: string, we: string): string {
  const ally = name(event.allyId);
  const byUs = event.refuserId === event.nationId;
  if (event.reason === "refused-defence") {
    return byUs ? `Alliance with ${ally} ended: ${we} did not defend ${ally}.` : `Alliance with ${ally} ended: ${ally} did not defend ${us}.`;
  }
  return byUs ? `Alliance with ${ally} ended: ${we} made a separate peace.` : `Alliance with ${ally} ended: ${ally} made a separate peace.`;
}

/** A diplomacy event's line (FR-176); `name` names a country by id. */
function diplomacyText(event: GameEvent, name: (countryId: string) => string): string | null {
  switch (event.type) {
    case "overture-done":
      switch (event.overture) {
        case "consulate":
          return `Consulate opened in ${name(event.targetId)}.`;
        case "embassy":
          return `Embassy opened in ${name(event.targetId)}.`;
        case "pact":
          return `Pact signed with ${name(event.targetId)}.`;
        case "alliance":
          return `Alliance signed with ${name(event.targetId)}.`;
        case "peace":
          return `Peace made with ${name(event.targetId)}.`;
        case "empire":
          return `${name(event.targetId)} joined our Empire.`;
      }
      return null;
    case "overture-refused":
      return `${name(event.targetId)} refused our ${event.overture === "alliance" ? "alliance" : "peace offer"}.`;
    case "overture-failed":
      // FR-1164 (OC-45): the minor refused the invitation, as the original's newspaper puts it
      if (event.overture === "empire" && event.reason === "relations-too-low") return `${name(event.targetId)} remains independent: our relations are not yet dark green.`;
      return `${FAILED_OVERTURE[event.overture](name(event.targetId))} failed: ${REFUSAL_TEXT[event.reason]}.`;
    case "war-declared":
      return `War declared on ${name(event.targetId)}! The war starts next turn.`;
    case "attacks-cancelled":
      return `Attacks on ${name(event.targetId)} called off: peace was made.`;
    case "relation-changed": {
      const change = `Relations with ${name(event.otherId)}: ${RELATION_SWATCHES[event.from]} to ${RELATION_SWATCHES[event.to]}`;
      // FR-239: the wars that moved it, seen from this nation ("our war on Lorran", "Valdoria's war on us")
      const war = ({ aggressorId, targetId }: { aggressorId: string; targetId: string }) =>
        `${aggressorId === event.nationId ? "our" : `${name(aggressorId)}'s`} war on ${targetId === event.nationId ? "us" : name(targetId)}`;
      return event.wars && event.wars.length > 0 ? `${change} (${event.wars.map(war).join(" and ")}).` : `${change}.`;
    }
    case "grant-paid":
      return `Grant of ${money(event.amount)} paid to ${name(event.targetId)}.`;
    case "grant-stopped":
      return `Grant to ${name(event.targetId)} stopped: ${GRANT_STOP_TEXT[event.reason]}.`;
    case "proposal-received":
      return proposalNews(event, name, "us", "our");
    case "alliance-broken":
      return allianceBrokenNews(event, name, "us", "we");
    default:
      return null;
  }
}

/** The name of a tile's place for the news (FR-375): its province's name, or undefined (two-islands has no provinces). */
export type PlaceOf = (tileId: string) => string | undefined;

/** "3-9 in Testland North-West", as the news names a tile (FR-375); the bare id where there is no province. */
export function placeText(game: GameState, tileId: string): string {
  const province = provinceOf(game, tileId);
  return province ? `${tileId} in ${province.name}` : tileId;
}

/**
 * FR-375: the place lookup for `eventText` and `newsItems`: a tile's province by `nameOf` ("Testland North-West"; a
 * minor's one province bears its name, "Lorran").
 */
export function tilePlaces(game: Pick<GameState, "map">, nameOf: (id: string) => string): PlaceOf {
  const provinceOf = new Map(game.map.tiles.flat().map((t) => [t.id, t.provinceId] as const));
  return (tileId) => {
    const provinceId = provinceOf.get(tileId);
    return provinceId ? nameOf(provinceId) : undefined;
  };
}

/** Events about one tile (FR-375): their lines name the place and their news items carry the tile. */
function tileOf(event: GameEvent): string | undefined {
  switch (event.type) {
    case "town-receipt":
      return event.seatTileId;
    case "resource-discovered":
    case "development-completed":
    case "construction-completed":
    case "developer-arrived":
    case "land-purchased":
    case "land-purchase-refused":
    case "overseas-land-lost":
      return event.tileId;
    default:
      return undefined;
  }
}

export function townReceiptText(event: Extract<GameEvent, { type: "town-receipt" }>, provinceName: string): string {
  const deliveries = event.lines.map(line => `${line.delivered} of ${line.offered} ${commodityName(line.commodity)}`).join(", ");
  const short = event.lines.some(line => line.delivered < line.offered);
  return `${provinceName} delivered ${deliveries}.${short ? " Some town freight went unshipped." : ""}`;
}

function waitingTroopText(event: Extract<GameEvent, { type: "attack-cancelled" | "sea-deployment-failed" }>, from: string): string {
  const troops = event.troops;
  const landing = event.type === "sea-deployment-failed";
  // Old news records predate final troop counts. The landing line already names its origin.
  if (!troops) return landing ? "" : ` The attack was ordered from ${from}.`;
  if (!troops.lost && !troops.relocated) return landing ? " Troops stayed at their origin." : ` Troops stayed in ${from}.`;
  const outcomes = [];
  if (troops.stayed) outcomes.push(`${regiments(troops.stayed)} stayed`);
  if (troops.relocated) outcomes.push(`${regiments(troops.relocated)} retreated`);
  if (troops.lost) outcomes.push(`${regiments(troops.lost)} lost`);
  return ` Waiting troops in ${from}: ${outcomes.join(", ")}.`;
}

export type NavalEngagementEvent = Extract<GameEvent, { type: "naval-engagement" }>;

/**
 * Who holds the approach after a sea battle, the loser's survivors and the landing (FR-552, FR-556), from a report that
 * names its rounds; shared by the News line and the Sea Battle report (FR-736).
 */
export function navalOutcomeText(event: NavalEngagementEvent, nameOf: (id: string) => string): string {
  const loser = event.winnerId ? event.sides.find(side => side.nationId !== event.winnerId) : undefined;
  const landing = event.landing === "blocked" ? " Landing blocked." : event.landing === "held" ? " Landing site held." : "";
  let holder = event.laterHolderId
    ? `The battle was drawn. ${nameOf(event.laterHolderId)} holds the approach after a later engagement.`
    : "The approach is contested.";
  if (event.winnerId) {
    const victor = nameOf(event.winnerId);
    if (event.winnerDisplaced) holder = `${victor} won this battle but later lost the approach.`;
    else if (event.winnerContested) holder = `${victor} won this battle. The approach remains contested.`;
    else holder = `${victor} holds the approach.`;
  }
  const retreat = loser?.ships?.some(ship => ship.hullAfter > 0) ? ` ${nameOf(loser.nationId)}'s survivors returned to berth.` : "";
  return `${holder}${retreat}${landing}`;
}

/**
 * One line of news for the event, or null when it is not news (the end of the turn). `nameOf` names the
 * countries a diplomacy line mentions (FR-176) and the provinces of a march (FR-209); without it their ids
 * stand in. `placeOf` (FR-375) adds a tile's province after its id ("coal at 5-2 in Testland North-West").
 */
export function eventText(event: GameEvent, nameOf: (countryId: string) => string = (id) => id, placeOf?: PlaceOf): string | null {
  if (event.type === "new-invention") return `New Invention: ${technologyById(event.techId)?.name ?? event.techId}`;
  const at = (tileId: string) => {
    const place = placeOf?.(tileId);
    return place ? `${tileId} in ${place}` : tileId;
  };
  switch (event.type) {
    case "order-rejected":
      return refusalText(event);
    case "resource-discovered":
      return `Prospectors found ${event.resource ? commodityName(event.resource).toLowerCase() : "nothing"} at ${at(event.tileId)}.`;
    case "development-completed":
      return `Tile ${at(event.tileId)} developed to level ${event.level}.`;
    case "construction-completed":
      return `${capitalize(event.structure)} finished at ${at(event.tileId)}.`;
    case "goods-produced":
      return `Produced ${event.amount} ${commodityName(event.output)}.`;
    case "town-receipt":
      return townReceiptText(event, placeOf?.(event.seatTileId) ?? event.provinceId);
    case "freight-cars-built":
      return `${event.count} freight car${event.count === 1 ? "" : "s"} built.`;
    case "building-expanded":
      return `${BUILDING_TEXT[event.building]} expanded to ${event.capacity}.`;
    case "power-generated":
      return `Power Plant burned ${event.fuel} Fuel for ${event.labour} labour.`;
    case "power-plant-expanded":
      return `Power Plant expanded to ${event.capacity}.`;
    case "workers-trained":
      return `${event.count} worker${event.count === 1 ? "" : "s"} trained to ${event.to}.`;
    case "workers-fed":
      return foodNews(event.sick, event.starved);
    case "workers-recruited":
      return `${event.count} migrant${event.count === 1 ? "" : "s"} joined the workforce.`;
    // FR-244: in "partners" a deal names its counterparty; a bid nobody filled and an offer nobody bought say so
    case "goods-sold":
      return `Sold ${event.amount} ${commodityName(event.commodity)}${event.counterpartyId ? ` to ${nameOf(event.counterpartyId)}` : ""} for ${money(event.income)}.`;
    case "goods-bought":
      return `Bought ${event.amount} ${commodityName(event.commodity)}${event.counterpartyId ? ` from ${nameOf(event.counterpartyId)}` : ""} for ${money(event.cost)}.`;
    case "offer-missed":
      return `${nameOf(event.counterpartyId)} wanted to sell us ${event.amount} ${commodityName(event.commodity)}: ${MISSED_TEXT[event.reason]}.`;
    case "offer-unsold":
      // FR-1229: a sale the holds stopped says so (rules "j4": an offer may be larger than the holds the deals leave it)
      return `${event.amount} ${commodityName(event.commodity)} not sold${event.cause?.kind === "no-hold" ? `: ${MISSED_TEXT["no-hold"]}` : ""}; back in the warehouse.`;
    case "bid-unfilled":
      return `Nobody sold us ${event.amount} ${commodityName(event.commodity)}; the money is back.`;
    case "pick-short":
      return `${pickShortText(event, nameOf)}; ${event.amount} sought from the other sellers.`;
    case "merchants-intercepted":
      return `Our merchants were intercepted off ${nameOf(event.provinceId)}: ${interceptedDealText(event, nameOf)}.`;
    case "turn-ended":
    // FR-1181: the round is the Market book's (FR-1183), not a news line
    case "trade-round":
      return null;
    case "game-over":
      return `Game over at the end of ${dateText(event.turn, event.year)}.`;
    case "overture-done":
    case "overture-refused":
    case "overture-failed":
    case "war-declared":
    case "attacks-cancelled":
    case "relation-changed":
    case "grant-paid":
    case "grant-stopped":
    case "proposal-received":
    case "alliance-broken":
      return diplomacyText(event, nameOf);
    // FR-209: `nameOf` names the provinces of a march as well
    case "regiments-recruited":
      return `${regimentCountText(event.regiment, event.count)} recruited.`;
    case "recruits-refunded":
      return `${regimentCountText(event.regiment, event.count)} not raised: our capital province is lost. Their cost is refunded.`;
    case "regiments-upgraded":
      return `${regimentCountText(event.from, event.count)} upgraded to ${REGIMENTS[event.to].name}.`;
    case "general-awarded":
      return `The growth of our army has earned us a General. The ${event.name} waits in ${nameOf(event.provinceId)}.`;
    // FR-1191: private to the owner (newsItems drops another country's)
    // FR-1566
    case "transport-accident":
      return `A transport accident lost 1 unit each of ${event.lost.map((type) => commodityName(type).toLowerCase()).join(", ")}.`;
    case "peasants-joined":
      return `${event.count} peasants have joined our workforce for free.`;
    case "militia-regrown":
      return `Militia regrew in ${event.provinceIds.map(nameOf).join(", ")}: ${regiments(event.count)}.`;
    // FR-1194, FR-721: the reward card says more
    case "admiral-awarded":
      return `Five Ships-of-the-Line have earned us an Admiral. The ${event.name} takes command of our home squadron with a new flagship.`;
    // FR-1196
    case "naval-battle-avoided": {
      const [a, b] = event.nationIds;
      if (!event.withdrawnId) return `The squadrons of ${nameOf(a)} and ${nameOf(b)} met off ${nameOf(event.provinceId)} and did not engage.`;
      const other = event.withdrawnId === a ? b : a;
      return `${nameOf(event.withdrawnId)}'s squadron refused battle with ${nameOf(other)}'s off ${nameOf(event.provinceId)} and returned to its berth.`;
    }
    case "general-withdrawn":
      return event.provinceId ? `The ${event.name} withdrew to ${nameOf(event.provinceId)}.` : `The ${event.name} was lost with our last province.`;
    case "upgrade-refunded":
      return `An upgrade to ${REGIMENTS[event.regiment].name} was lost with its regiment. Its cost is refunded.`;
    case "army-upkeep":
      return `Army upkeep: ${money(event.amount)}.`;
    case "credit-interest":
      return `Interest charged: ${money(event.amount)}.`;
    case "bank-warning":
      return event.last ? `The bank's last warning: we owe ${money(event.debt)}, over our limit of ${money(event.limit)}. If it still is next turn, the bank sells our goods.`
        : `The bank warns us: we owe ${money(event.debt)}, over our limit of ${money(event.limit)}.`;
    case "bank-auction":
      return event.sold.length > 0 ? `The bank sold our goods for ${money(event.proceeds)}.` : "The bank came to sell our goods and found none.";
    case "forced-sale":
      return `Forced sale of ${event.amount} ${commodityName(event.commodity)}: ${money(event.proceeds)}.`;
    case "credit-settled":
      return null;
    case "army-moved": {
      const action = event.via === "rail" ? "deployed by rail" : event.via === "sea" ? "sailed as reinforcements" : "marched";
      return `${regiments(event.count)} ${action} from ${nameOf(event.fromProvinceId)} to ${nameOf(event.toProvinceId)}.`;
    }
    case "attack-cancelled": {
      const reason = `Attack on ${nameOf(event.provinceId)} cancelled. ${nameOf(event.capturedById)} captured it first.`;
      return reason + waitingTroopText(event, nameOf(event.fromProvinceId));
    }
    case "sea-deployment-failed": {
      const from = nameOf(event.fromProvinceId);
      return `Landing from ${from} to ${nameOf(event.toProvinceId)} stopped: ${REFUSAL_TEXT[event.reason]}.` + waitingTroopText(event, from);
    }
    case "naval-engagement": {
      const forces = event.sides.map(side => `${nameOf(side.nationId)} ${side.firepower}`).join(" against ");
      const loser = event.winnerId ? event.sides.find(side => side.nationId !== event.winnerId) : undefined;
      const landing = event.landing === "blocked" ? " Landing blocked." : event.landing === "held" ? " Landing site held." : "";
      // Older saved news records carry only the strengths and the outcome.
      if (event.rounds === undefined) {
        const result = !loser || !event.winnerId ? "Both squadrons remain and the approach is contested." :
          event.winnerContested ? `${nameOf(event.winnerId)} drove ${nameOf(loser.nationId)} back to berth intact. The approach remains contested.` :
          `${nameOf(event.winnerId)} holds the approach. ${nameOf(loser.nationId)} returned to berth intact.`;
        return `Naval engagement off ${nameOf(event.provinceId)} (${forces} firepower). ${result}${landing}`;
      }
      const damage = event.sides.map(side => {
        const ships = (side.ships ?? []).map(ship => {
          const name = isWarship(ship.type) ? WARSHIPS[ship.type].name : ship.type;
          const loss = ship.hullBefore - ship.hullAfter;
          return `${name} ${ship.id} (${loss} damage, ${ship.hullAfter ? ship.hullAfter + " hull left" : "sunk"})`;
        });
        return `${nameOf(side.nationId)}: ${ships.join(", ")}.`;
      });
      return `Naval engagement off ${nameOf(event.provinceId)} after ${event.rounds} round${event.rounds === 1 ? "" : "s"} (${forces} firepower afloat). ${navalOutcomeText(event, nameOf)} ${damage.join(" ")}`;
    }
    case "regiments-disbanded":
      return event.reason === "no-pay" ? `${regiments(event.count)} disbanded: no money for their upkeep.` : `${regiments(event.count)} disbanded.`;
    // FR-232 (M9): the war news; `nationId` is the attacking or conquering Great Power
    case "battle-resolved":
      return `Battle at ${nameOf(event.provinceId)}: ${event.provinceTaken ? "Province Taken!" : "Attack Failed!"}`;
    case "province-taken": {
      // A minor's one province bears its name: "Arvelia taken.", not "Arvelia taken from Arvelia."
      const [province, from] = [nameOf(event.provinceId), nameOf(event.fromId)];
      return province === from ? `${province} taken.` : `${province} taken from ${from}.`;
    }
    case "nation-fallen":
      return `${nameOf(event.fallenId)} has fallen.`;
    case "minor-colonised":
      if (event.how === "joined") return `${nameOf(event.minorId)} is now our colony, keeping its land.`;
      if (event.how === "intervention") return `${nameOf(event.minorId)} is under our protection: it is now our colony.`;
      return `${nameOf(event.minorId)} is now our colony.`;
    case "developer-arrived":
      return `A Developer arrived at ${at(event.tileId)}: our relations with ${nameOf(event.minorId)} earned it.`;
    case "land-purchased":
      // A Minor Nation is one province named after it, so its name is the tile's place
      return `Our Developer bought ${event.tileId} in ${nameOf(event.minorId)} for ${money(event.cost)}.`;
    case "land-purchase-refused":
      return `${nameOf(event.minorId)} did not sell ${event.tileId}: ${LAND_REFUSAL_TEXT[event.reason]}. ${money(event.cost)} refunded.`;
    // FR-636, FR-639: the holder reads its overseas profit in the Deal Book, not in the news
    case "overseas-profit":
      return null;
    case "overseas-land-lost":
      return `Our holding at ${event.tileId} in ${nameOf(event.minorId)} ended: ${HOLDING_LOSS_TEXT[event.cause]}${event.byId && event.cause === "conquest" ? ` by ${nameOf(event.byId)}` : ""}.`;
    // FR-297 (M10): a line of no nation; `newsItems` puts it first (FR-306). FR-414: the nominees by votes, most first,
    // ties in standing order (the event keeps the standing order for the Council screen, FR-313)
    case "council-met": {
      const winner = event.nominees.find((n) => n.nationId === event.winnerId);
      const byVotes = [...event.nominees].sort((a, b) => b.total - a.total);
      return winner
        ? `Council of Governors: ${nameOf(winner.nationId)} wins with ${winner.total} of ${event.totalVotes} votes.`
        : `Council of Governors: ${councilCountText({ ...event, nominees: byVotes }, nameOf)}; no winner (${event.needed} needed).`;
    }
  }
}

/**
 * The nominees' totals in the order given, of all the votes: "Testland 5, Valdoria 4 of 12 votes" (FR-297's news line,
 * which passes them by votes, FR-414).
 */
export const councilCountText = (vote: { nominees: readonly CouncilVote["nominees"][number][]; totalVotes: number }, nameOf: (countryId: string) => string): string =>
  `${vote.nominees.map((n) => `${nameOf(n.nationId)} ${n.total}`).join(", ")} of ${vote.totalVotes} votes`;

/** FR-506: the threshold and last scheduled meeting for this world. */
export function councilEndRule(needed: number, votes: number, last: number, meeting?: string): string {
  const schedule = meeting ? ` · ${meeting}. This threshold applies` : "";
  return `${needed} of ${votes} votes wins${schedule} at any meeting. At the last meeting (turn ${last}) a free minor votes unless it is at war with both nominees, and the nominee with more votes wins (equal votes: higher standing).`;
}

/** FR-313: the two nominees with the player's nation first when it is one of them, else in standing order. */
export const playerFirst = <T extends { nationId: string }>(nominees: readonly [T, T], playerId: string): [T, T] =>
  nominees[1].nationId === playerId ? [nominees[1], nominees[0]] : [nominees[0], nominees[1]];

/**
 * FR-314 (FR-313: the player's nation first): the HUD's projection, the vote the Council would give now, shown under its
 * "Next Council" line: "If it met now: Testland 4, Valdoria 4, abstain 4 of 12; 7 needed".
 */
export function councilProjectionText(vote: CouncilVote, playerId: string, nameOf: (countryId: string) => string): string {
  const abstain = vote.totalVotes - vote.nominees[0].total - vote.nominees[1].total;
  const counts = playerFirst(vote.nominees, playerId).map((n) => `${nameOf(n.nationId)} ${n.total}`);
  let outcome = `${vote.needed} needed`;
  if (vote.winnerId !== undefined) {
    const winner = nameOf(vote.winnerId);
    switch (vote.decidedBy) {
      case "threshold":
        outcome = `${winner} reaches the ${vote.needed}-vote threshold`;
        break;
      case "more-votes":
        outcome = `${winner} wins on votes`;
        break;
      case "standing":
        outcome = vote.nominees[0].standing === vote.nominees[1].standing
          ? `${winner} wins by turn order`
          : `${winner} wins on standing`;
        break;
    }
  }
  return `If it met now: ${counts.join(", ")}, abstain ${abstain} of ${vote.totalVotes}; ${outcome}`;
}

const regiments = (n: number) => `${n} regiment${n === 1 ? "" : "s"}`;

/** The Imp1 result lines of a battle (rules 11 section 7), as one side sees it (FR-231, FR-232). */
export const BATTLE_RESULT_TEXT: Record<BattleOutcome, string> = {
  "province-taken": "Province Taken!",
  "attack-failed": "Attack Failed!",
  "province-lost": "Province Lost!",
  "enemy-beaten-back": "Enemy Beaten Back!",
};

const GRANT_STOP_THEIR_TEXT: Record<GrantStopReason, string> = {
  "insufficient-funds": "not enough money",
  withdrawn: "it was withdrawn",
  war: "the two are at war",
  colony: "it is now another power's colony",
};

/**
 * FR-655: another nation's line under its name ("Valdoria: ..."), in the third person: where `eventText` speaks for its
 * own nation ("Nobody sold us 1 Steel"), this reads "it" and "its" ("Nobody sold it 1 Steel; its money is back"). Every
 * other line is `eventText`'s, which already names no "us".
 */
/** FR-670: the deal an interception cancelled, "buying 2 Cotton from Pellis" or "selling 2 Clothing to Lorran". */
export function interceptedDealText(event: Extract<GameEvent, { type: "merchants-intercepted" }>, nameOf: (countryId: string) => string): string {
  const goods = `${event.amount} ${commodityName(event.commodity)}`;
  const deal = event.side === "bought" ? `buying ${goods} from ${nameOf(event.counterpartyId)}` : `selling ${goods} to ${nameOf(event.counterpartyId)}`;
  // FR-827: what the blockade took with it (FR-825's prize, FR-826's ship)
  const prize = event.looted ? `; ${event.looted} ${commodityName(event.commodity)} taken as prize` : "";
  const ship = event.captured ? `; ${articleOf(SHIPS[event.captured].name)} ${SHIPS[event.captured].name} captured` : "";
  return deal + prize + ship;
}

/** FR-1244: "Sundmark had 1 of the 2 Coal we chose", the news line's and the Deal Book's start. */
export const pickShortText = (short: { sellerId: string; commodity: string; picked: number; amount: number }, nameOf: (countryId: string) => string): string =>
  `${nameOf(short.sellerId)} had ${short.picked - short.amount} of the ${short.picked} ${commodityName(short.commodity)} we chose`;

const articleOf = (word: string) => (/^[AEIOU]/.test(word) ? "an" : "a");

export function otherNationEventText(event: GameEvent, nameOf: (countryId: string) => string = (id) => id, placeOf?: PlaceOf): string | null {
  switch (event.type) {
    case "merchants-intercepted":
      return `Its merchants were intercepted by ${nameOf(event.blockaderId)} off ${nameOf(event.provinceId)}: ${interceptedDealText(event, nameOf)}.`;
    case "bid-unfilled":
      return `Nobody sold it ${event.amount} ${commodityName(event.commodity)}; its money is back.`;
    case "offer-missed":
      return `${nameOf(event.counterpartyId)} wanted to sell it ${event.amount} ${commodityName(event.commodity)}: ${MISSED_TEXT[event.reason]}.`;
    case "overture-refused":
      return `${nameOf(event.targetId)} refused its ${event.overture === "alliance" ? "alliance" : "peace offer"}.`;
    case "recruits-refunded":
      return `${regimentCountText(event.regiment, event.count)} not raised: its capital province is lost. Their cost is refunded.`;
    case "minor-colonised":
      return event.how === "intervention" ? `${nameOf(event.minorId)} is under its protection: it is now its colony.` : `${nameOf(event.minorId)} is now its colony.`;
    case "grant-stopped":
      return `Grant to ${nameOf(event.targetId)} stopped: ${GRANT_STOP_THEIR_TEXT[event.reason]}.`;
    case "proposal-received":
      return proposalNews(event, nameOf, "it", "its");
    case "alliance-broken":
      return allianceBrokenNews(event, nameOf, "it", "it");
    case "relation-changed": {
      const change = `Relations with ${nameOf(event.otherId)}: ${RELATION_SWATCHES[event.from]} to ${RELATION_SWATCHES[event.to]}`;
      const war = ({ aggressorId, targetId }: { aggressorId: string; targetId: string }) =>
        `${aggressorId === event.nationId ? "its" : `${nameOf(aggressorId)}'s`} war on ${targetId === event.nationId ? "it" : nameOf(targetId)}`;
      return event.wars && event.wars.length > 0 ? `${change} (${event.wars.map(war).join(" and ")}).` : `${change}.`;
    }
    default:
      return eventText(event, nameOf, placeOf);
  }
}

/**
 * One line of the news; a battle's line carries its report, so the line opens its Battle screen (FR-232); a Council
 * meeting's line its event, so the line opens its Council screen (FR-297).
 */
export interface NewsItem {
  text: string;
  battle?: BattleResolvedEvent;
  council?: CouncilMetEvent;
  /** The tile a line is about (FR-375): the news panel selects it and scrolls it into view (FR-376). */
  tileId?: string;
  /** Another nation's line, which starts with its name: the panel puts its flag first (FR-564). */
  nationId?: string;
  /** FR-670: an interception's line opens the Enemy Merchants Intercepted screen. */
  interception?: true;
  /** FR-736: a sea battle's line opens its Sea Battle report. */
  seaBattle?: NavalEngagementEvent;
}

/**
 * The news of a turn as the player reads it (FR-107): a Council meeting's line (FR-297) first of all (FR-306: it is
 * the only way back to its screen, and the list shows only its first lines without scrolling); then the player's own
 * lines, as `eventText` words them; then every other nation's lines, each starting with the nation's name ("Valdoria:
 * Rail finished at 15-8."); then the lines of no nation (game over). Each group keeps the event order.
 * `nameOf` also names the countries a diplomacy line mentions, minor nations included (FR-176).
 * A battle the player fought, attacking or defending, is its own line, from its side ("Battle at Testland North-East:
 * Province Lost!", FR-232); another nation's battle reads from its attacker's side.
 * FR-375: a line about a tile names its province through `placeOf` (`tilePlaces`) and carries its `tileId`.
 * FR-496: a peace or alliance the player made with another Great Power is one line, the player's own. M13 review UTH-3:
 * so is a change of their relations, and another nation's offer the player did not accept reads from the player's side
 * ("We did not accept Valdoria's peace offer."), not in that nation's words ("Valdoria: Testland refused our peace offer.").
 */
export function newsItems(events: readonly GameEvent[], playerId: string, nameOf: (countryId: string) => string, placeOf?: PlaceOf): NewsItem[] {
  const council: NewsItem[] = [];
  const own: NewsItem[] = [];
  const others: NewsItem[] = [];
  const general: NewsItem[] = [];
  // FR-496: a peace or alliance between two Great Powers is emitted for each of them (diplomacySystem `done`); the player
  // reads it once, as its own line, so the other side's copy is dropped. The same for their relations (UTH-3).
  const ownDone = new Set(events.flatMap((e) => (e.type === "overture-done" && e.nationId === playerId ? [`${e.overture}|${e.targetId}`] : [])));
  const ownRelations = new Set(events.flatMap((e) => (e.type === "relation-changed" && e.nationId === playerId ? [e.otherId] : [])));
  for (const event of events) {
    if (event.type === "town-receipt" && event.nationId !== playerId) continue;
    // FR-629, FR-633, FR-636, FR-637, FR-640: another nation's Developer arrival, land purchases, profit and losses are private to it;
    // FR-714, FR-722: so are its Generals
    if ((event.type === "developer-arrived" || event.type === "land-purchased" || event.type === "land-purchase-refused" || event.type === "overseas-profit"
      || event.type === "overseas-land-lost" || event.type === "general-awarded" || event.type === "general-withdrawn"
      // FR-1191, FR-1194: so are its militia and its Admiral
      || event.type === "militia-regrown" || event.type === "admiral-awarded"
      // FR-1566: and its transport accidents and new peasants
      || event.type === "transport-accident" || event.type === "peasants-joined")
      && event.nationId !== playerId) continue;
    if (event.type === "overture-done" && event.targetId === playerId && ownDone.has(`${event.overture}|${event.nationId}`)) continue;
    if (event.type === "relation-changed" && event.otherId === playerId && ownRelations.has(event.nationId)) continue;
    if (event.type === "overture-refused" && event.targetId === playerId && event.nationId !== playerId) {
      own.push({ text: `We did not accept ${nameOf(event.nationId)}'s ${event.overture === "alliance" ? "alliance" : "peace offer"}.` });
      continue;
    }
    // The screen a line opens: its battle's (FR-232) or its meeting's (FR-297); the tile it leads to (FR-375)
    const tileId = tileOf(event);
    const opens = event.type === "battle-resolved" ? { battle: event } : event.type === "council-met" ? { council: event }
      : event.type === "merchants-intercepted" ? { interception: true as const } : tileId ? { tileId } : {};
    const ours = event.type === "battle-resolved" ? battleOutcome(event, playerId) : undefined;
    if (event.type === "battle-resolved" && ours) {
      own.push({ text: `Battle at ${nameOf(event.provinceId)}: ${BATTLE_RESULT_TEXT[ours]}`, ...opens });
      continue;
    }
    // FR-670: our blockade caught another nation's merchants: our own line
    if (event.type === "merchants-intercepted" && event.blockaderId === playerId) {
      own.push({ text: `Our squadron intercepted ${nameOf(event.nationId)}'s merchants off ${nameOf(event.provinceId)}: ${interceptedDealText(event, nameOf)}.`, interception: true });
      continue;
    }
    const nationId = "nationId" in event ? event.nationId : undefined;
    const theirs = nationId !== undefined && nationId !== playerId && event.type !== "naval-engagement";
    const line = theirs ? otherNationEventText(event, nameOf, placeOf) : eventText(event, nameOf, placeOf);
    if (line === null) continue;
    if (event.type === "council-met") council.push({ text: line, ...opens });
    else if (event.type === "naval-engagement") (event.sides.some(side => side.nationId === playerId) ? own : general).push({ text: line, seaBattle: event });
    // FR-1196: a meeting without battle is ours when one of the squadrons was ours
    else if (event.type === "naval-battle-avoided") (event.nationIds.includes(playerId) ? own : general).push({ text: line });
    else if (nationId === undefined) general.push({ text: line, ...opens });
    else if (nationId === playerId) own.push({ text: line, ...opens });
    else others.push({ text: `${nameOf(nationId)}: ${line}`, nationId, ...opens });
  }
  return [...council, ...own, ...others, ...general];
}

/** The text of the news lines (`newsItems`). */
export const newsLines = (events: readonly GameEvent[], playerId: string, nameOf: (countryId: string) => string, placeOf?: PlaceOf): string[] =>
  newsItems(events, playerId, nameOf, placeOf).map((item) => item.text);

/** Tiles whose development or construction finished in these events (the map's "done" mark). */
export function completedTileIds(events: readonly GameEvent[]): ReadonlySet<string> {
  const ids = new Set<string>();
  for (const e of events) {
    if (e.type === "development-completed" || e.type === "construction-completed") ids.add(e.tileId);
  }
  return ids;
}

const DEVELOPMENT_JOB_PREFIX: Partial<Record<WorkerType, string>> = {
  [WorkerType.Farmer]: "Farming",
  [WorkerType.Rancher]: "Ranching",
  [WorkerType.Forester]: "Forestry",
  [WorkerType.Miner]: "Mining",
  [WorkerType.Driller]: "Drilling",
};

/**
 * What the worker is doing, read from the job it holds on its tile ("Farming to level 2",
 * "Constructing depot", "Prospecting"), "Moved" for a worker that moved this turn, or nothing.
 */
export function workerJobLabel(tile: Tile, worker: Worker): string | undefined {
  if (worker.status === WorkerStatus.Moved) return "Moved";
  if (worker.status !== WorkerStatus.Working) return undefined;
  // FR-630: a working Developer holds a land purchase until settlement, never a development job
  if (worker.type === WorkerType.Developer) return "Buying land";
  if (tile.prospecting?.workerId === worker.id) return "Prospecting";
  const development = tile.developmentJob;
  if (development && development.workerId === worker.id) {
    return `${DEVELOPMENT_JOB_PREFIX[development.workerType] ?? "Developing"} to level ${development.targetLevel}`;
  }
  const construction = tile.constructionJob;
  if (construction && construction.workerId === worker.id) {
    return `Constructing ${construction.kind}`;
  }
  return undefined;
}

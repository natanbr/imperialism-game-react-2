import { ORIGINAL_RULES, playsRule, type Difficulty, type GameState, type OriginalRule } from "@/types/GameState";
import type { NationId } from "@/types/Common";
import type { Nation } from "@/types/Nation";
import { normalizeGreatPowers, normalizeRandomMapSize, ORIGINAL_WORLD, RECORDED_LAND_EDITIONS, normalizeMinorNations, type GreatPowerCount, type LandEdition, type MinorNationCount, type RandomMapSize, type WorldId } from "@/types/World";
import type { MarketMode } from "@/types/Market";
import { TIME_CONFIG } from "@/constants/gameConstants";
import { COUNCIL } from "@/definisions/council";
import { initializeRailroadNetworks } from "./systems/railroadSystem";
import { startMarket } from "./market/market";
import { MAX_RELATION_POINTS, pairKey, startDiplomacy } from "./diplomacy/relations";
import { computerSettings } from "./ai/computerSettings";
import { buildWorld, DEFAULT_WORLD, WORLD_MARKET } from "./world/worlds";
import { withStartForces } from "./army/startForces";
import { withDemoStart } from "./world/demoStart";
import { withOriginalStartKit } from "./world/originalStartKit";
import { minorNationAt } from "./world/countries";
import { openCredit } from "./credit/account";
import { withCapitalChoice } from "./world/capitalSite";
import { ResourceType } from "@/types/Resource";

/** FR-1563: what a Minor Nation digs by hand, one unit a tile (the market counts a tile, not its level: FR-183). */
const HAND_MINED: readonly ResourceType[] = [ResourceType.Coal, ResourceType.IronOre];

export interface NewGameOptions {
  seed: number;
  /** The last turn of the game (FR-068); default 40, Spring 1815 to Winter 1824. Clamped by FR-105. */
  turnLimit?: number;
  /** A key of `WORLDS` (FR-144); "two-islands" when omitted, so every v1 call is unchanged. */
  world?: WorldId;
  randomMapSize?: RandomMapSize;
  /** The market mode (FR-242); the world's own (`WORLD_MARKET`) when omitted. */
  market?: MarketMode;
  /** The level; "normal" when omitted. Only "demo" changes the start (FR-561): the human nation's Demo kit. */
  difficulty?: Difficulty;
  /** FR-684: the drawing of a hand-made world; 1 (the original land) when omitted, so every engine baseline is unchanged. */
  landEdition?: LandEdition;
  /**
   * FR-800: how many Great Powers; 2 when omitted (every engine baseline). 3 or 4 only on the Random map (FR-801), 5 to 7
   * only on Large (FR-840). FR-1144: the original's world (Random size "original") has 7, its own when omitted.
   */
  greatPowers?: GreatPowerCount;
  /** FR-843: how many minor nations; 4 when omitted. 8, 12 or 16 only on the Large Random map. FR-1144: the original's world 16. */
  minorNations?: MinorNationCount;
  /**
   * FR-811: the Great Power the human plays; Testland (`START_NATION_ID`) when omitted or not a Great Power of this
   * world, so every engine baseline is unchanged. The others, Testland among them, are scripted.
   */
  playAs?: NationId;
  /**
   * FR-944: the computer nations begin with their level's start advantages (`computerSettings` `start`) and the state is
   * marked `levelStart`; off when omitted, so every engine baseline and every save from before tuning 1 rebuilds as it began.
   */
  levelStart?: boolean;
  /**
   * D5 (FR-997 to FR-999): the research rules, as New game in the app begins every game: every development level needs its
   * invention, every Great Power (the computer's too) starts without the hill and mountain rail inventions on land
   * edition 3 and later, and on Demo the human develops for free (FR-681's switch on); the state is marked
   * `researchGates`. Off when omitted, so every engine baseline and every save from before D5 rebuilds as it began.
   */
  researchGates?: boolean;
  /**
   * D7 (FR-1005): living minor markets: each Minor Nation grows and its offers, demand and the prices answer supply and
   * demand (FR-1006 to FR-1009); the state is marked `livingMinors`. Off when omitted, so every engine baseline and every
   * save from before D7 rebuilds as it began.
   */
  livingMinors?: boolean;
  /**
   * D3 (FR-1028): a game begun with D3's computer answers (FR-1027); the state is marked `computerDiplomacy`. Off when
   * omitted, so every engine baseline and every save from before D3 rebuilds as it began; New game turns it on.
   */
  computerDiplomacy?: boolean;
  /**
   * J5 (FR-1158, FR-1159): the original's Council: first meeting turn 41 (Spring 1825) then every 40 turns, the nominees by
   * the Council Projection; the state is marked `originalCouncil`. Off when omitted, so every baseline and every older save
   * keeps turn 10, every 10, and FR-291's standing. T5 (FR-1291, owner 2026-12-12 "Longer games, rule on"): New game and
   * the store's first game pass it, and such a game lasts to its first meeting (`ORIGINAL_COUNCIL_TURN_LIMIT`, turn 41)
   * unless `turnLimit` is given. A world without provinces (two islands) has no Council and is never marked.
   */
  originalCouncil?: boolean;
  /**
   * J10 (FR-1191, FR-1199): militia regrow in provinces short of their quota; the state is marked `militiaRegrowth`. Off
   * when omitted, so every baseline and every older save keeps its militia as before. T1 (FR-1270): the store's New game
   * and first game pass it, and the sims with them (BACKLOG T-058, pins re-recorded).
   */
  militiaRegrowth?: boolean;
  /**
   * J7 (FR-1235 to FR-1238): every Great Power starts with the original's Easy kit (`ORIGINAL_START_KIT`); the state is
   * marked `originalStartKit`. Ignored on Demo (FR-1237). Off when omitted, so every baseline and every older save starts as
   * before; New game passes `NEW_GAME_ORIGINAL_START_KIT` (FR-1239, off while Q-27 is open; BACKLOG T-064).
   */
  originalStartKit?: boolean;
  /**
   * J21 (FR-1263, FR-1268): minors trade with a Great Power that holds no consulate there; the state is marked
   * `tradeWithoutConsulate`. Off when omitted, so every baseline and every older save keeps FR-185's consulate barrier.
   * New game leaves it off (BACKLOG T-066: the protected rows move).
   */
  tradeWithoutConsulate?: boolean;
  /**
   * FR-1560: the small rules of the original the game is begun with, recorded in `GameState.originalRules`. None when
   * omitted, so every baseline and every older save plays as before; New game passes `NEW_GAME_ORIGINAL_RULES`.
   */
  originalRules?: readonly OriginalRule[];
  /**
   * FR-1570: the player chooses the capital's site before the first turn, on Normal and above on a Random map; the state is
   * marked `capitalSite`. Off when omitted, so every baseline and every older save starts with its capital in place; New game
   * in the app passes it.
   */
  chooseCapital?: boolean;
}

/**
 * FR-1560: the small rules New game and the store's first game begin with. The other three wait, built and tested:
 * "capital-ring" for a check in the running original (roadmap S3, BACKLOG T-077); "slow-relations" and "random-events" for
 * the tuning phase, since they move the difficulty levels or a protected floor (T-078, T-079).
 */
export const NEW_GAME_ORIGINAL_RULES: readonly OriginalRule[] = ["open-credit", "colony-prices", "minor-mines", "bank-warnings"];

/** FR-811: the nations with `playAs` the human's and the human's former nation scripted; the same array when nothing moves. */
function seatHuman(nations: Nation[], playAs: NationId | undefined): Nation[] {
  if (!playAs || !nations.some((n) => n.id === playAs) || nations.find((n) => n.id === playAs)!.controller === "human") return nations;
  return nations.map((n) => n.id === playAs ? { ...n, controller: "human" }
    : n.controller === "human" ? { ...n, controller: "scripted" } : n);
}

/**
 * FR-691 (land edition 3 and later): the human starts without the hill and mountain rail technologies, Compound Steam Engine and
 * Dynamite (rules 04 section 2, rules 09: 1836 and 1871), so rail and depots on hills and rail on mountains wait for the
 * University. FR-998 (D5, BACKLOG T-019): under the research rules the computer starts without them too and buys them
 * (scriptedTechnology.ts); a game begun before D5 leaves the computer NR-015's gifts.
 */
export const HILL_RAIL_TECHNOLOGIES: readonly string[] = ["compoundSteamEngine", "dynamite"];
function withoutHillRail(nation: Nation, everyone: boolean): Nation {
  return nation.controller === "human" || everyone
    ? { ...nation, technologies: nation.technologies?.filter((id) => !HILL_RAIL_TECHNOLOGIES.includes(id)) }
    : nation;
}

/** A whole number of turns from 1 to MAX_TURN_LIMIT; anything that is not a finite number is the default (FR-105). */
/**
 * FR-1291 (T5): the length of a game begun with the original Council when no `turnLimit` is given: to its first meeting,
 * turn 41 (Spring 1825), so the game holds one meeting (BACKLOG T-053). Every other game keeps TIME_CONFIG.TURN_LIMIT.
 */
export const ORIGINAL_COUNCIL_TURN_LIMIT: number = COUNCIL.original.firstTurn;

export function clampTurnLimit(turnLimit: number | undefined): number {
  if (typeof turnLimit !== "number" || !Number.isFinite(turnLimit)) return TIME_CONFIG.TURN_LIMIT;
  return Math.min(TIME_CONFIG.MAX_TURN_LIMIT, Math.max(1, Math.floor(turnLimit)));
}

/**
 * The start of a game (FR-027, FR-080, FR-098, FR-144): Spring 1815 on the chosen world, one Great
 * Power on each island (the human's on island 1, a scripted one on island 2; on the Random map 2 to 4 powers, FR-800, and on Large up to 7 and 16 minors, FR-840, FR-843), each with its workforce,
 * buildings and warehouse, its civilians on the capital and its rail network built; on the continent
 * also the minor nations, the provinces (FR-145 to FR-147) and the start forces (FR-203: armies, capital
 * forts, 4 more horses each; none on two-islands). The caller chooses the seed (the store
 * draws one, tests pass 1). Random uses the seed and size to build its map. `newGame(seed)` is `newGame({ seed })`.
 */
export function newGame(options: number | NewGameOptions): GameState {
  const { seed, turnLimit, world = DEFAULT_WORLD, randomMapSize, market, difficulty = "normal", landEdition = 1, greatPowers, minorNations: minorCount, playAs, levelStart = false, researchGates = false, livingMinors = false, computerDiplomacy = false, originalCouncil = false, militiaRegrowth = false, originalStartKit = false, tradeWithoutConsulate = false, originalRules = [], chooseCapital = false }: NewGameOptions =
    typeof options === "number" ? { seed: options } : options;
  // FR-1237: Demo keeps its own kit
  const kit = originalStartKit && difficulty !== "demo";
  const edition: LandEdition = RECORDED_LAND_EDITIONS.includes(landEdition) ? landEdition : 1;
  // FR-1144: the original's world brings its own counts
  const original = world === "random" && normalizeRandomMapSize(randomMapSize) === "original";
  const built = buildWorld(world, seed, randomMapSize, edition, normalizeGreatPowers(greatPowers ?? (original ? ORIGINAL_WORLD.greatPowers : undefined)),
    normalizeMinorNations(minorCount ?? (original ? ORIGINAL_WORLD.minorNations : undefined)));
  const { map, minorNations, provinces } = built;
  // FR-1291 (T5): the Council meets only on a world with provinces (FR-290), so two islands stays unmarked and 40 turns long
  const council = originalCouncil && provinces.length > 0;
  const seated = seatHuman(built.nations, playAs);
  const nations = edition >= 3 ? seated.map((nation) => withoutHillRail(nation, researchGates)) : seated;
  const start = withStartForces({
    turn: TIME_CONFIG.STARTING_TURN,
    rulesRevision: "m16.1",
    year: TIME_CONFIG.STARTING_YEAR,
    seed,
    worldId: world,
    ...(world === "random" && randomMapSize !== undefined && { randomMapSize }),
    ...(edition !== 1 && { landEdition: edition }),
    turnLimit: clampTurnLimit(turnLimit ?? (council ? ORIGINAL_COUNCIL_TURN_LIMIT : undefined)),
    nations,
    minorNations,
    provinces,
    diplomacy: startDiplomacy(nations, minorNations),
    intents: [],
    proposals: [],
    cities: [],
    armies: [],
    fleets: [],
    map,
    transportNetwork: { shippingLanes: [], capacity: 0, railroadNetworks: initializeRailroadNetworks(map, nations) },
    transportAllocationsByNation: {},
    tradeRoutes: [],
    market: startMarket(market ?? WORLD_MARKET[world]),
    difficulty,
    ...(researchGates && { researchGates: true as const }),
    ...(livingMinors && { livingMinors: true as const }),
    ...(computerDiplomacy && { computerDiplomacy: true as const }),
    ...(council && { originalCouncil: true as const }),
    ...(militiaRegrowth && { militiaRegrowth: true as const }),
    ...(kit && { originalStartKit: true as const }),
    ...(tradeWithoutConsulate && { tradeWithoutConsulate: true as const }),
    // in the list's own order, so the same rules always make the same state
    ...(originalRules.length > 0 && { originalRules: ORIGINAL_RULES.filter((rule) => originalRules.includes(rule)) }),
  });
  const kitted = difficulty === "demo" ? withDemoStart(start) : kit ? withOriginalStartKit(start) : start;
  const levelled = levelStart ? withLevelStart(kitted) : kitted;
  const ruled = withOriginalRules(levelled);
  const opened = researchGates && difficulty === "demo" ? withFreeDevelopment(ruled) : ruled;
  return chooseCapital ? withCapitalChoice(opened) : opened;
}

/** What the FR-1560 rules change at the start: the human's credit (FR-1561) and the minors' coal and iron (FR-1563). */
function withOriginalRules(state: GameState): GameState {
  const ruled = playsRule(state, "open-credit") ? { ...state, nations: state.nations.map(openCredit) } : state;
  return playsRule(state, "minor-mines") ? withMinorHandMines(ruled) : ruled;
}

/** FR-1563 (rules 02 section 4, manual p34): no Minor Nation has a mine at the start: its coal and iron are at level 0. */
function withMinorHandMines(state: GameState): GameState {
  const tiles = state.map.tiles.map((row) => row.map((tile) => tile.resource && tile.resource.level > 0 && HAND_MINED.includes(tile.resource.type)
    && minorNationAt(state, tile) ? { ...tile, resource: { ...tile.resource, level: 0 } } : tile));
  return { ...state, map: { ...state.map, tiles } };
}

/**
 * FR-999 (owner 2026-12-07: Demo is for play-testing and is not slowed by the research rules): a Demo game begun under
 * them starts with FR-681's "Free development" on for the human, who may switch it off on the dashboard to try the gates.
 */
function withFreeDevelopment(state: GameState): GameState {
  const human = state.nations.find((n) => n.controller === "human");
  return human ? { ...state, debug: { ...state.debug, freeDevelopment: [human.id] } } : state;
}

/**
 * FR-944 (rules 01 section 3: the original's levels give the computer start advantages and leave its play alone): each
 * computer nation's level `start` row, more relation points with every minor (to at most MAX_RELATION_POINTS) and more
 * cash; the state marked `levelStart` when any was given, so a replay rebuilds the same start (and a game begun with none,
 * before tuning 1 or on a level without any, rebuilds with none). No draw: the world is the same game for game.
 */
function withLevelStart(state: GameState): GameState {
  const diplomacy = { ...state.diplomacy };
  let given = false;
  const nations = state.nations.map((nation) => {
    if (nation.controller !== "scripted") return nation;
    // FR-1004: a game begun under the research rules takes the level's research start; FR-1013: one begun with living
    // minors (and not under the research rules) its living start
    const settings = computerSettings(state, nation.id);
    const { minorRelations, cash } = state.researchGates ? settings.researchStart : state.livingMinors ? settings.livingStart : settings.start;
    given ||= (minorRelations !== 0 && state.minorNations.length > 0) || cash !== 0;
    for (const minor of state.minorNations) {
      const key = pairKey(nation.id, minor.id);
      const pair = diplomacy[key];
      if (pair && minorRelations !== 0) diplomacy[key] = { ...pair, points: Math.min(MAX_RELATION_POINTS, pair.points + minorRelations) };
    }
    return cash === 0 ? nation : { ...nation, treasury: nation.treasury + cash };
  });
  return given ? { ...state, nations, diplomacy, levelStart: true } : state;
}

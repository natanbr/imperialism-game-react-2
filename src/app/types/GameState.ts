// types/GameState.ts
import { Nation } from "./Nation";
import { City } from "./City";
import { Army } from "./Army";
import { Fleet } from "./Navy";
import { TradeRoute } from "./TradeRoute";
import { TransportNetwork } from "./Transport";
import { GameMap } from "./Map";
import { TechnologyState } from "./Technology";
import type { DiplomacyState, Proposal } from "./Diplomacy";
import type { Intent } from "./Intent";
import type { MinorNation } from "./MinorNation";
import type { Province, TownProgress } from "./Province";
import type { RandomMapSize, WorldId } from "./World";
import type { WorldMarket } from "./Market";
import type { GameOver } from "./Score";
import type { CountryId, MinorNationId, NationId, ProvinceId, TileId } from "./Common";
import type { RegimentType } from "./Unit";

/**
 * The whole game as the engine sees it. Only game data lives here: which nation the human plays,
 * the news log and display text are UI state and live in the store beside it (FR-018).
 */
export interface GameState {
  turn: number;
  year: number;
  // Game seed: each turn's RNG is derived from (seed, turn), so replays are deterministic.
  seed: number;
  /** The world the game started on (FR-144); absent on a hand-built test state. */
  worldId?: WorldId;
  /** Only Random stores its size. A missing size rebuilds the Standard map (NR-038). */
  randomMapSize?: RandomMapSize;
  /** FR-684: 2 when the hand-made world was drawn with the FR-585 rivers and land, 3 with the FR-690 hills and mountains too, 4 with the FR-875 rivers too, 5 with the FR-930 full terrain too, 6 with the original's world as natural land (FR-1450); absent is the original land. */
  landEdition?: 2 | 3 | 4 | 5 | 6 | 7;
  /**
   * FR-944: true when the computer nations began with their level's start advantages (`COMPUTER_SETTINGS` `start`); absent when none were given (Easy, Normal) or
   * on a game begun before tuning 1, which rebuilds without them (sessionReplay.ts).
   */
  levelStart?: true;
  /**
   * D5 (FR-997, FR-998): true on a game begun under the research rules: every development level needs the invention rules
   * 02 section 3 names, for every nation, and every Great Power researches hill and mountain rail (no NR-015 gifts on land
   * edition 3 and later). Absent on a game begun before D5 (an old save, which replays under the older checks:
   * mountains, wool and oil only) and on the engine's own fixtures.
   */
  researchGates?: true;
  /**
   * D7 (FR-1005): true on a game begun with living minor markets: each Minor Nation grows (`MinorNation.growth`) with time,
   * its trade with the Great Powers and their developed land there; its offers and demand grow with it and answer the
   * board price, and its supply and demand move the price step (FR-1006 to FR-1009). Absent on a game begun before D7 (an
   * old save, which replays with the fixed minors of FR-183, FR-184 and FR-243) and on the engine's own fixtures.
   */
  livingMinors?: true;
  /**
   * D3 (FR-1028): a game begun with D3's computer answers: a scripted Great Power may take an invaded pact partner under
   * its protection (FR-1027). Absent in a game begun before D3, whose turns resolve as they did (FR-1030).
   */
  computerDiplomacy?: true;

  /** The Great Powers. Every system and view that iterates nations sees these only (FR-146). */
  nations: Nation[];
  /** The minor nations (FR-146), apart from the Great Powers; none on two-islands. */
  minorNations: MinorNation[];
  /** The provinces (FR-147); none on a world without provinces (two-islands). */
  provinces: Province[];
  /** FR-626: a missing province starts with no elapsed development. */
  townProgress?: Record<ProvinceId, TownProgress>;
  /** FR-634: the Minor Nation tiles Great Powers bought with their Developer, by tile; absent when there are none. */
  overseasLand?: Record<TileId, OverseasHolding>;
  /** One entry per pair of countries with at least one Great Power, by `pairKey` (FR-151). */
  diplomacy: DiplomacyState;
  /** What this turn's orders that involve a second country left to resolve (FR-152). */
  intents: Intent[];
  /**
   * Alliance and peace overtures to a human Great Power, answered on the next turn (FR-166); empty on a
   * new game, absent on a hand-built test state (read through `proposalsOf`).
   */
  proposals?: Proposal[];

  cities: City[];
  /** The land forces (FR-204): at most one army per country per province; none on two-islands. */
  armies: Army[];
  /**
   * How many regiments of each type each country has raised so far (FR-204): the next one's ordinal name, and their
   * sum the next regiment's id number. Set by a new game with provinces; absent on two-islands and hand-built states.
   */
  regimentsRaised?: Record<CountryId, Partial<Record<RegimentType, number>>>;
  fleets: Fleet[];

  map: GameMap;
  transportNetwork: TransportNetwork;

  // Player-chosen distribution of transport capacity per nation for this turn
  transportAllocationsByNation?: Record<string, Record<string, number>>;
  /**
   * FR-652: the meal floor of each nation's last transport Order that carried one (only the computer's meal reservation
   * does): the raw food that logistics tops up to before a set amount that is not raw food. Absent for everyone else.
   */
  transportMealFloorByNation?: Record<string, number>;

  tradeRoutes: TradeRoute[]; // optional if you model manual trade as global rather than fixed routes

  /** The world market every nation trades on (FR-060); a hand-built state without one uses the start market. */
  market?: WorldMarket;

  /** The last turn of the game (FR-068); 40 when missing. */
  turnLimit?: number;
  /** Set when the last turn has resolved; no order or turn changes the state after it (FR-069). */
  gameOver?: GameOver;
  /**
   * FR-1158, FR-1159 (J5): a game begun with the original's Council: the first meeting on turn 41, then every 40 turns, the
   * nominees by the Council Projection; absent in every other game, which keeps turn 10, every 10, and FR-291's standing.
   */
  originalCouncil?: true;
  /**
   * FR-1191, FR-1199 (J10): a game begun with militia regrowth (one militia a province short of its quota every 8 turns);
   * absent in every other game, whose militia are never replaced. New game leaves it off (BACKLOG T-058).
   */
  militiaRegrowth?: true;
  /**
   * FR-1235 to FR-1238 (J7): a game begun with the original's Easy start kit (2 civilians, the measured stock, 3 Minutemen a
   * Great Power province); absent in every other game, which keeps the old kit. New game leaves it off (Q-27, BACKLOG T-064).
   */
  originalStartKit?: true;
  /**
   * FR-1263, FR-1268 (J21, OC-46): a game begun with the original's trade with minors: a minor trades with a Great Power
   * that holds no consulate there, and only a trade where it holds one raises relations; absent in every other game, which
   * keeps FR-185's consulate barrier. New game leaves it off (BACKLOG T-066: the protected rows move).
   */
  tradeWithoutConsulate?: true;
  /**
   * FR-1560 (roadmap R1, R2): the small rules of the original this game was begun with (`ORIGINAL_RULES`), read through
   * `playsRule`; absent in every older game, which settles as before.
   */
  originalRules?: readonly OriginalRule[];
  /**
   * FR-1570: "choosing" until the player has chosen the capital's site (`chooseCapitalSite`), "chosen" from then on; absent in a
   * game whose capital was placed by the game.
   */
  capitalSite?: "choosing" | "chosen";
  /** FR-760: each Council election the human declined to play on, oldest first; absent until the first. */
  councilDeclined?: { turn: number; nationId: NationId }[];

  /** Shared ownership in pre-M16 version-1 saves. readSave migrates it to the individual nations. */
  technologyState?: TechnologyState;
  /** Identifies current play in v1 saves; older saves need a historical replay boundary. */
  rulesRevision?: RulesRevision;

  difficulty: Difficulty;
  /** FR-681: Demo-only testing switches (absent otherwise). freeDevelopment: the nations that develop for free. */
  debug?: { freeDevelopment?: string[] };
}

/**
 * FR-634: a Minor Nation's tile a Great Power bought (FR-633). The tile stays in the Minor Nation's province with no
 * `ownerNationId`, and only the holder may work it. Public from the settlement that made it (FR-640).
 */
export interface OverseasHolding {
  tileId: TileId;
  holderId: NationId;
  minorId: MinorNationId;
  /** The turn whose End Turn settled the purchase. */
  turn: number;
  /** What the holder paid (FR-632). */
  price: number;
}

/**
 * Province maps settle town development (M18h), towns-first freight (M18i), the Developer (M18j, FR-641), the
 * refinery fed by our own wells (M18q, FR-662), merchants intercepted at sea (M18r, FR-671), a Great Power's unsold
 * offers that stay buyable for one turn (M18t, FR-748) and medals, Generals and free militia upgrades ("medals", FR-711,
 * FR-713 on) and conquered land ("conquest", FR-688, FR-689: a held capital collects, a Minor Nation's land taken by
 * force is undeveloped) and port blockades ("ports", FR-830: trade reroutes to an open port, blockaders loot, capture and
 * wear down) and the market of J8 ("j8", FR-1126: a price falls to 10% of its start; FR-1123: an offer leaves this turn's
 * industry inputs at home, an order rule the marker keeps off old saves' replays) and fort guns ("j2", FR-1131, FR-1132:
 * a fort fields one free gun per level in battle) and the depot on the port tile ("j9", FR-1201, FR-1202: an open port
 * starts the rail search only with a depot on its tile) and the relations of J11 ("j11", FR-1163: a war on a minor moves
 * only the victim's family) and the army and navy of J10 ("j10", FR-1191 to FR-1196: militia regrow, a colony's
 * provinces take the ruler's regiments, which defend them, five Ships-of-the-Line earn an Admiral, a squadron's aggression
 * decides whether it accepts battle) and the holds of J4 ("j4", FR-1228 to FR-1231: each offer may use every hold, the
 * bids together fit them, the deals spend them in the Board's order and a sale the holds stopped says so) and the trade of
 * J21 ("j21", FR-1263, FR-1264: a minor trades with a Great Power that holds no consulate there, and only a trade where it
 * holds one raises relations) and the picked sellers of J18 ("j18", FR-1243: units a buyer picks from a seller are kept for
 * it, and what that seller cannot fill is sought from the others with a note) and the deal price of T2 ("j25", FR-1125,
 * FR-1273: the price step runs before the deals, on this turn's offers and bids, and every deal settles at it, while
 * `DEALS_AT_CLEARING_PRICE` is on) and several squadrons at sea ("sqn", FR-1665, FR-1666: each its own order; those of one
 * nation off one coast on one mission join); every province map has Minor Nations, drilling land and the
 * "partners" market. Two islands, which has no provinces, retains its fishing-era replay semantics: from land edition 5
 * it has oil swamps (FR-930, B-A07), but its refinery stays closed (`refinesOil`).
 */
export function settlementRevision(state: GameState): "sqn" | "m18d" {
  return state.provinces?.length ? "sqn" : "m18d";
}

/**
 * FR-1560: the small rules of the original a game may be begun with, each on its own switch, so each is measured and turned
 * on alone (docs/ai-tuning/BACKLOG.md T-076 to T-080):
 * "open-credit" (FR-1561): the human's credit account is open from turn 1;
 * "colony-prices" (FR-1562): a colony sells to its ruler at min(start price, P);
 * "minor-mines" (FR-1563): the minors' coal and iron start at level 0, worked by hand;
 * "capital-ring" (FR-1564): the land around a capital rises to the level its nation's inventions allow;
 * "slow-relations" (FR-1565): a relation point takes `TRADES_PER_RELATION_POINT` trades;
 * "random-events" (FR-1566): transport accidents and free peasants; "bank-warnings" (FR-1580 to FR-1583): the bank's rate, its two
 * warnings and its auction; it means nothing without "open-credit".
 */
export const ORIGINAL_RULES = ["open-credit", "colony-prices", "minor-mines", "capital-ring", "slow-relations", "random-events", "bank-warnings"] as const;
export type OriginalRule = (typeof ORIGINAL_RULES)[number];

/** FR-1560: whether the game was begun with the rule. */
export const playsRule = (state: Pick<GameState, "originalRules">, rule: OriginalRule): boolean =>
  state.originalRules?.includes(rule) ?? false;

/** The settlement rules a v1 save records, oldest first. */
export const RULES_REVISIONS = ["m16.1", "m18d", "m18h", "m18i", "m18j", "m18q", "m18r", "m18t", "medals", "conquest", "ports", "j8", "j2", "j9", "j11", "j10", "j4", "j18", "j21", "j25", "sqn"] as const;
export type RulesRevision = (typeof RULES_REVISIONS)[number];

/** Whether a turn settled under `revision` ran the rules `since` added; undefined is a live settlement, today's rules. */
export const settlesUnder = (revision: RulesRevision | undefined, since: RulesRevision): boolean =>
  revision === undefined || RULES_REVISIONS.indexOf(revision) >= RULES_REVISIONS.indexOf(since);

/** The game's level. New games are "normal" unless the player picks "demo", a testing aid (FR-561); the rest are unused. */
export type Difficulty = "introductory" | "easy" | "normal" | "hard" | "nighOnImpossible" | "demo";

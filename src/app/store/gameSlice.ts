import { StateCreator } from "zustand";
import {
  battlesFoughtBy,
  computerOrders,
  isChoosingCapital,
  isGameOver,
  NEW_GAME_ORIGINAL_RULES,
  newGame,
  resolveTurn,
  resolveTurnOrAsk,
  tryApplyOrder,
  type CouncilMetEvent,
  type GameEvent,
  type NewGameOptions,
  type OfferSheet,
  type Order,
  type OrdersByNation,
  type TurnResult,
  type ValidationResult,
} from "@/engine";
import type { NationId } from "@/types/Common";
import type { GameState } from "@/types/GameState";
import type { TradeCommodity } from "@/types/Market";
import { CURRENT_LAND_EDITION, ORIGINAL_WORLD, type WorldId } from "@/types/World";
import type { GameStore } from "./rootStore";
import type { ReplayBoundary } from "./sessionReplay";
import { projectRankings, type RankRecord } from "./rankHistory";
import { isPlayersWorker } from "./controls/playersWorker";
import { isRewardFor } from "./controls/rewardQueue";
import { rejectedOrder, type OrderRejection } from "@/engine/orders/Order";
import { turnStartWarnings } from "./controls/turnStartWarnings";
import { afterOrder, readStandingTrades, standingOrders, type StandingTrade } from "./controls/standingTrades";
import { awake, stillThere, unitKeysOf } from "./controls/unitOrdersSlice";
import { marketRound, marketRoundOf, type MarketRoundPage } from "@/engine/market/marketRound";
export type { OrderRejection } from "@/engine/orders/Order";

/** How many resolved turns the event log keeps. */
export const EVENT_LOG_TURNS = 20;

/** What one resolved turn produced, for the HUD's news and the Deal Book. */
export interface TurnReport {
  /** The turn that was resolved (the game is now on the next one). */
  turn: number;
  year: number;
  events: GameEvent[];
  /**
   * Each nation's treasury when the turn began (before the human's first order of it) and after it resolved (FR-256:
   * the Deal Book's treasury change). Absent in reports made by hand.
   */
  treasuries?: Record<NationId, { start: number; end: number }>;
}

const treasuriesOf = (state: GameState): Record<NationId, number> => Object.fromEntries(state.nations.map((n) => [n.id, n.treasury ?? 0]));

/** One nation's orders for one resolved turn (FR-100); the log of these replays the game. */
export interface OrderLogEntry {
  turn: number;
  nationId: NationId;
  orders: Order[];
}

/** The game and what the store keeps of its session: what a save holds and a restore puts back (FR-357, FR-359). */
export interface GameSession {
  game: GameState;
  /** The point at which this game was first opened under the current rules. */
  replayBoundary?: ReplayBoundary;
  /** The nation this client plays. Orders for any other nation are refused. */
  activeNationId: NationId;
  /** Oldest first, at most EVENT_LOG_TURNS entries. */
  eventLog: TurnReport[];
  /** FR-611: settled display placings, oldest first. A v1 save can lack some or all earlier turns. */
  rankHistory?: RankRecord[];
  /** Every nation's orders of every resolved turn, oldest first (FR-100). */
  orderLog: OrderLogEntry[];
  /** The active nation's orders applied this turn, in order; logged at End Turn (FR-100). */
  ordersThisTurn: Order[];
  /** The treasuries just before the first of `ordersThisTurn` was applied; null while there is none (FR-256). */
  turnStartTreasuries: Record<NationId, number> | null;
  /**
   * FR-735: the Board of Trade's prices of the turn before this one (the world prices before the last trade phase moved
   * them), for the Board's rise and fall marks. Absent on a new game's first turn and in a save from before it.
   */
  lastTurnPrices?: Partial<Record<TradeCommodity, number>>;
  /** FR-1693: what the player last set to buy or sell, ordered again as each turn opens. Absent in a save from before it. */
  standingTrades?: readonly StandingTrade[];
}

/**
 * FR-1524: the turn End Turn began and that waits for the player's answer to an Offer Sheet. `game` does not change until the
 * last answer, and no save holds this: a page left here comes back just before End Turn, with every order kept.
 */
export interface PendingTurn {
  /** The computer nations' orders, planned once, before any answer: they never react to one (FR-497). */
  computer: OrdersByNation;
  /** The player's answers so far (`answerOffer`), logged with the turn's orders when it settles. */
  answers: Order[];
  /** The offer that waits. */
  sheet: OfferSheet;
  /** The round's market, for the Trade Book beside the sheet. */
  pages: MarketRoundPage[];
  /** When the sheet opened (`performance.now()`): answers wait SHEET_LOCK_MS from then. */
  openedAt: number;
}

/** FR-1524: how long a new Offer Sheet takes no answer, so the second half of a double click never answers one unseen. */
export const SHEET_LOCK_MS = 400;
const isSheetLocked = ({ openedAt }: PendingTurn): boolean => performance.now() - openedAt < SHEET_LOCK_MS;

/** FR-423: how long Advance Turn (the button and the key "n") stays locked after it ended a turn. */
export const END_TURN_LOCK_MS = 600;

/**
 * The game and the session around it. `game` is the only state the engine sees; everything else
 * here is UI state (FR-018). The UI changes `game` only through `submitOrder` and `advanceTurn`, and
 * replaces it with `startNewGame` or, from a save, `restoreGame`.
 */
export interface GameSlice extends GameSession {
  /** The most recent refused order, until the next accepted one or the end of the turn. */
  lastRejection: OrderRejection | null;
  /** The last write of the autosave failed (FR-363: the HUD says so until one succeeds); written by store/persistence.ts. */
  saveFailed: boolean;
  setSaveFailed: (failed: boolean) => void;

  /** Validates the order against `game` and, if valid, applies it now (FR-020). */
  submitOrder: (order: Order) => ValidationResult;
  /**
   * Resolves the turn with the computer nations' orders (FR-099) and logs its events (FR-021) and
   * every nation's orders (FR-100); nothing after game over (FR-077).
   */
  advanceTurn: () => void;
  /** FR-423: Advance Turn is locked from the moment it ends a turn until END_TURN_LOCK_MS later (the button: aria-busy). */
  endTurnLocked: boolean;
  /**
   * The HUD's Advance Turn and the key "n" (FR-423): `advanceTurn`, then nothing until END_TURN_LOCK_MS have passed, so a
   * double click ends one turn. `advanceTurn` itself stays unguarded for tests and headless runs, and asks nothing: our bids
   * answer every offer, and no trade stands (FR-1693). FR-1524: `endTurn` stops at each offer that reaches one of our bids (`pendingTurn`).
   */
  endTurn: () => void;
  /** FR-1524: the turn waiting for an answer to an Offer Sheet; null outside one. */
  pendingTurn: PendingTurn | null;
  /**
   * FR-1524: answers `sheet`, the one now open (any other is ignored, and any answer in its first SHEET_LOCK_MS), with the units to take
   * and whether to hear no more offers of the commodity, and goes on to the next offer or settles the turn.
   */
  answerOfferSheet: (sheet: OfferSheet, units: number, noMore?: boolean) => void;
  /** FR-1524: settles the turn with the answers given so far; our bids answer every offer left. */
  answerRestByBids: () => void;
  /**
   * Replaces the game with a new one and clears what belonged to the old one (FR-105, FR-109); on the
   * continent unless `world` names another (FR-144); on the Normal level unless `difficulty` is "demo" (FR-561).
   */
  startNewGame: (options?: Partial<NewGameOptions>) => void;
  /**
   * Replaces the game and its session with a saved one (FR-359), with nothing selected and no dialog open, as a new game
   * starts. Only page.tsx calls it, at the start: the store never loads a save by itself.
   */
  restoreGame: (session: GameSession) => void;
}

export interface GameSliceOptions extends Pick<NewGameOptions, "world" | "market" | "randomMapSize"> {
  /** Start from this state instead of a new game (tests). */
  game?: GameState;
  /** Seed for a new game; drawn at random when missing (FR-019). */
  seed?: number;
  activeNationId?: NationId;
}

/** FR-812: the nation a new game's player gives orders for, the human one (FR-811); the first nation if none is. */
export const humanNationId = (game: GameState): NationId =>
  game.nations.find((n) => n.controller === "human")?.id ?? game.nations[0]?.id ?? "nation-1";

/**
 * The app plays the v2 world (FR-144); the engine's own default stays "two-islands". FR-1149: the store's first game (an
 * empty save slot) and `startNewGame()` without a world; New game in the app starts `NEW_GAME_WORLD`.
 */
export const APP_WORLD: WorldId = "continent";

/** FR-1149 (J3, FR-1122): what the app's New game starts unless the player picks a smaller world: the original's (FR-1144). */
export const NEW_GAME_WORLD = {
  world: "random", randomMapSize: "original", greatPowers: ORIGINAL_WORLD.greatPowers, minorNations: ORIGINAL_WORLD.minorNations,
} as const satisfies Partial<NewGameOptions>;

/**
 * FR-1239 (J7, card Q-27): whether New game starts every Great Power with the original's Easy kit (FR-1235 to FR-1238). The
 * one switch: off while Q-27 is open, because the kit moves the protected rows (BACKLOG T-064); turning it on means
 * re-recording those. A New game setting `originalStartKit` overrides it; the store's first game never takes it.
 */
export const NEW_GAME_ORIGINAL_START_KIT: boolean = false;

/** A positive 31-bit integer from a [0, 1) random source. */
export const randomSeed = (random: () => number = Math.random): number => 1 + Math.floor(random() * 0x7ffffffe);

export const createGameSlice =
  (options: GameSliceOptions = {}): StateCreator<GameStore, [], [], GameSlice> =>
  (set, get) => {
    const game = options.game ?? newGame({ seed: options.seed ?? randomSeed(), world: options.world ?? APP_WORLD,
      market: options.market, randomMapSize: options.randomMapSize, landEdition: CURRENT_LAND_EDITION, levelStart: true, computerDiplomacy: true,
      militiaRegrowth: true, originalCouncil: true, // FR-1291 (T5): the original Council, 41 turns
      originalRules: NEW_GAME_ORIGINAL_RULES }); // FR-1560

    /**
     * The settled turn: its report and logs, then what the player's next turn opens with. FR-1693: `standing`, the trades
     * ordered again on the new turn, in the same step, so the save End Turn writes holds them.
     */
    const settle = (current: GameState, computer: OrdersByNation, orders: Order[], { state, events }: TurnResult, sheetsAnswered = false, standing: readonly StandingTrade[] = []) => {
      const { eventLog, rankHistory, orderLog, ordersThisTurn, activeNationId, selectedWorkerId, turnStartTreasuries } = get();
      // The computer nations' orders apply inside resolveTurn, so `current` is their turn start (FR-256)
      const start = { ...treasuriesOf(current), ...(ordersThisTurn.length > 0 ? turnStartTreasuries : {}) };
      const end = treasuriesOf(state);
      const treasuries = Object.fromEntries(Object.keys(end).map((id) => [id, { start: start[id] ?? end[id], end: end[id] }]));
      const report: TurnReport = { turn: current.turn, year: current.year, events, treasuries };
      // In state order, the order resolveTurn applies them in, so the log replays the game (FR-100).
      const logged = current.nations.map((n): OrderLogEntry => ({
        turn: current.turn,
        nationId: n.id,
        orders: n.id === activeNationId ? orders : [...(computer[n.id] ?? [])],
      }));
      const reordered = isGameOver(state) ? [] : standingOrders(state, activeNationId, standing);
      let ranking: RankRecord | undefined;
      try {
        ranking = projectRankings(state, events, report.turn);
      } catch {
        // FR-611: keep the settled turn even when its display sample is unavailable.
      }
      set({
        game: withOrders(state, reordered),
        selectedWorkerId: selectedWorkerId && isPlayersWorker({ game: state, activeNationId }, selectedWorkerId) ? selectedWorkerId : undefined,
        // FR-1185: the Market book reads the latest round alone, so an older report drops its `trade-round` (save size)
        eventLog: [...eventLog.map(withoutTradeRound), report].slice(-EVENT_LOG_TURNS),
        rankHistory: ranking ? [...(rankHistory ?? []), ranking] : rankHistory,
        orderLog: [...orderLog, ...logged],
        ordersThisTurn: reordered,
        pendingTurn: null,
        turnStartTreasuries: reordered.length > 0 ? end : null,
        // FR-735: this turn's board prices, which the trade phase has just moved
        lastTurnPrices: current.market ? { ...current.market.prices } : undefined,
        lastRejection: null,
        // FR-232: the player's next turn starts with the Battle screen of each battle it fought, one after another;
        // FR-230: this turn's selection and attack plan are spent
        battleQueue: battlesFoughtBy(events, activeNationId),
        // FR-299: and with the Council screen of a meeting just held, once, after those Battle screens
        councilShown: events.find((e): e is CouncilMetEvent => e.type === "council-met") ?? null,
        // FR-721: then a card for each of the player's rewards
        rewardQueue: events.filter(isRewardFor(activeNationId)),
        // FR-1183: then the Market book, when we offered or bid for anything in the round just settled (not over the game-over screen)
        isMarketRoundOpen: !sheetsAnswered && !isGameOver(state) && marketRoundOf(marketRound(events), activeNationId).length > 0,
        // FR-1526: after Offer Sheets, whose Trade Book showed the round, the Deal Book opens by itself, as in the original
        ...(sheetsAnswered && !isGameOver(state) && { isDealBookOpen: true }),
        armySelection: null,
        attackPlan: null,
        // FR-890: and the squadron's
        fleetSelection: null,
        shipsStaying: [],
        // FR-1302: "No orders this turn" lasts until End Turn; FR-1305: the HUD's army goes with the selection
        skippedUnitIds: [],
        sleepingUnitIds: get().sleepingUnitIds.filter((key) => stillThere(state, activeNationId, key)),
        hudArmyProvinceId: null,
      });
    };

    /** FR-1524: runs the waiting turn to its next offer, or settles it. */
    const resume = (computer: OrdersByNation, answers: Order[]) => {
      const { game: current, activeNationId, ordersThisTurn } = get();
      const result = resolveTurnOrAsk(withOrders(current, answers), computer, activeNationId, current.seed);
      if (result.kind === "offer") set({ pendingTurn: { computer, answers, sheet: result.sheet, pages: result.pages, openedAt: performance.now() } });
      else {
        settle(current, computer, [...ordersThisTurn, ...answers], result, answers.length > 0, get().standingTrades);
        warnOfShortfalls();
      }
    };

    // FR-738: the new turn opens with a warning toast for each shortfall End Turn would bring (the HUD keeps the line)
    const warnOfShortfalls = () => {
      const { game: next, activeNationId: playerId } = get();
      if (!isGameOver(next)) for (const text of turnStartWarnings(next, playerId)) get().showToast(text, "warning");
    };

    return {
      game,
      pendingTurn: null,
      activeNationId: options.activeNationId ?? humanNationId(game),
      lastRejection: null,
      eventLog: [],
      rankHistory: undefined,
      orderLog: [],
      ordersThisTurn: [],
      turnStartTreasuries: null,
      standingTrades: [],

      submitOrder: (order) => {
        const { game: current, activeNationId, ordersThisTurn, turnStartTreasuries, standingTrades = [] } = get();
        const { state, result } =
          order.nationId === activeNationId
            ? tryApplyOrder(current, order)
            : { state: current, result: { ok: false, reason: "not-owner" } as const };
        if (result.ok)
          set({
            game: state,
            lastRejection: null,
            // FR-1524: the waiting turn was run without this order, so it starts again at the next End Turn
            pendingTurn: null,
            // FR-1303: an order to a unit wakes it
            ...awake(get(), unitKeysOf(order)),
            ordersThisTurn: [...ordersThisTurn, order],
            standingTrades: afterOrder(standingTrades, order),
            turnStartTreasuries: ordersThisTurn.length === 0 ? treasuriesOf(current) : turnStartTreasuries,
          });
        else set({ lastRejection: rejectedOrder(order, result) });
        return result;
      },

      // The human's orders were applied when submitted; the computer nations plan on that state and
      // their orders resolve with the turn (FR-099, ARCHITECTURE.md turn flow).
      advanceTurn: () => {
        const { game: current } = get();
        // After the end resolveTurn is a no-op that would still log an empty turn (FR-077).
        if (isGameOver(current)) return;
        const computer = computerOrders(current);
        settle(current, computer, get().ordersThisTurn, resolveTurn(current, computer, current.seed));
      },

      endTurnLocked: false,
      // The turn renders synchronously after advanceTurn (a click is a discrete update), so the timer cannot fire before
      // the new turn is on screen: the lock lasts until both have happened (FR-423)
      endTurn: () => {
        const { game: current, endTurnLocked, pendingTurn } = get();
        // FR-1577: no turn ends before the capital stands
        if (endTurnLocked || pendingTurn || isChoosingCapital(current, get().activeNationId)) return;
        set({ endTurnLocked: true });
        if (!isGameOver(current)) resume(computerOrders(current), []);
        setTimeout(() => set({ endTurnLocked: false }), END_TURN_LOCK_MS);
      },

      answerOfferSheet: (sheet, units, noMore = false) => {
        const { pendingTurn, activeNationId } = get();
        if (!pendingTurn || pendingTurn.sheet !== sheet || isSheetLocked(pendingTurn)) return;
        const { commodity, sellerId } = sheet;
        resume(pendingTurn.computer, [...pendingTurn.answers, { kind: "answerOffer", nationId: activeNationId, commodity, sellerId, units, ...(noMore && { noMore }) }]);
      },

      answerRestByBids: () => {
        const { pendingTurn, game: current, ordersThisTurn, standingTrades } = get();
        if (!pendingTurn || isSheetLocked(pendingTurn)) return;
        const { computer, answers } = pendingTurn;
        settle(current, computer, [...ordersThisTurn, ...answers], resolveTurn(withOrders(current, answers), computer, current.seed), true, standingTrades);
        warnOfShortfalls();
      },

      // Nothing of the old game's session survives: selection, dialogs, news, logs (FR-105, FR-109).
      startNewGame: (settings = {}) => {
        // FR-944: a new game gives the computer its level's start advantages; FR-1270 (T1): militia regrow (FR-1191);
        // FR-1291 (T5): the original Council (FR-1159), so the game lasts 41 turns (one meeting)
        const next = newGame({ levelStart: true, computerDiplomacy: true, militiaRegrowth: true, originalCouncil: true, originalStartKit: NEW_GAME_ORIGINAL_START_KIT,
          originalRules: NEW_GAME_ORIGINAL_RULES, ...settings, landEdition: settings.landEdition ?? CURRENT_LAND_EDITION, seed: settings.seed ?? randomSeed(), world: settings.world ?? APP_WORLD });
        set({
          ...NO_SELECTION_NO_DIALOG,
          game: next,
          replayBoundary: undefined,
          // FR-812: the nation the player chose (FR-811), Testland by default
          activeNationId: humanNationId(next),
          eventLog: [],
          rankHistory: undefined,
          orderLog: [],
          ordersThisTurn: [],
          turnStartTreasuries: null,
          lastTurnPrices: undefined,
          standingTrades: [],
        });
      },

      saveFailed: false,
      setSaveFailed: (failed) => set({ saveFailed: failed }),

      // FR-359: the saved session, and of the UI only what a new game starts with; a finished game shows its final scores
      restoreGame: ({ game: saved, replayBoundary, activeNationId, eventLog, rankHistory, orderLog, ordersThisTurn, turnStartTreasuries, lastTurnPrices, standingTrades }) =>
        set({ ...NO_SELECTION_NO_DIALOG, game: saved, replayBoundary, activeNationId, eventLog, rankHistory, orderLog, ordersThisTurn, turnStartTreasuries,
          lastTurnPrices, standingTrades: readStandingTrades(standingTrades, saved, activeNationId) }),
    };
  };

/** The state after orders the engine accepts; one it refuses changes nothing. */
const withOrders = (state: GameState, orders: readonly Order[]): GameState => orders.reduce((s, order) => tryApplyOrder(s, order).state, state);

/** FR-1185: a report without its `trade-round` event (the same object when it has none). */
const withoutTradeRound = (report: TurnReport): TurnReport =>
  report.events.some((e) => e.type === "trade-round") ? { ...report, events: report.events.filter((e) => e.type !== "trade-round") } : report;

/**
 * The UI of a game just started or restored: no refusal, no toast, nothing selected, no dialog open (FR-105, FR-109,
 * FR-359). FR-569: the old game's toasts and their id count go too (the FR-160 guard, tests/store/computerNations.test.ts).
 */
const NO_SELECTION_NO_DIALOG: Partial<GameStore> = {
  lastRejection: null,
  // FR-1524: a turn waiting for an Offer Sheet belongs to the old game
  pendingTurn: null,
  toasts: [],
  nextToastId: 1,
  isGameOverHidden: false,
  selectedTileId: undefined,
  hoveredTileId: undefined,
  selectedWorkerId: undefined,
  isCapitalOpen: false,
  // FR-726: a new or restored game starts on the map
  isCityOpen: false,
  capitalAt: { section: "industry" },
  cityBuilding: null,
  isMarketOpen: false,
  isDealBookOpen: false,
  isMarketRoundOpen: false,
  isImperialTimesOpen: false,
  isInterceptionsOpen: false,
  seaBattleShown: null,
  isDiplomacyOpen: false,
  diplomacyTarget: null,
  dismissedProposalIds: [],
  defenderPromptTurn: null,
  armyProvinceId: null,
  armyTargetId: null,
  armySelection: null,
  attackPlan: null,
  fleetSelection: null,
  shipsStaying: [],
  // FR-1302, FR-1303, FR-1305: a new or restored game has no unit put aside and no army in the HUD
  skippedUnitIds: [],
  sleepingUnitIds: [],
  hudArmyProvinceId: null,
  battleQueue: [],
  councilShown: null,
  rewardQueue: [],
  isArmouryOpen: false,
  isWarehouseOpen: false,
  isTransportAllocationOpen: false,
  isConstructionModalOpen: false,
  constructionModalTileId: null,
  constructionModalWorkerId: null,
  isHowToPlayOpen: false,
  // FR-790: a new or restored game ends a running tutorial
  tutorialStep: null,
  // M12 lane L2: the map's status line (FR-373) and a spend still asked (FR-383) belong to the old game
  mapStatus: null,
  pendingSpend: null,
  // FR-1576: a game whose capital is not placed yet asks again
  isSiteRequestSeen: false,
  siteAsked: null,
  // FR-160: a new session starts unlocked; the autosave writes the new or restored game at once and sets saveFailed again
  endTurnLocked: false,
  saveFailed: false,
};

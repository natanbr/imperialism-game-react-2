import type { TradeCommodity } from "@/types/Market";
import { StateCreator } from 'zustand';
import { GameStore } from '../rootStore';
import type { BattleReport } from '@/types/Battle';
import type { CouncilMetEvent, GameEvent } from '@/engine';
import type { RewardEvent } from './rewardQueue';
import type { CapitalSectionId, CityBuildingId, CityTarget } from '@/components/city/cityLayout';

/** The regiments the player ticked in one province's Army screen (FR-230): kept when the screen closes. */
/** FR-1679: a place in Diplomacy to open at: its trade screen, on one good. */
export interface DiplomacyTarget {
  screen: "policies";
  good: TradeCommodity;
}

export interface ArmySelection {
  provinceId: string;
  regimentIds: string[];
}

/** What the Attack screen shows and its Attack button orders (FR-230). */
export interface AttackPlan {
  fromProvinceId: string;
  toProvinceId: string;
  regimentIds: string[];
  /** Opened from the Army screen, which it replaces (FR-279): closing it brings that screen back. */
  fromArmyScreen?: boolean;
}

export interface OverlaySlice {
  /** The right pane shows Reports, not Orders (HUD.tsx keeps it up to date): FR-1414. */
  isReportsOpen: boolean;
  setReportsOpen: (isOpen: boolean) => void;

  // Warehouse modal controls
  isWarehouseOpen: boolean;
  openWarehouse: () => void;
  closeWarehouse: () => void;

  // Capital modal controls
  isCapitalOpen: boolean;
  openCapital: () => void;
  closeCapital: () => void;
  /** The section the Capital opens on: "industry" from the top bar and the City's Capitol (FR-1062: a squadron no longer opens it). */
  capitalAt: { section: CapitalSectionId };

  // FR-726: the City view, the capital drawn as its buildings, in place of the map (not a dialog: dialogs open over it)
  isCityOpen: boolean;
  openCity: () => void;
  closeCity: () => void;
  /** FR-727: a building of the City opens its screen. */
  openCityTarget: (target: CityTarget) => void;
  /** FR-729: the City building whose own popup is open (its card or panel alone), or null. */
  cityBuilding: CityBuildingId | null;
  closeCityBuilding: () => void;

  // Market dialog controls (FR-073)
  isMarketOpen: boolean;
  openMarket: () => void;
  closeMarket: () => void;

  // Deal Book dialog controls (FR-195): it only reads the last turn's events, so no refusal to clear
  isDealBookOpen: boolean;
  openDealBook: () => void;
  closeDealBook: () => void;

  // FR-1183: the Market book of the round just settled, opened by End Turn when we traded (after the Battle, Council and
  // reward screens, before Accept Offer); its "Deal Book" button goes on to the Deal Book
  isMarketRoundOpen: boolean;
  closeMarketRound: () => void;
  marketRoundToDealBook: () => void;

  // The Imperial Times (FR-657): the last resolved turn's headlines, opened from the News; it only reads that turn's events
  isImperialTimesOpen: boolean;
  openImperialTimes: () => void;
  closeImperialTimes: () => void;

  // FR-670: Enemy Merchants Intercepted, the last resolved turn's interceptions, opened from the News; read-only
  isInterceptionsOpen: boolean;
  openInterceptions: () => void;
  closeInterceptions: () => void;

  // FR-736: the Sea Battle report of one naval engagement, opened from its News line; read-only, or null
  seaBattleShown: Extract<GameEvent, { type: 'naval-engagement' }> | null;
  showSeaBattle: (event: Extract<GameEvent, { type: 'naval-engagement' }>) => void;
  closeSeaBattle: () => void;

  // Diplomacy dialog controls (FR-177)
  isDiplomacyOpen: boolean;
  /** FR-1679: with a target it opens there, in place of the Board of Trade. */
  openDiplomacy: (target?: DiplomacyTarget) => void;
  diplomacyTarget: DiplomacyTarget | null;
  closeDiplomacy: () => void;

  // Accept Offer (FR-175): the proposals the player closed without an answer; they stay open in the game and
  // End Turn refuses them, but their dialog does not come back
  dismissedProposalIds: string[];
  dismissProposal: (proposalId: string) => void;

  // The defender prompt (FR-707): the turn whose prompt the player answered or closed; it does not come back that turn
  defenderPromptTurn: number | null;
  answerDefenderPrompt: (turn: number) => void;

  // The Army screen (FR-211): the province whose army it shows, opened from our marker on the map (FR-210); the "March
  // to" entry it opens on, the attacked province when the Attack screen gives it back (FR-279), else null (the first)
  armyProvinceId: string | null;
  armyTargetId: string | null;
  openArmy: (provinceId: string, targetId?: string) => void;
  closeArmy: () => void;

  // The army selection (FR-230): the Army screen's ticks, kept when it closes, so a click on a bordering enemy province
  // opens the Attack screen with them; End Turn and a click elsewhere on the map drop it
  armySelection: ArmySelection | null;
  selectRegiments: (provinceId: string, regimentIds: string[]) => void;
  clearArmySelection: () => void;

  // FR-890: the squadron of ours selected on the map (as in Imp1: click it, then click where it goes), and FR-891 the
  // coast a click sent it to, whose Task Force orders are asked on the map; End Turn and Escape drop them
  fleetSelection: string | null;
  selectFleet: (fleetId: string | null) => void;
  /** FR-1666: the ships of the selected squadron the next order leaves behind; none when it is selected. */
  shipsStaying: string[];
  toggleShip: (shipId: string) => void;

  // The Attack screen (FR-230), opened from the Army screen (in its place, FR-279) or from the map
  attackPlan: AttackPlan | null;
  openAttack: (plan: AttackPlan) => void;
  closeAttack: () => void;

  // The Battle screen (FR-231, FR-232): the battle reports still to see, the first shown; End Turn queues the battles
  // the player fought, a news line one battle
  battleQueue: BattleReport[];
  showBattle: (report: BattleReport) => void;
  /** FR-1260: the help menu's Battle Report shows last turn's battles again, one after another. */
  showBattles: (reports: readonly BattleReport[]) => void;
  closeBattle: () => void;

  // The Council screen (FR-298, FR-299): the meeting it shows, or null. End Turn sets the meeting just held, so it opens by
  // itself once (after the Battle screens: it waits while `battleQueue` has one); a news line sets its meeting (FR-297)
  councilShown: CouncilMetEvent | null;
  showCouncil: (event: CouncilMetEvent) => void;
  closeCouncil: () => void;

  // FR-721: the reward cards still to see, the first shown; End Turn queues the player's rewards of the resolved turn.
  // They wait for the Battle and Council screens and come before Accept Offer.
  rewardQueue: RewardEvent[];
  closeReward: () => void;

  // The Armoury (FR-212), opened from the capital dialog
  isArmouryOpen: boolean;
  openArmoury: () => void;
  closeArmoury: () => void;

  // The game-over screen shows whenever the game is over, unless the player closed it (FR-076)
  isGameOverHidden: boolean;
  hideGameOver: () => void;
  showGameOver: () => void;

  // Transport Allocation modal controls (global access)
  isTransportAllocationOpen: boolean;
  openTransportAllocation: () => void;
  closeTransportAllocation: () => void;

  // How to play (FR-430): page.tsx opens it on a browser's first new game, About at any time
  isHowToPlayOpen: boolean;
  openHowToPlay: () => void;
  closeHowToPlay: () => void;

  // The tutorial (FR-790): the step shown, from 0, or null when it is not running; not a dialog, so not in isDialogOpen
  tutorialStep: number | null;
  startTutorial: () => void;
  setTutorialStep: (step: number) => void;
  endTutorial: () => void;
}

/**
 * FR-409, one dialog at a time: a Battle screen, the Council screen or a screen the player opened is showing, so Accept
 * Offer waits (the start of a turn: the Battle screens, the Council screen, then each offer). About is the HUD's own
 * state and the page's Saved game dialog opens on a restored game before any offer.
 */
export const isDialogOpen = (s: GameStore): boolean =>
  s.pendingTurn !== null ||
  s.battleQueue.length > 0 ||
  s.councilShown !== null ||
  s.rewardQueue.length > 0 ||
  s.isWarehouseOpen ||
  s.isCapitalOpen ||
  s.cityBuilding !== null ||
  s.isMarketOpen ||
  s.isDealBookOpen ||
  s.isMarketRoundOpen ||
  s.isImperialTimesOpen ||
  s.isInterceptionsOpen ||
  s.seaBattleShown !== null ||
  s.isDiplomacyOpen ||
  s.armyProvinceId !== null ||
  s.attackPlan !== null ||
  s.isArmouryOpen ||
  s.isTransportAllocationOpen ||
  s.constructionModalTileId !== null ||
  s.isHowToPlayOpen;

export const createOverlaySlice: StateCreator<GameStore, [], [], OverlaySlice> = (set) => ({
  isReportsOpen: false,
  setReportsOpen: (isReportsOpen) => set({ isReportsOpen }),

  // Warehouse modal
  isWarehouseOpen: false,
  openWarehouse: () => set({ isWarehouseOpen: true }),
  closeWarehouse: () => set({ isWarehouseOpen: false }),

  // Capital modal
  isCapitalOpen: false,
  // A refusal from the map is stale here; only refusals of the dialog's own orders show in it (FR-055).
  openCapital: () => set({ isCapitalOpen: true, capitalAt: { section: "industry" }, lastRejection: null }),
  closeCapital: () => set({ isCapitalOpen: false }),
  capitalAt: { section: "industry" },

  isCityOpen: false,
  openCity: () => set({ isCityOpen: true }),
  closeCity: () => set({ isCityOpen: false }),
  // Each target opens as its top bar or Capital header button does (the same stale-refusal rule, FR-055)
  openCityTarget: (target) => {
    if (target.kind === "building") set({ cityBuilding: target.building, lastRejection: null });
    else if (target.kind === "warehouse") set({ isWarehouseOpen: true });
    else if (target.kind === "armoury") set({ isArmouryOpen: true, lastRejection: null });
    // FR-1075: the Transport Office opens Transport Orders, as the City HUD's and the top bar's buttons do
    else if (target.kind === "transport") set({ isTransportAllocationOpen: true });
    else set({ isDiplomacyOpen: true, diplomacyTarget: null, lastRejection: null });
  },
  cityBuilding: null,
  closeCityBuilding: () => set({ cityBuilding: null }),

  // Market dialog: same stale-refusal rule as the capital (FR-074, FR-055)
  isMarketOpen: false,
  openMarket: () => set({ isMarketOpen: true, lastRejection: null }),
  closeMarket: () => set({ isMarketOpen: false }),

  isDealBookOpen: false,
  openDealBook: () => set({ isDealBookOpen: true }),
  closeDealBook: () => set({ isDealBookOpen: false }),
  isMarketRoundOpen: false,
  closeMarketRound: () => set({ isMarketRoundOpen: false }),
  marketRoundToDealBook: () => set({ isMarketRoundOpen: false, isDealBookOpen: true }),
  isImperialTimesOpen: false,
  openImperialTimes: () => set({ isImperialTimesOpen: true }),
  closeImperialTimes: () => set({ isImperialTimesOpen: false }),
  isInterceptionsOpen: false,
  openInterceptions: () => set({ isInterceptionsOpen: true }),
  closeInterceptions: () => set({ isInterceptionsOpen: false }),
  seaBattleShown: null,
  showSeaBattle: (event) => set({ seaBattleShown: event }),
  closeSeaBattle: () => set({ seaBattleShown: null }),

  // Diplomacy dialog: same stale-refusal rule as the capital (FR-178, FR-055)
  isDiplomacyOpen: false,
  diplomacyTarget: null,
  openDiplomacy: (target) => set({ isDiplomacyOpen: true, diplomacyTarget: target ?? null, lastRejection: null, ...(target && { isMarketOpen: false }) }),
  closeDiplomacy: () => set({ isDiplomacyOpen: false, diplomacyTarget: null }),

  defenderPromptTurn: null,
  answerDefenderPrompt: (turn) => set({ defenderPromptTurn: turn }),
  dismissedProposalIds: [],
  dismissProposal: (proposalId) =>
    set((s) => (s.dismissedProposalIds.includes(proposalId) ? {} : { dismissedProposalIds: [...s.dismissedProposalIds, proposalId] })),

  // Army screen and Armoury: same stale-refusal rule as the capital (FR-055)
  armyProvinceId: null,
  armyTargetId: null,
  openArmy: (provinceId, targetId) => set({ armyProvinceId: provinceId, armyTargetId: targetId ?? null, lastRejection: null }),
  closeArmy: () => set({ armyProvinceId: null, armyTargetId: null }),

  armySelection: null,
  selectRegiments: (provinceId, regimentIds) =>
    // FR-1305: regiments picked show their army's actions in the HUD (Next unit too)
    set(regimentIds.length > 0 ? { armySelection: { provinceId, regimentIds: [...regimentIds] }, fleetSelection: null, hudArmyProvinceId: provinceId } : { armySelection: null }),
  clearArmySelection: () => set({ armySelection: null, hudArmyProvinceId: null }),

  // FR-890: one selection on the map at a time: a squadron drops the regiments and the civilian
  fleetSelection: null,
  selectFleet: (fleetId) =>
    set(fleetId ? { fleetSelection: fleetId, shipsStaying: [], armySelection: null, selectedWorkerId: undefined, hudArmyProvinceId: null } : { fleetSelection: null, shipsStaying: [] }),
  shipsStaying: [],
  toggleShip: (shipId) =>
    set((s) => ({ shipsStaying: s.shipsStaying.includes(shipId) ? s.shipsStaying.filter((id) => id !== shipId) : [...s.shipsStaying, shipId] })),

  // Same stale-refusal rule as the capital (FR-055). One dialog at a time (FR-279): the Attack screen closes the Army
  // screen, and one opened from it gives it back on close (Cancel, Escape, the backdrop, or after Attack) on the same
  // "March to" entry; the ticks are the selection, which the store keeps
  attackPlan: null,
  openAttack: (plan) => set({ attackPlan: plan, armyProvinceId: null, armyTargetId: null, lastRejection: null }),
  closeAttack: () =>
    set((s) =>
      s.attackPlan?.fromArmyScreen
        ? { attackPlan: null, armyProvinceId: s.attackPlan.fromProvinceId, armyTargetId: s.attackPlan.toProvinceId, lastRejection: null }
        : { attackPlan: null }
    ),

  battleQueue: [],
  showBattle: (report) => set({ battleQueue: [report] }),
  showBattles: (reports) => set({ battleQueue: [...reports] }),
  closeBattle: () => set((s) => ({ battleQueue: s.battleQueue.slice(1) })),

  rewardQueue: [],
  closeReward: () => set((s) => ({ rewardQueue: s.rewardQueue.slice(1) })),
  councilShown: null,
  showCouncil: (event) => set({ councilShown: event }),
  closeCouncil: () => set({ councilShown: null }),

  isArmouryOpen: false,
  openArmoury: () => set({ isArmouryOpen: true, lastRejection: null }),
  closeArmoury: () => set({ isArmouryOpen: false }),

  isGameOverHidden: false,
  hideGameOver: () => set({ isGameOverHidden: true }),
  showGameOver: () => set({ isGameOverHidden: false }),

  // Transport Allocation modal
  isTransportAllocationOpen: false,
  openTransportAllocation: () => set({ isTransportAllocationOpen: true }),
  closeTransportAllocation: () => set({ isTransportAllocationOpen: false }),

  isHowToPlayOpen: false,
  openHowToPlay: () => set({ isHowToPlayOpen: true }),
  closeHowToPlay: () => set({ isHowToPlayOpen: false }),

  tutorialStep: null,
  // FR-1414: nothing selected, as the first step asks for a click on a civilian
  startTutorial: () => set({ tutorialStep: 0, isHowToPlayOpen: false, selectedWorkerId: undefined, selectedTileId: undefined, mapStatus: null }),
  setTutorialStep: (step) => set({ tutorialStep: Math.max(0, step) }),
  endTutorial: () => set({ tutorialStep: null }),
});
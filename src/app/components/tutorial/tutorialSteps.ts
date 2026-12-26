import { marketModeOf } from "@/engine";
import { DEMO_START } from "@/engine/world/demoStart";
import type { GameState } from "@/types/GameState";
import { howToPlayText } from "../HowToPlay";
import { idleCivilianCount } from "../HUD/hudView";

/**
 * FR-790 to FR-795: the new player's tutorial, a view only. Each step says what to do on the screen in front of the
 * player, points at the control (`target`, a CSS selector) and, where the store shows the step was done, moves on by
 * itself (`done`). It reads the store; it never sends an Order or changes the game.
 */

/** What the steps look at: read from the store on each change (TutorialCard). */
export interface TutorialSnapshot {
  turn: number;
  /** FR-432's count: the player's civilians with no move or job this turn. */
  idleCivilians: number;
  isCityOpen: boolean;
  /** The Capital or a City building's own popup (FR-729) is open: where the cards are. */
  isCapitalOpen: boolean;
  isDiplomacyOpen: boolean;
  isMarketOpen: boolean;
  /** Regiments of ours are ticked (FR-230). */
  regimentsSelected: boolean;
  /** The Army screen is open: ticking regiments there is not yet a march (Choose on map closes it). */
  isArmyOpen: boolean;
}

export interface TutorialStoreView {
  game: GameState;
  activeNationId: string;
  isCityOpen: boolean;
  isCapitalOpen: boolean;
  /** FR-729: the City building whose own popup is open. */
  cityBuilding?: string | null;
  isDiplomacyOpen: boolean;
  isMarketOpen: boolean;
  armySelection: unknown;
  armyProvinceId: string | null;
}

export const tutorialSnapshot = (s: TutorialStoreView): TutorialSnapshot => ({
  turn: s.game.turn,
  idleCivilians: idleCivilianCount(s.game, s.activeNationId),
  isCityOpen: s.isCityOpen,
  isCapitalOpen: s.isCapitalOpen || (s.cityBuilding ?? null) !== null,
  isDiplomacyOpen: s.isDiplomacyOpen,
  isMarketOpen: s.isMarketOpen,
  regimentsSelected: s.armySelection !== null && s.armySelection !== undefined,
  isArmyOpen: s.armyProvinceId !== null && s.armyProvinceId !== undefined,
});

export interface TutorialStep {
  id: string;
  title: string;
  /** One or two short paragraphs. */
  text: string[];
  /** The control the step points at; none for a step about the whole screen. */
  target?: string;
  /**
   * FR-793: true once the step is done; `start` is the snapshot taken when the step was shown. The tutorial moves on only
   * when this turns true after the step was shown (a step already true on Back waits for Next).
   */
  done?: (now: TutorialSnapshot, start: TutorialSnapshot) => boolean;
}

/**
 * FR-792: the steps in order, their numbers read from the game as How to play's are (FR-431). FR-796: a world without
 * provinces (two islands) has no minor buyers, no Board of Trade and no army mark, so those three steps are left out.
 */
export function tutorialSteps(game: GameState, playerId: string): TutorialStep[] {
  const howTo = howToPlayText(game);
  const partners = marketModeOf(game) === "partners";
  const armies = game.provinces.length > 0;
  const steps: (TutorialStep | false)[] = [
    {
      id: "goal",
      title: "Welcome, Governor",
      text: [howTo.goal, "This tutorial walks you through your first turn. Do what each step asks, or press Next to skip it."],
    },
    {
      id: "civilians",
      title: "Put your civilians to work",
      text: [
        "Your civilians wait on your capital. Click the stack of figures there and pick one.",
        "Then click a tile to send it there or set it to work. Tile Info on the right says what a tile needs.",
      ],
      target: `[data-testid="worker-stack"][data-nation-id="${playerId}"]`,
      done: (now, start) => now.idleCivilians < start.idleCivilians,
    },
    {
      id: "city",
      title: "Visit your City",
      text: ['Click City (the capitol) under the mini map, or press the key "c", to see your capital\'s buildings.'],
      target: '[data-tutorial="city"]',
      done: (now) => now.isCityOpen,
    },
    {
      id: "building",
      title: "Open a mill",
      text: ["Each building opens its screen. Click the Textile mill (or any mill or factory)."],
      target: '[data-testid="city-textileMill"]',
      done: (now) => now.isCapitalOpen,
    },
    {
      id: "production",
      title: "Make goods",
      text: [
        "Mills turn raw materials into goods with your workers' labour. Drag a product's slider to set how much it makes this turn.",
        `The Warehouse shows what you hold. A Demo game starts with ${DEMO_START.stockFloor} of every resource, handy for trying things out. Close the screen when you are done.`,
      ],
      done: (now, start) => start.isCapitalOpen && !now.isCapitalOpen,
    },
    partners && {
      id: "diplomacy",
      title: "Find buyers",
      text: [howTo.money, "Open Diplomacy (the treaty scroll) under the mini map now."],
      target: '[data-tutorial="diplomacy"]',
      done: (now) => now.isDiplomacyOpen,
    },
    partners && {
      id: "market",
      title: "Trade on the Board of Trade",
      text: ["Open the Board of Trade (the scales) under the mini map: offer the goods you can spare and bid for what your mills need."],
      target: '[data-tutorial="market"]',
      done: (now) => now.isMarketOpen,
    },
    armies && {
      id: "army",
      title: "Your army",
      text: [
        'Your regiments stand by the capital under their army mark. To march, click the mark: the army shows in the right pane. Pick its regiments there, press "Choose on map", then click a province on the map.',
        "Battles are fought out at End Turn and reported to you. Next skips this for now.",
      ],
      target: `button[data-testid="army-marker"][data-owner-id="${playerId}"]`,
      done: (now) => now.regimentsSelected && !now.isArmyOpen,
    },
    {
      id: "end-turn",
      title: "End the turn",
      text: ['When your orders are set, click Advance Turn or press the key "n". Every nation\'s orders then take effect and a new turn begins.'],
      target: '[data-tutorial="advance-turn"]',
      done: (now, start) => now.turn > start.turn,
    },
    {
      id: "finish",
      title: "Your first turn is done",
      text: ["Keep your civilians busy, your mills fed and your goods selling. How to play in About sums it up, and you can start this tutorial again there."],
    },
  ];
  return steps.filter((s): s is TutorialStep => s !== false);
}

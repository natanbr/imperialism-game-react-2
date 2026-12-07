// D1 (FR-918 to FR-923): the computer's settings, one row per difficulty level. Pure data and one read; no system state.
// Every computer system (engine/ai, and the scripted answers in engine/diplomacy/scriptedAnswers.ts) reads its knobs
// through `computerSettings(state)`, so the level is the saved game's own (`GameState.difficulty`), never a global.
//
// Normal is the computer as it was before D1, number for number: its row takes the named rule constants
// (SCRIPTED_WAR, SCRIPTED_GARRISON, SCRIPTED_DIPLOMACY, SCRIPTED_INFLUENCE) and the values that were local constants of
// the AI files (DEFENSIVE_FRIGATES, RIVAL_PAIR_BID, RIVAL_STANDING_BID, RIVAL_STANDING_FROM_TURN, MIN_DEPOT_GAIN,
// MIGRANT_IDLE_CAPACITY), so no protected result moves. Demo plays the Normal computer (FR-497 NR-037). Easy and Hard
// are untuned first cuts, modest steps either side of Normal (docs/ai-tuning/BACKLOG.md T-020); Introductory and Nigh on
// Impossible are not offered by New game (FR-924) and play Easy's and Hard's rows until the tuning phase gives them theirs.
import type { Difficulty, GameState } from "@/types/GameState";
import type { GrantAmount } from "@/types/Diplomacy";
import { SCRIPTED_WAR } from "@/definisions/combatRules";
import { SCRIPTED_GARRISON } from "@/definisions/regiments";
import { SCRIPTED_DIPLOMACY, SCRIPTED_INFLUENCE } from "@/definisions/diplomacyRules";

/** The knobs of one level, read only (a level is chosen at New game). Every field is read by a computer system. */
export interface ComputerSettings {
  /** How and when it fights (scriptedWar.ts, FR-228, FR-274, FR-488, FR-538). */
  readonly war: Readonly<{
    /** The first turn its campaign on a minor may start (FR-274). */
    fromTurn: number;
    /**
     * Its field army must reach this many times the target's defence before it declares. At least 2 on every level, so
     * the human's border warning (FR-495, more than twice) comes before a war on a Great Power (FR-538, FR-922).
     */
    strengthFactor: number;
    /** It attacks a province when the battle estimate (FR-226) is this or more. */
    attackRatio: number;
    /** The first turn another Great Power (the human) may be its campaign's target (FR-488). */
    greatPowerFromTurn: number;
    /** No campaign on a Great Power within this many turns of a peace with it (FR-488). */
    greatPowerPeaceTurns: number;
    /** A war on a minor waits for this many turns of the army's upkeep in the treasury (FR-497). */
    minorWarUpkeepTurns: number;
  }>;
  /** How hard it recruits and what it keeps for its army (scriptedArmy.ts, economy.ts, scriptedWar.ts, FR-213). */
  readonly garrison: Readonly<{
    /** It recruits only while the treasury after the order stays at this or more (no threat; FR-482). */
    treasuryFloor: number;
    /** Armaments its run makes and keeps while arms are wanted. */
    armaments: number;
    /** Turns of upkeep every order of its own leaves in the treasury (FR-213 (a)). */
    upkeepTurns: number;
    /** Turns of upkeep kept while its trade is cut off or half empty. */
    disruptedTradeUpkeepTurns: number;
    /** In this many last turns it keeps the upkeep of every turn left. */
    endgameTurns: number;
    /** ARMS its capital province keeps out of the field army. */
    capitalArms: number;
  }>;
  /** Its warship purchases (navalDefence.ts, FR-557, Q146). */
  readonly navy: Readonly<{
    /** Frigates it funds when a hostile squadron threatens one of its ports and it has none at sea; 0 never buys. */
    defensiveFrigates: number;
  }>;
  /** Its willingness in diplomacy (scriptedAnswers.ts, diplomacy.ts, FR-174, FR-408). */
  readonly diplomacy: Readonly<{
    /** It accepts an alliance at this relation level (0 to 8) or higher. */
    allianceLevel: number;
    /** It accepts peace once the war is this many turns old... */
    peaceAfterTurns: number;
    /** ...and no province changed hands between the two in this many turns. */
    quietTurns: number;
    /** After a peace offer that did not end the war it proposes again only this many turns later. */
    offerAgainTurns: number;
  }>;
  /** How hard it courts minors before a Council (scriptedInfluence.ts, FR-490, FR-542). */
  readonly influence: Readonly<{
    grant: GrantAmount;
    /** One grant a turn on this many turns before each meeting. */
    grantTurns: number;
    fromPoints: number;
    toPoints: number;
    embassyFromPoints: number;
  }>;
  /** How hard it trades with another Great Power (scriptedGreatPowerTrade.ts, FR-493, FR-539). */
  readonly trade: Readonly<{
    /** At most this many lumber and this many steel bid a turn toward another Great Power. */
    rivalPairBid: number;
    /** The standing steel bid toward a Great Power a person plays... */
    rivalStandingBid: number;
    /** ...from this turn. */
    rivalStandingFromTurn: number;
  }>;
  /** How it builds (railPlan.ts, FR-122, FR-456). */
  readonly build: Readonly<{
    /** At least this much new yield a turn makes a depot worth its price. */
    minDepotGain: number;
  }>;
  /** How eagerly it adds workers (economy.ts, FR-486). */
  readonly workforce: Readonly<{
    /** The capacity points its run leaves idle for want of labour that call for a migrant. */
    migrantIdleCapacity: number;
  }>;
}

/**
 * Normal: the computer before D1 (FR-918). Its garrison, diplomacy and influence rows are the rule constants themselves,
 * so the screens that quote them (FR-416's Diplomacy help) and the answers read one source.
 */
const NORMAL: ComputerSettings = {
  war: {
    fromTurn: SCRIPTED_WAR.fromTurn,
    strengthFactor: SCRIPTED_WAR.strengthFactor,
    attackRatio: SCRIPTED_WAR.attackRatio,
    greatPowerFromTurn: SCRIPTED_WAR.greatPowerFromTurn,
    greatPowerPeaceTurns: SCRIPTED_WAR.greatPowerPeaceTurns,
    minorWarUpkeepTurns: SCRIPTED_WAR.minorWarUpkeepTurns,
  },
  garrison: SCRIPTED_GARRISON,
  // M17 (FR-557): one Frigate when a port is threatened, the owner's Easy rule (card Q146)
  navy: { defensiveFrigates: 1 },
  diplomacy: SCRIPTED_DIPLOMACY,
  influence: SCRIPTED_INFLUENCE,
  trade: {
    // FR-493 (a): two pairs, the 4 holds of FR-063
    rivalPairBid: 2,
    // FR-539: steel only; the standing lumber bid moved the both-scripted games more (wars on Testland 10 -> 21 of 24)
    rivalStandingBid: 1,
    // FR-539, card Q136 (b): turns 1 to 6 stay as they were, so M12's continent pin (turn 6) does not move
    rivalStandingFromTurn: 7,
  },
  build: { minDepotGain: 2 },
  workforce: { migrantIdleCapacity: 4 },
};

/**
 * Easy (FR-921, an untuned first cut, BACKLOG T-020): its campaign on a minor starts 2 turns later, it turns on another
 * Great Power 5 turns later and 2 turns later again after a peace, attacks a province only at 1.75 times the defence,
 * recruits only above a $250 higher floor, accepts an alliance one level lower and peace 2 turns sooner, and offers
 * peace again 2 turns sooner.
 */
const EASY: ComputerSettings = {
  ...NORMAL,
  war: { ...NORMAL.war, fromTurn: 12, attackRatio: 1.75, greatPowerFromTurn: 25, greatPowerPeaceTurns: 12 },
  garrison: { ...NORMAL.garrison, treasuryFloor: 2750 },
  diplomacy: { ...NORMAL.diplomacy, allianceLevel: 5, peaceAfterTurns: 4, offerAgainTurns: 4 },
};

/**
 * Hard (FR-922, an untuned first cut, BACKLOG T-020): it may turn on another Great Power from turn 16 and 2 turns sooner
 * after a peace, funds two Frigates for a threatened port, wants one level more for an alliance, holds out 2 turns longer
 * before peace and offers it 2 turns later. It never declares below twice the defence, so the human's border warning
 * comes first (FR-495, FR-538). Measured and left at Normal's (T-020): an earlier campaign (turn 8 or 9), a lower recruit
 * floor ($2,000 or $2,250) and more grant turns (5) each weakened it or broke a soundness check.
 */
const HARD: ComputerSettings = {
  ...NORMAL,
  war: { ...NORMAL.war, greatPowerFromTurn: 16, greatPowerPeaceTurns: 8 },
  navy: { defensiveFrigates: 2 },
  diplomacy: { ...NORMAL.diplomacy, allianceLevel: 7, peaceAfterTurns: 8, offerAgainTurns: 8 },
};

/** FR-918: the one table of computer settings, a row for every level. */
export const COMPUTER_SETTINGS: Readonly<Record<Difficulty, ComputerSettings>> = {
  introductory: EASY,
  easy: EASY,
  normal: NORMAL,
  hard: HARD,
  nighOnImpossible: HARD,
  demo: NORMAL,
};

/**
 * FR-919: the settings of the game's level (`GameState.difficulty`); Normal for a save without the field or with a word
 * the table does not know, so an old save plays its computer as before.
 */
export function computerSettings(state: Pick<GameState, "difficulty">): ComputerSettings {
  const level = state.difficulty;
  return level !== undefined && Object.hasOwn(COMPUTER_SETTINGS, level) ? COMPUTER_SETTINGS[level] : NORMAL;
}

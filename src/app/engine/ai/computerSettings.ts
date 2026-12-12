// D1 (FR-918 to FR-923): the computer's settings, one row per difficulty level. Pure data and one read; no system state.
// Every computer system (engine/ai, and the scripted answers in engine/diplomacy/scriptedAnswers.ts) reads its knobs
// through `computerSettings(state, nationId)`, so the level is the saved game's own (`GameState.difficulty`), never a
// global.
//
// `BEFORE_TUNING` is the computer as it was before tuning 1 (and before D1), number for number: its row takes the named
// rule constants (SCRIPTED_WAR, SCRIPTED_GARRISON, SCRIPTED_DIPLOMACY, SCRIPTED_INFLUENCE) and the values that were local
// constants of the AI files (DEFENSIVE_FRIGATES, RIVAL_PAIR_BID, RIVAL_STANDING_BID, RIVAL_STANDING_FROM_TURN,
// MIN_DEPOT_GAIN, MIGRANT_IDLE_CAPACITY). Tuning 1 (FR-940 to FR-945, docs/journal/task-tuning-1.md) builds Easy and
// Hard on it toward the owner's targets (2026-12-07: the peaceful diplomat wins about 20, 12 and 5 of 24), measured on
// the app's land (edition 5); tuning 2 (FR-985 to FR-996, docs/journal/task-tuning-2.md) tunes Normal the same way. A
// nation a person plays that the script plans (the sims' humans) reads `BEFORE_TUNING` on every level (FR-943). Demo
// plays the Normal computer (FR-497 NR-037); Introductory and Nigh on Impossible are not offered by New game (FR-924)
// and play Easy's and Hard's rows.
import type { Difficulty, GameState } from "@/types/GameState";
import type { NationId } from "@/types/Common";
import type { GrantAmount } from "@/types/Diplomacy";
import { SCRIPTED_WAR } from "@/definisions/combatRules";
import { SCRIPTED_GARRISON } from "@/definisions/regiments";
import { SCRIPTED_DIPLOMACY, SCRIPTED_INFLUENCE } from "@/definisions/diplomacyRules";

/** FR-944: a level's start advantages for each computer nation (newGame.ts `withLevelStart`). */
export type LevelStart = Readonly<{
  /** Relation points with every minor nation on top of the start's (FR-151). */
  minorRelations: number;
  /** Cash on top of the start's treasury. */
  cash: number;
}>;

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
    /**
     * FR-989: against a minor its field army must reach this many times the minor's defence (FR-274). No warning binds
     * there (FR-495 is a Great Power's), so it may be below 2; every attack still waits for `attackRatio`.
     */
    minorStrengthFactor: number;
    /** It attacks a province when the battle estimate (FR-226) is this or more. */
    attackRatio: number;
    /** The first turn another Great Power (the human) may be its campaign's target (FR-488). */
    greatPowerFromTurn: number;
    /** No campaign on a Great Power within this many turns of a peace with it (FR-488). */
    greatPowerPeaceTurns: number;
    /**
     * FR-990: its war on a Great Power is declared from this turn: from `greatPowerFromTurn` the campaign recruits and
     * gathers at the front, in sight (FR-538), and waits there until this turn (0: no wait).
     */
    greatPowerDeclareFromTurn: number;
    /** A war on a minor waits for this many turns of the army's upkeep in the treasury (FR-497). */
    minorWarUpkeepTurns: number;
    /**
     * FR-985: from this turn its campaign's recruits leave nothing for the first embassy (FR-542's `embassySaving`): the
     * campaign comes first, the embassy waits for the cash after it (scriptedArmy.ts `wantedRegiment`). Infinity: never.
     */
    campaignFirstFromTurn: number;
    /**
     * FR-986: before its first campaign on a Great Power (one it has not fought and holds no alliance or pact with),
     * training keeps up to this many workers of the grade its campaign's first regiment takes (scriptedWar.ts
     * `workersKeptForCampaign`, FR-458), so the war it turns to can still be recruited for (0: none).
     */
    keepRecruits: number;
    /**
     * FR-991: while its campaign is short, training keeps only the workers of the regiments still missing (the shortfall
     * over the first campaign regiment's strength), not one for every horse (FR-458), so the rest become experts.
     */
    keepNeededOnly: boolean;
    /**
     * FR-988: while its campaign wants a regiment (`campaignRecruit`), training keeps the recruit floor and the price of
     * the campaign's first regiment (scriptedArmy.ts `campaignSaving`), so the recruit is not spent on experts.
     */
    campaignSaving: boolean;
    /**
     * FR-1020 (D4, T-010): a General it holds goes with its campaign: to the province most of this turn's attack leaves
     * from, else to the field army's front or staging province (scriptedWar.ts `planGeneral`), so he commands it (FR-714).
     */
    generalToFront: boolean;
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
    /** FR-940: in a cash crunch (`cashCrunch`, economy.ts) its run makes all lumber furniture, all steel hardware. */
    crunchSales: boolean;
    /**
     * FR-987: in this many last turns (`turnsAfter` below it) it sells its way out of a cash crunch as FR-940 does on a
     * level without `crunchSales`, so the army is paid to the end without giving up the capacity it grows before (0: never).
     */
    endgameCrunchTurns: number;
    /**
     * FR-1019 (D4, T-016): its capital keep (`capitalKeep`, the start army's `capitalArms`) is set to defend
     * (`setStance`, FR-717): a home guard that never marches (scriptedWar.ts `planGuard`).
     */
    guardCapital: boolean;
  }>;
  /** Its warship purchases (navalDefence.ts, FR-557, Q146; D4, FR-1014 to FR-1017). */
  readonly navy: Readonly<{
    /** Frigates it funds when a hostile squadron threatens one of its ports and it has none at sea; 0 never buys. */
    defensiveFrigates: number;
    /**
     * FR-1014 (T-004): Frigates it keeps, afloat or on the slips, while at active war with a Great Power whose home
     * approach lies on its own sea (one it can blockade, FR-672); its run makes their materials (FR-1016). 0: none.
     */
    warFrigates: number;
    /**
     * FR-1015: the most Frigates it holds to outgun a hostile squadron (at active war with it) standing off a coast of its
     * sea with at least its own squadrons' firepower; 0: none beyond `defensiveFrigates` and `warFrigates`.
     */
    contestFrigates: number;
    /**
     * FR-1017 (T-018): a squadron on another country's approach comes home to be repaired (FR-552) once a ship's hull
     * left is below this share of its hull; 0: it holds on, worn to 1 hull (FR-673, FR-828).
     */
    repairBelowHull: number;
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
  /**
   * D3 (FR-1024 to FR-1030; BACKLOG T-008, T-014): the overtures it makes on its own beyond peace (scriptedAlliances.ts) and
   * its answer to an intervention plea (scriptedAnswers.ts `acceptsIntervention`).
   */
  readonly overtures: Readonly<{
    /**
     * FR-1024: it offers an alliance to a Great Power at this relation level (0 to 8) or higher against a common threat
     * (`commonThreat`), and offers it only where it is wanted back; Infinity: never.
     */
    threatAllianceLevel: number;
    /**
     * FR-1094 (roadmap H2, card Q-23): the same offer to a Great Power a person plays (FR-1025), at this relation level or
     * higher; Infinity: never. Apart from `threatAllianceLevel` so Easy asks a person without allying computers together.
     */
    personAllianceLevel: number;
    /** FR-1026: it asks a free minor where it holds an embassy at dark green (FR-740) to join its empire. */
    joinEmpire: boolean;
    /**
     * FR-1027: it takes its invaded pact partner under its protection (FR-742) when at war with no one and its strength
     * (FR-204) is at least this many times the aggressor's, in a game begun with D3's answers (`computerDiplomacy`,
     * FR-1028); Infinity: never (it declines, as before D3).
     */
    interveneStrength: number;
  }>;
  /** How hard it courts minors before a Council (scriptedInfluence.ts, FR-490, FR-542). */
  readonly influence: Readonly<{
    grant: GrantAmount;
    /** One grant a turn on this many turns before each meeting. */
    grantTurns: number;
    fromPoints: number;
    toPoints: number;
    embassyFromPoints: number;
    /** FR-941: it courts a minor where the rival nominee's points lead its own by up to this many (0: never behind). */
    rivalLead: number;
    /** FR-941: past `toPoints` it courts a minor until it leads the rival there by this many points (0: never past). */
    outbid: number;
    /** FR-941: the embassies in minors it may hold (each $5,000, FR-161); only the first is saved for. */
    embassies: number;
    /**
     * FR-942: on this many turns before the last meeting it pushes: the embassy it wants first, and after the meeting
     * before the last, else the largest grant it can pay (0: none).
     */
    finalTurns: number;
    /** FR-942: the largest grant of the push. */
    finalGrant: GrantAmount;
  }>;
  /** How hard it trades with another Great Power (scriptedGreatPowerTrade.ts, FR-493, FR-539). */
  readonly trade: Readonly<{
    /** At most this many lumber and this many steel bid a turn toward another Great Power. */
    rivalPairBid: number;
    /** The standing steel bid toward a Great Power a person plays... */
    rivalStandingBid: number;
    /** ...from this turn. */
    rivalStandingFromTurn: number;
    /**
     * FR-1031 (D2, T-009): it offers lumber, steel and its mills' raw inputs that it holds beyond next turn's use to a
     * Great Power that bid for them last turn (FR-491), up to that bid, last and only into a hold nothing else took.
     */
    surplusOffers: boolean;
    /**
     * FR-1032 (D2, T-009): its bids for its mills' raw inputs (FR-245 (b)) may take what another Great Power offered last
     * turn (FR-491; still buyable if unsold, FR-748) on top of what the minors offer.
     */
    rivalSupply: boolean;
    /**
     * FR-1035 (D2, T-002 follow-up): while a rail section that joins a depot gathering food is open to an available
     * engineer and the meal is short, its trade bids keep that section's price above the upkeep reserve.
     */
    keepFoodRail: boolean;
    /**
     * FR-1274 (T2, BACKLOG T-046): FR-1012's late standing bid in every game, not only one begun with living minors: on the
     * turns its stock does not pair with steel, the standing steel bid toward a person goes last into a free hold.
     */
    lateStanding: boolean;
  }>;
  /** How it builds (railPlan.ts, FR-122, FR-456). */
  readonly build: Readonly<{
    /** At least this much new yield a turn makes a depot worth its price. */
    minDepotGain: number;
  }>;
  /**
   * FR-944: its start advantages (newGame.ts, games begun with `levelStart`), the original's way of setting a level
   * (rules 01 section 3: the levels change only starting advantages).
   */
  readonly start: LevelStart;
  /**
   * FR-1004: its start advantages in a game begun under the research rules (`researchGates`, FR-997); `start` stays the
   * one a game begun before D5 rebuilds with (sessionReplay.ts), so an old save replays unchanged.
   */
  readonly researchStart: LevelStart;
  /**
   * FR-1013 (D7): its start advantages in a game begun with living minor markets (`livingMinors`, FR-1005) and not under
   * the research rules (whose `researchStart` was measured without them); `start` stays the one a game begun before D7
   * rebuilds with, so an old save replays unchanged.
   */
  readonly livingStart: LevelStart;
  /**
   * D5 (FR-1000, FR-1001; Q-08, FR-547's value rule): how it buys inventions under the research rules
   * (scriptedTechnology.ts). Read only in a game begun under them (`researchGates`), so an older game plans as before.
   */
  readonly technology: Readonly<{
    /** It buys an invention that repays its price within this many turns, at $100 a unit a turn of what it adds. */
    paybackTurns: number;
    /** The treasury after the purchase keeps at least this much, as well as its reserves. */
    cashKept: number;
    /** Training keeps the wanted invention's price (`researchSaving`), so the purchase is not spent on experts. */
    saving: boolean;
    /**
     * Research waits for the Council: a purchase keeps the embassy it saves for (FR-542) or the grants still to give
     * before the next meeting (FR-490), and no saving for an invention is made meanwhile.
     */
    councilFirst: boolean;
  }>;
  /** How eagerly it adds workers (economy.ts, FR-486). */
  readonly workforce: Readonly<{
    /** The capacity points its run leaves idle for want of labour that call for a migrant. */
    migrantIdleCapacity: number;
    /**
     * FR-1033, FR-1034 (D2, T-012): its plan counts the labour its Power Plant adds (1 per Fuel burned, FR-686) and, with a
     * plant in service, burns the Fuel in stock its run's labour is short of.
     */
    powerPlant: boolean;
  }>;
}

/**
 * The computer before tuning 1 (FR-918, FR-943). Its garrison, diplomacy and influence rows are the rule constants
 * themselves, so the screens that quote them (FR-416's Diplomacy help) and the answers read one source.
 */
export const BEFORE_TUNING: ComputerSettings = {
  war: {
    fromTurn: SCRIPTED_WAR.fromTurn,
    strengthFactor: SCRIPTED_WAR.strengthFactor,
    minorStrengthFactor: SCRIPTED_WAR.strengthFactor,
    attackRatio: SCRIPTED_WAR.attackRatio,
    greatPowerFromTurn: SCRIPTED_WAR.greatPowerFromTurn,
    greatPowerPeaceTurns: SCRIPTED_WAR.greatPowerPeaceTurns,
    greatPowerDeclareFromTurn: 0,
    minorWarUpkeepTurns: SCRIPTED_WAR.minorWarUpkeepTurns,
    campaignFirstFromTurn: Infinity,
    keepRecruits: 0,
    keepNeededOnly: false,
    campaignSaving: false,
    generalToFront: false,
  },
  garrison: { ...SCRIPTED_GARRISON, crunchSales: false, endgameCrunchTurns: 0, guardCapital: false },
  // M17 (FR-557): one Frigate when a port is threatened, the owner's Easy rule (card Q146); D4's navy off (FR-1014 to
  // FR-1017)
  navy: { defensiveFrigates: 1, warFrigates: 0, contestFrigates: 0, repairBelowHull: 0 },
  diplomacy: SCRIPTED_DIPLOMACY,
  // D3 (FR-1024 to FR-1029): no alliance offer, no Join the Empire, every intervention plea declined (FR-742 as built)
  overtures: { threatAllianceLevel: Infinity, personAllianceLevel: Infinity, joinEmpire: false, interveneStrength: Infinity },
  influence: SCRIPTED_INFLUENCE,
  trade: {
    // FR-493 (a): two pairs, the 4 holds of FR-063
    rivalPairBid: 2,
    // FR-539: steel only; the standing lumber bid moved the both-scripted games more (wars on Testland 10 -> 21 of 24)
    rivalStandingBid: 1,
    // FR-539, card Q136 (b): turns 1 to 6 stay as they were, so M12's continent pin (turn 6) does not move
    rivalStandingFromTurn: 7,
    // D2 (FR-1031, FR-1032, FR-1035): the trade between Great Powers and the food rail as before D2
    surplusOffers: false,
    rivalSupply: false,
    keepFoodRail: false,
    // T2 (FR-1274): the late standing bid only with living minors (FR-1012), as before T2
    lateStanding: false,
  },
  build: { minDepotGain: 2 },
  start: { minorRelations: 0, cash: 0 },
  researchStart: { minorRelations: 0, cash: 0 },
  livingStart: { minorRelations: 0, cash: 0 },
  // FR-1001: the yardstick's buyer (a person's nation the script plans, FR-943; the sims' humans): it saves for the
  // invention it wants and lets the Council's money come first
  technology: { paybackTurns: 10, cashKept: 1000, saving: true, councilFirst: true },
  // D2 (FR-1033, FR-1034): the plant's labour left out of the plan, as before D2
  workforce: { migrantIdleCapacity: 4, powerPlant: false },
};

/**
 * D2 (FR-1031 to FR-1035; BACKLOG T-009, T-012, T-002): the computer's economy and trade on every level: it offers its
 * surplus to a Great Power that asked for it and buys a Great Power's offered raw inputs, keeps the price of a food rail
 * from its bids, and counts and fuels a Power Plant. Measured in docs/journal/task-D2.md.
 */
const D2_TRADE: Pick<ComputerSettings["trade"], "surplusOffers" | "rivalSupply" | "keepFoodRail"> = {
  surplusOffers: true, rivalSupply: true, keepFoodRail: true,
};
const D2_WORKFORCE: ComputerSettings["workforce"] = { ...BEFORE_TUNING.workforce, powerPlant: true };

/**
 * FR-1001 (D5): the computer's buyer on Normal and Hard: an invention that repays its price within 10 turns, bought from
 * the cash above the larger of its reserves and $1,000. It saves nothing for it (`saving`), and keeps only the first embassy and the
 * campaign's recruit from it (`councilFirst` off: not the grants). Measured on the app's land under the research rules
 * against the yardstick's buyer (`BEFORE_TUNING`): saving for the invention cost Normal's computer 3 Councils (diplomat
 * wins 13 -> 16 of 24); saving and keeping the grants from it as well, every Council (24 of 24; docs/journal/task-D5.md).
 */
const COMPUTER_RESEARCH: ComputerSettings["technology"] = { paybackTurns: 10, cashKept: 1000, saving: false, councilFirst: false };

/**
 * Normal (tuning 2, FR-985 to FR-991, FR-993; BACKLOG T-023): measured on the app's land (edition 5, FR-992) the
 * diplomat wins 13 of 24 (was 16 untuned), every floor holding. Its campaign on a minor declares at 1.5 times the
 * minor's defence (FR-989) and, from turn 18, leaves nothing for the embassy (FR-985); its army gathers at a Great
 * Power's border from turn 20 as before and declares from turn 30 (FR-990), so an idle human's war costs it 10 turns'
 * upkeep, not 20; training keeps one recruit for that war (FR-986), only the workers its short campaign still misses
 * (FR-991; off since T5, FR-1294) and the next recruit's cash (FR-988); it recruits above $2,000 (FR-946's Hard floor) and, in its last 16
 * turns (17 since T5), sells its way out of a cash crunch (FR-987). Full crunch sales (Easy's, Hard's) and an earlier campaign were
 * measured and not built (docs/journal/task-tuning-2.md).
 */
const NORMAL: ComputerSettings = {
  ...BEFORE_TUNING,
  war: {
    ...BEFORE_TUNING.war, minorStrengthFactor: 1.5, greatPowerDeclareFromTurn: 30, campaignFirstFromTurn: 18, keepRecruits: 1,
    // T5 (FR-1294; BACKLOG T-053): in the 41-turn game with the original Council and courting for its meeting (FR-1293)
    // the diplomat won 9 of 24; training keeps every worker its army wants again (FR-991 off): 11 of 24. A recruiting
    // floor above FR-1275's $1,500 reached 11 to 13 of 24 from $1,700 but let the idle game's army capture a
    // province on the last turn (M13's FR-489); fewer recruits kept broke FR-488
    keepNeededOnly: false, campaignSaving: true, generalToFront: true,
  },
  // T2 (FR-1275; BACKLOG T-046): with deals at this turn's price (FR-1125) the diplomat kept more regiments and won 17 of 24;
  // its campaign recruits above $1,500 (was $2,000): 12 of 24. T5 (FR-1294): the crunch sales start on turn 25 of the
  // 41-turn game as of the 40-turn one (17 turns before the end, was 16): with 16 an idle random-map game (FR-597, large
  // seed 2) lost 3 regiments for want of pay on turn 26; the diplomat's 11 of 24 unchanged
  garrison: { ...BEFORE_TUNING.garrison, treasuryFloor: 1500, endgameCrunchTurns: 17, guardCapital: true },
  // D4 (FR-1014, FR-1015, FR-1017): a war fleet of 1 at war while its army wants no arms, up to 2 against a squadron
  // on its approach, a worn blockader home below half its hull: the diplomat still wins 13 of 24
  navy: { ...BEFORE_TUNING.navy, warFrigates: 1, contestFrigates: 2, repairBelowHull: 0.5 },
  // D3 (FR-1024 to FR-1029): an alliance against a common threat from level 4 (the Great Powers' start), Join the
  // Empire at dark green, an intervention when as strong as the aggressor
  overtures: { threatAllianceLevel: 4, personAllianceLevel: 4, joinEmpire: true, interveneStrength: 1 },
  technology: COMPUTER_RESEARCH,
  // T2 (FR-1274): the late standing steel bid in every game, so the Board's Steel row (FR-539) does not hang on the stock
  trade: { ...BEFORE_TUNING.trade, ...D2_TRADE, lateStanding: true },
  workforce: D2_WORKFORCE,
};

/**
 * Easy (FR-921; tuning 1, FR-940: it also sells its way out of a cash crunch, which brings the diplomat's wins from 24
 * to the owner's 20 of 24 on the app's land and its no-pay disbands to 0): its campaign on a minor starts 2 turns later,
 * it turns on another Great Power 5 turns later and 2 turns later again after a peace, attacks a province only at 1.75
 * times the defence, recruits only above a $250 higher floor, accepts an alliance one level lower and peace 2 turns
 * sooner, and offers peace again 2 turns sooner.
 */
const EASY: ComputerSettings = {
  ...BEFORE_TUNING,
  war: { ...BEFORE_TUNING.war, fromTurn: 12, attackRatio: 1.75, greatPowerFromTurn: 25, greatPowerPeaceTurns: 12, generalToFront: true },
  // T5 (BACKLOG T-053): in the 41-turn game with the original Council and courting for its meeting (FR-1293) the diplomat
  // wins 21 of 24 with this row unchanged
  garrison: { ...BEFORE_TUNING.garrison, treasuryFloor: 2750, crunchSales: true, guardCapital: true },
  // D4 (FR-1021): no war fleet (with Normal's the diplomat won 21 of 24, was 20); a worn blockader comes home
  navy: { ...BEFORE_TUNING.navy, repairBelowHull: 0.5 },
  diplomacy: { ...BEFORE_TUNING.diplomacy, allianceLevel: 5, peaceAfterTurns: 4, offerAgainTurns: 4 },
  // FR-1001 (D5): under the research rules it buys only an invention that repays within 8 turns, down to its reserves:
  // the diplomat wins 19 of 24 (22 with Normal's buyer; owner: about 20)
  technology: { ...COMPUTER_RESEARCH, paybackTurns: 8, cashKept: 0 },
  // T2 (FR-1276; BACKLOG T-046): with deals at this turn's price (FR-1125) the diplomat won 22 of 24; it courts a minor
  // where the rival leads by up to 5 points (FR-941): 20 of 24
  influence: { ...BEFORE_TUNING.influence, rivalLead: 5 },
  // FR-1013 (D7): with living minors the diplomat's trade grows with its partners and won 23 of 24 Councils; 4 more
  // relation points with every minor: 19 of 24 (3 points: 23, 5 points: 15; owner: about 20)
  livingStart: { minorRelations: 4, cash: 0 },
  // FR-1094 (roadmap H2, owner's card Q-23 "Both", 2026-12-10): it asks a person for an alliance against a common threat
  // as Normal does (level 4), but allies with no other computer, so the measured games between computers stay as tuned
  overtures: { ...BEFORE_TUNING.overtures, personAllianceLevel: 4 },
  trade: { ...BEFORE_TUNING.trade, ...D2_TRADE },
  workforce: D2_WORKFORCE,
};

/**
 * Hard (FR-922; tuning 1: FR-940 to FR-942, FR-944, FR-946 to FR-948, BACKLOG T-020, T-022): it may turn on another
 * Great Power from turn 16 and 2 turns sooner after a peace, funds two Frigates for a threatened port, wants one level
 * more for an alliance, holds out 2 turns longer before peace and offers it 2 turns later. It never declares below
 * twice the defence, so the human's border warning comes first (FR-495, FR-538). Its campaign starts on Normal's turn:
 * D1 measured an earlier one (turn 8 or 9), and more grant turns (5), weaker or unsound (T-020). Tuning 1 lowers its
 * recruit floor to $2,000 (FR-946; D1 measured that floor alone, without the crunch sales, weaker or unsound), contests
 * the Council (FR-941, FR-942, FR-947, FR-948) and begins with 12 more relation points with every minor (FR-944): on
 * the app's game the diplomat wins 6 of 24 (was 16 before tuning 1).
 */
const HARD: ComputerSettings = {
  ...BEFORE_TUNING,
  war: { ...BEFORE_TUNING.war, greatPowerFromTurn: 16, greatPowerPeaceTurns: 8, generalToFront: true },
  // Tuning 1: sells its way out of a cash crunch (FR-940); recruits above $2,000 (FR-946). T2 (FR-1275; BACKLOG T-046):
  // with deals at this turn's price (FR-1125) the diplomat won 9 of 24; above $1,500: 5 of 24
  garrison: { ...BEFORE_TUNING.garrison, treasuryFloor: 1500, crunchSales: true, guardCapital: true },
  // D4 (FR-1014, FR-1015, FR-1017): a war fleet of 1 at war while its army wants no arms, up to 3 against a squadron
  // on its approach: the diplomat wins 5 of 24 (was 6; docs/journal/task-D4.md)
  navy: { defensiveFrigates: 2, warFrigates: 1, contestFrigates: 3, repairBelowHull: 0.5 },
  diplomacy: { ...BEFORE_TUNING.diplomacy, allianceLevel: 7, peaceAfterTurns: 8, offerAgainTurns: 8 },
  // D3 (FR-1024 to FR-1029): allies more readily than Normal (from level 3), Join the Empire, an intervention when as strong
  overtures: { threatAllianceLevel: 3, personAllianceLevel: 3, joinEmpire: true, interveneStrength: 1 },
  // FR-941, FR-942: contests the Council: courts a minor where the rival leads by up to 15 points (from 25), outbids it
  // by 3, may hold three embassies and pushes for the last meeting from 14 turns before it (grants up to $10,000).
  // T5 (FR-1295; BACKLOG T-053): in the 41-turn game with the original Council and courting for its meeting (FR-1293) the
  // diplomat won 9 of 24; the push from 18 turns before the last meeting (turn 23 of 41): 6 of 24 (16: 8, 19 and 20: 6,
  // 22: 7, 24: 10)
  influence: {
    ...BEFORE_TUNING.influence, fromPoints: 25, rivalLead: 15, outbid: 3, embassies: 3, finalTurns: 18, finalGrant: 10000,
  },
  // FR-944 (rules 01 section 3: Hard gives the computer the human's Introductory advantages, better minor relations)
  start: { minorRelations: 12, cash: 0 },
  // FR-1004 (D5): under the research rules the human's trade with the minors grows slower (its levels wait for their
  // inventions), so 12 points won nearly every Council (diplomat 0 to 2 of 24); 8 points: 6 of 24 (owner: about 5)
  researchStart: { minorRelations: 8, cash: 0 },
  // FR-1013 (D7): with living minors the diplomat's trade with the minors grows, and 12 points left it 8 of 24 Councils;
  // 17 points: 7 of 24 (15: 9, 16 to 18: 7, 19: 3, 20: 0; owner: about 5)
  livingStart: { minorRelations: 17, cash: 0 },
  technology: COMPUTER_RESEARCH,
  trade: { ...BEFORE_TUNING.trade, ...D2_TRADE },
  workforce: D2_WORKFORCE,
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
 *
 * FR-943: with `nationId`, a nation a person plays (controller not "scripted") whose orders the script plans (the sims'
 * scripted humans, tests/engine/sim/humans.ts) reads `BEFORE_TUNING` on every level, so tuning a level's computer never
 * moves the yardstick it is measured against.
 */
export function computerSettings(
  state: Pick<GameState, "difficulty"> & { readonly nations?: GameState["nations"] },
  nationId?: NationId,
): ComputerSettings {
  const controller = nationId === undefined ? undefined : state.nations?.find((n) => n.id === nationId)?.controller;
  if (controller !== undefined && controller !== "scripted") return BEFORE_TUNING;
  const level = state.difficulty;
  return level !== undefined && Object.hasOwn(COMPUTER_SETTINGS, level) ? COMPUTER_SETTINGS[level] : NORMAL;
}

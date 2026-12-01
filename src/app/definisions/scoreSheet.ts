import type { Difficulty } from "@/types/GameState";

/**
 * FR-723 (rules 01 §5, gaps A7, H13): the weights of the original-style score sheet. The original's nine categories are
 * known from one screen (Labor 300, Transport 474, Industry 236, Provinces 330, Year 200, Military 807, Navy 498,
 * Diplomatic Relations 216, Merchant Marine 430; subtotal 3,491, difficulty x2, total 6,982); its weights are not.
 * Every number here is inferred [?]: 10 points per unit of each measure, larger units for provinces and years so the
 * categories sit in the same hundreds. The sheet only shows points: the winner and the ranking stay FR-067's score.
 */
export const SCORE_SHEET = {
  perLabour: 10,
  perFreightCar: 10,
  /** Each active depot or port of the nation's rail network. */
  perHub: 10,
  perCapacity: 10,
  perProvince: 50,
  /** Each whole year left before the turn limit when the game ended early (Council or conquest); none at the limit. */
  perYearLeft: 50,
  /** floor(10 x military strength (FR-174)). */
  perStrength: 10,
  /** Each Armament a warship costs (Frigate 2, Ship-of-the-Line 5). */
  perWarshipArmament: 10,
  /** Each relation level with an independent Minor Nation. */
  perRelationLevel: 10,
  perHold: 10,
} as const;

/** [?] The original shows "Difficulty x2" once; the other levels are inferred, harder is worth more. Demo counts as Normal. */
export const DIFFICULTY_MULTIPLIER: Record<Difficulty, number> = {
  introductory: 0.5,
  easy: 0.75,
  normal: 1,
  hard: 1.5,
  nighOnImpossible: 2,
  demo: 1,
};

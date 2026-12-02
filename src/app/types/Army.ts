// Armies (FR-204, decision Q33): the one home for land forces is `state.armies`, at most one army per country per
// province. Regiments that arrive in a province join their owner's army there; an army left without regiments is
// removed, so no merge order is needed.
import type { ArmyId, CountryId, ProvinceId, RegimentId } from "./Common";
import type { RegimentType } from "./Unit";

export interface Regiment {
  /** "regiment-<n>", n counting every regiment ever raised in the game: a higher id is a newer regiment (FR-202). */
  id: RegimentId;
  type: RegimentType;
  /** An ordinal per owner and type in creation order: "1st Regulars", "11th Minutemen" (FR-204). */
  name: string;
  /** 0..100. */
  health: number;
  /** The turn it last marched (FR-206); it does not heal on that turn (FR-208). Absent until it first moves. */
  movedOnTurn?: number;
  /** The turn it last fought a battle (FR-221); it does not heal on that turn (FR-208). Absent until it first fights. */
  foughtOnTurn?: number;
  /** FR-713: battles it survived on the winning and on the losing side; absent until the first. */
  victories?: number;
  defeats?: number;
  /** FR-713: medals 1 to 4 (one per 3 victories or 5 defeats); absent with none. Kept through an upgrade. */
  medals?: number;
  /**
   * FR-717 (owner 2026-12-02): "defend" keeps it on guard in its province: it cannot be selected, marched or disbanded
   * until it is made active again (`setStance`), and the Defense Minister's deployment leaves it. Absent: active, so a
   * new regiment, every computer player's and every older save's are active.
   */
  stance?: "defend";
}

/**
 * FR-714: a General, the reward for a growing army (rules 08 section 3). He stays in a province the nation holds and
 * commands its army there: its regiments, and those attacking from there, fight with one more medal (at most 4).
 */
export interface General {
  /** "general-<nationId>-<n>", n counting the nation's Generals in award order. */
  id: string;
  /** "1st General", "2nd General". */
  name: string;
  provinceId: ProvinceId;
}

export interface Army {
  /** "army-<ownerId>-<provinceId>": one army per country per province. */
  id: ArmyId;
  /** A Great Power or a minor nation. */
  ownerId: CountryId;
  provinceId: ProvinceId;
  /** In creation order (lowest id first); never empty. */
  regiments: Regiment[];
}
export interface TroopOutcome {
  stayed: number;
  relocated: number;
  lost: number;
}

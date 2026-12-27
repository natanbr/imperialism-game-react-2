// FR-1092 (owner 2026-12-10, roadmap H5: "next army should be next unit (add the image of the next unit in the button)"):
// the units "Next unit" cycles through, armies (FR-719's groups) then squadrons, and the one a click selects next.
// No React, no store: NextArmyButton.tsx reads it and selects; the engine is unchanged.
import { findRegiment } from "@/engine";
import { pendingFleetMission } from "@/engine/navy/fleets";
import type { GameState } from "@/types/GameState";
import { regimentArt } from "../art/inkArt";
import { squadronMarks } from "../navy/squadronView";
import { fleetName } from "../navy/fleetOnMap";
import { nextArmyGroup, type ArmyGroup } from "./armyView";

export type NextUnit =
  | { kind: "army"; group: ArmyGroup; name: string; art: string }
  | { kind: "squadron"; fleetId: string; name: string; art: string; tileId: string };

/** What is selected now: an army group's province or a squadron. */
export interface UnitCursor {
  provinceId?: string;
  fleetId?: string;
}

/**
 * Our squadrons with ships that have no orders this turn: not under way (FR-784) and no fleet mission sent this turn
 * (FR-891), in the state's order, each with its map mark's picture and tile (FR-697).
 */
export function idleSquadrons(state: GameState, nationId: string): Extract<NextUnit, { kind: "squadron" }>[] {
  const pending = pendingFleetMission(state, nationId);
  const marks = squadronMarks(state, nationId);
  return state.fleets.flatMap((fleet) => {
    if (fleet.ownerNationId !== nationId || fleet.ships.length === 0 || fleet.voyage || pending?.fleetId === fleet.id) return [];
    const mark = marks.find((m) => m.fleetId === fleet.id);
    if (!mark) return [];
    return [{ kind: "squadron" as const, fleetId: fleet.id, name: fleetName(state, fleet), art: mark.art, tileId: mark.tileId }];
  });
}

export const armyUnit = (state: GameState, group: ArmyGroup): NextUnit => {
  const first = findRegiment(state, group.regimentIds[0]);
  return { kind: "army", group, name: group.provinceName, art: regimentArt(first?.regiment.type ?? "regulars") };
};

/**
 * FR-1092: the unit after the cursor: the armies in province order (FR-719), then the idle squadrons; after the last
 * squadron, the first army again. Nothing selected starts with the first army (or the first squadron when no army is free).
 */
export function nextUnit(state: GameState, nationId: string, cursor: UnitCursor = {}): NextUnit | undefined {
  const squadrons = idleSquadrons(state, nationId);
  const firstArmy = nextArmyGroup(state, nationId);
  if (cursor.fleetId) {
    const at = squadrons.findIndex((s) => s.fleetId === cursor.fleetId);
    const after = squadrons[at + 1];
    if (at >= 0 && after) return after;
    return firstArmy ? armyUnit(state, firstArmy) : squadrons[0];
  }
  if (cursor.provinceId) {
    const army = nextArmyGroup(state, nationId, cursor.provinceId);
    // nextArmyGroup wraps; past the last army the squadrons come first
    const order = (id: string) => state.provinces.findIndex((p) => p.id === id);
    if (army && order(army.provinceId) > order(cursor.provinceId)) return armyUnit(state, army);
    return squadrons[0] ?? (army && armyUnit(state, army));
  }
  return firstArmy ? armyUnit(state, firstArmy) : squadrons[0];
}

/** FR-1092: the map's line once "Next unit" selected a squadron. */
export const squadronSelectedText = (name: string): string =>
  `${name} selected. Click a coast or the sea to send it; Next unit for the next, Escape to drop it.`;

/** FR-1092: nothing left without orders. */
export const NO_UNIT_TEXT = "Every army and squadron of ours has its orders this turn.";

/** FR-1215: F6 with no free army. */
export const NO_ARMY_TEXT = "Every army of ours has its orders this turn.";

/** FR-1215: F7 with no idle squadron. */
export const NO_SQUADRON_TEXT = "Every squadron of ours has its orders this turn.";

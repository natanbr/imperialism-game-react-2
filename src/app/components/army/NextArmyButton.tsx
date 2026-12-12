"use client";
import React from "react";
import { useGameStore } from "@/store/rootStore";
import { InkPicture } from "../art/ArtPicture";
import { cameraOnTileId } from "../camera";
import { groupSelectedText, nextArmyGroup } from "./armyView";
import { armyUnit, idleSquadrons, nextUnit, NO_ARMY_TEXT, NO_SQUADRON_TEXT, NO_UNIT_TEXT, squadronSelectedText, type NextUnit, type UnitCursor } from "./nextUnit";
import styles from "./Army.module.css";
import type { GameState } from "@/types/GameState";
import { asideOf } from "../nextCivilian";
import { armyKey } from "@/store/controls/unitOrdersSlice";

const cursorOf = (s: { armySelection: { provinceId: string } | null; fleetSelection: string | null }): UnitCursor =>
  s.fleetSelection ? { fleetId: s.fleetSelection } : s.armySelection ? { provinceId: s.armySelection.provinceId } : {};

/**
 * FR-719, FR-1092 (owner 2026-12-10: "next army should be next unit"): selects the next unit that has no orders yet: an
 * army's free active regiments as one group (FR-719: the army selection, its marker ringed), or an idle squadron (FR-890:
 * the squadron selection, then a coast click sends it). The map centres on it and its line says what to click. No order.
 */
export function selectNextArmy(): void {
  const state = useGameStore.getState();
  selectUnit(nextUnitNotAside(state.game, state.activeNationId, cursorOf(state), asideOf(state)), NO_UNIT_TEXT);
}

/** FR-1302, FR-1303: `nextUnit`, passing over the armies and squadrons put to sleep or given no orders this turn. */
export function nextUnitNotAside(game: GameState, nationId: string, cursor: UnitCursor, aside: ReadonlySet<string>): NextUnit | undefined {
  let at = cursor;
  const seen = new Set<string>();
  for (;;) {
    const unit = nextUnit(game, nationId, at);
    if (!unit) return undefined;
    const key = unit.kind === "army" ? armyKey(unit.group.provinceId) : unit.fleetId;
    if (!aside.has(key)) return unit;
    if (seen.has(key)) return undefined;
    seen.add(key);
    at = unit.kind === "army" ? { provinceId: unit.group.provinceId } : { fleetId: unit.fleetId };
  }
}

/**
 * FR-1215 (J12, OC-32): F6 cycles only the armies, F7 only the idle squadrons, as the original's F6 and F7 select armies
 * and ships; the selection, centring and map line as "Next unit".
 */
export function selectNextOfKind(kind: "army" | "squadron"): void {
  const state = useGameStore.getState();
  const { game, activeNationId } = state;
  // FR-1303: like Next unit, F6 and F7 pass over the units put aside (No orders this turn, Sleep)
  const aside = asideOf(state);
  if (kind === "army") {
    let cursor = state.armySelection?.provinceId ?? state.hudArmyProvinceId ?? undefined;
    const seen = new Set<string>();
    for (;;) {
      const group = nextArmyGroup(game, activeNationId, cursor);
      if (!group || !aside.has(armyKey(group.provinceId))) {
        selectUnit(group && armyUnit(game, group), NO_ARMY_TEXT);
        return;
      }
      if (seen.has(group.provinceId)) {
        selectUnit(undefined, NO_ARMY_TEXT);
        return;
      }
      seen.add(group.provinceId);
      cursor = group.provinceId;
    }
  }
  const squadrons = idleSquadrons(game, activeNationId).filter((s) => !aside.has(s.fleetId));
  const at = squadrons.findIndex((s) => s.fleetId === state.fleetSelection);
  selectUnit(squadrons[(at + 1) % Math.max(1, squadrons.length)], NO_SQUADRON_TEXT);
}

function selectUnit(unit: NextUnit | undefined, noneText: string): void {
  const { game, selectRegiments, selectWorker, selectFleet, moveCamera, showMapStatus } = useGameStore.getState();
  if (!unit) {
    showMapStatus(noneText);
    return;
  }
  selectWorker(undefined);
  if (unit.kind === "army") {
    selectRegiments(unit.group.provinceId, unit.group.regimentIds);
    const camera = cameraOnTileId(game, unit.group.seatTileId);
    if (camera) moveCamera(camera.x, camera.y);
    showMapStatus(groupSelectedText(unit.group));
  } else {
    selectFleet(unit.fleetId);
    const camera = cameraOnTileId(game, unit.tileId);
    if (camera) moveCamera(camera.x, camera.y);
    showMapStatus(squadronSelectedText(unit.name));
  }
}

/** FR-719, FR-1092: "Next unit" with the next unit's picture; FR-1301: in the HUD's Orders when nothing is selected. */
export const NextArmyButton: React.FC<{ className?: string }> = ({ className }) => {
  const game = useGameStore((s) => s.game);
  const activeNationId = useGameStore((s) => s.activeNationId);
  const armySelection = useGameStore((s) => s.armySelection);
  const fleetSelection = useGameStore((s) => s.fleetSelection);
  const skippedUnitIds = useGameStore((s) => s.skippedUnitIds);
  const sleepingUnitIds = useGameStore((s) => s.sleepingUnitIds);
  const unit = nextUnitNotAside(game, activeNationId, cursorOf({ armySelection, fleetSelection }), asideOf({ skippedUnitIds, sleepingUnitIds }));
  const tip = unit ? `Select the next unit with no orders yet: ${unit.name}` : NO_UNIT_TEXT;
  return (
    <button type="button" className={className ?? styles.nextArmyButton} title={tip} onClick={selectNextArmy} data-edge-scroll="" data-testid="next-unit">
      {unit && <InkPicture src={unit.art} alt="" size={32} className={styles.nextUnitPicture} data-unit={unit.kind} />}
      Next unit
    </button>
  );
};

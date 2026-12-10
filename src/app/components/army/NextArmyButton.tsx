"use client";
import React from "react";
import { useGameStore } from "@/store/rootStore";
import { InkPicture } from "../art/ArtPicture";
import { cameraOnTileId } from "../camera";
import { groupSelectedText } from "./armyView";
import { nextUnit, NO_UNIT_TEXT, squadronSelectedText, type UnitCursor } from "./nextUnit";
import styles from "./Army.module.css";

const cursorOf = (s: { armySelection: { provinceId: string } | null; fleetSelection: string | null }): UnitCursor =>
  s.fleetSelection ? { fleetId: s.fleetSelection } : s.armySelection ? { provinceId: s.armySelection.provinceId } : {};

/**
 * FR-719, FR-1092 (owner 2026-12-10: "next army should be next unit"): selects the next unit that has no orders yet: an
 * army's free active regiments as one group (FR-719: the army selection, its marker ringed), or an idle squadron (FR-890:
 * the squadron selection, then a coast click sends it). The map centres on it and its line says what to click. No order.
 */
export function selectNextArmy(): void {
  const state = useGameStore.getState();
  const { game, activeNationId, selectRegiments, selectWorker, selectFleet, moveCamera, showMapStatus } = state;
  const unit = nextUnit(game, activeNationId, cursorOf(state));
  if (!unit) {
    showMapStatus(NO_UNIT_TEXT);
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

/** FR-719, FR-1092: "Next unit" over the map's bottom left, above the City button (FR-726), with the next unit's picture. */
export const NextArmyButton: React.FC = () => {
  const game = useGameStore((s) => s.game);
  const activeNationId = useGameStore((s) => s.activeNationId);
  const armySelection = useGameStore((s) => s.armySelection);
  const fleetSelection = useGameStore((s) => s.fleetSelection);
  const unit = nextUnit(game, activeNationId, cursorOf({ armySelection, fleetSelection }));
  const tip = unit ? `Select the next unit with no orders yet: ${unit.name}` : NO_UNIT_TEXT;
  return (
    <button type="button" className={styles.nextArmyButton} title={tip} onClick={selectNextArmy} data-edge-scroll="" data-testid="next-unit">
      {unit && <InkPicture src={unit.art} alt="" size={32} className={styles.nextUnitPicture} data-unit={unit.kind} />}
      Next unit
    </button>
  );
};

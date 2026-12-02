"use client";
import React from "react";
import { useGameStore } from "@/store/rootStore";
import { cameraOnTileId } from "../camera";
import { groupSelectedText, nextArmyGroup, NO_ARMY_TEXT } from "./armyView";
import styles from "./Army.module.css";

/**
 * FR-719 (owner 2026-12-02: "when clicking on 'next' to select the next available unit, they will also show as a group"):
 * selects the free active regiments of the next province that has some (after the selected one, wrapping round), as one
 * group: the army selection (FR-230), its marker ringed, the map centred on it and the map's line saying what to click.
 * Then a click on the map sends the whole group (FR-770). No order of its own.
 */
export function selectNextArmy(): void {
  const { game, activeNationId, armySelection, selectRegiments, selectWorker, moveCamera, showMapStatus } = useGameStore.getState();
  const group = nextArmyGroup(game, activeNationId, armySelection?.provinceId);
  if (!group) {
    showMapStatus(NO_ARMY_TEXT);
    return;
  }
  selectWorker(undefined);
  selectRegiments(group.provinceId, group.regimentIds);
  const camera = cameraOnTileId(game, group.seatTileId);
  if (camera) moveCamera(camera.x, camera.y);
  showMapStatus(groupSelectedText(group));
}

/** FR-719: "Next army" over the map's bottom left, above the City button (FR-726). */
export const NextArmyButton: React.FC = () => (
  <button type="button" className={styles.nextArmyButton} title="Select the next army that has no orders yet, as a group" onClick={selectNextArmy}
    data-edge-scroll="">
    Next army
  </button>
);

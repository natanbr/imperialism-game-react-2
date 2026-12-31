"use client";
import { sendShips } from "../navy/sendShips";
import React, { useId, useMemo, useState } from "react";
import { useGameStore } from "@/store/rootStore";
import { MilitaryMap } from "../diplomacy/MilitaryMap";
import { militaryMapView } from "../diplomacy/militaryMapView";
import { tacticalClick, tacticalLines, tacticalStatusText, tacticalTargets } from "./tacticalMap";
import styles from "./TacticalMap.module.css";

/**
 * FR-1117, FR-1205 to FR-1208 (roadmap J16, owner 2026-12-11) and FR-1222 to FR-1225 (roadmap I5, owner 2026-12-10: the
 * province map "in the main map for easier 'army' maneuvers without the distracting details"): the tactical map, a layer
 * of the main map drawn in place of the terrain while the "Tactical map" switch is on. It is the Diplomacy screen's
 * Military map of the whole world (FR-1104 to FR-1106), reused with click-to-order: our squadron and a province with free
 * regiments of ours are selected, then a province's click sends them with the main map's own Orders. The selection is the
 * main map's, so it stays when the terrain comes back. A status line says what is selected and what the last click did;
 * a refused province is "not allowed" and its click does nothing (FR-1224, K1).
 */
export function TacticalLayer() {
  const statusId = useId();
  const game = useGameStore((s) => s.game);
  const nationId = useGameStore((s) => s.activeNationId);
  const army = useGameStore((s) => s.armySelection);
  const fleetId = useGameStore((s) => s.fleetSelection);
  const [note, setNote] = useState<string | undefined>(undefined);

  const view = useMemo(() => militaryMapView(game, nationId), [game, nationId]);
  const targets = useMemo(() => tacticalTargets(game, nationId, { army, fleetId }), [game, nationId, army, fleetId]);
  const lines = useMemo(() => tacticalLines(game, nationId, view), [game, nationId, view]);
  // A selection changed elsewhere (Next unit, Escape, the terrain) replaces the last click's words
  const [noteFor, setNoteFor] = useState({ army, fleetId });
  if (noteFor.army !== army || noteFor.fleetId !== fleetId) {
    setNoteFor({ army, fleetId });
    if (note !== undefined && (army || fleetId)) setNote(undefined);
  }
  const status = note ?? tacticalStatusText(game, nationId, { army, fleetId });

  const clickProvince = (provinceId: string) => {
    const s = useGameStore.getState();
    const result = tacticalClick(s.game, s.activeNationId, { army: s.armySelection, fleetId: s.fleetSelection }, provinceId);
    switch (result.kind) {
      case "select-army":
        s.selectWorker(undefined);
        s.selectRegiments(result.provinceId, result.regimentIds);
        setNote(undefined);
        return;
      case "drop":
        s.clearArmySelection();
        s.selectFleet(null);
        setNote(undefined);
        return;
      case "order":
        if (!sendShips(result.order)) return;
        s.clearArmySelection();
        s.selectFleet(null);
        setNote(result.text);
        return;
      case "attack":
        // FR-1223: the Attack screen opens over the layer, which stays
        s.openAttack(result.plan);
        return;
      case "nothing":
        if (result.text) setNote(result.text);
        return;
    }
  };
  const selectShip = (id: string) => {
    const s = useGameStore.getState();
    s.selectFleet(s.fleetSelection === id ? null : id);
    setNote(undefined);
  };

  return (
    <section className={styles.layer} aria-label="Tactical map" aria-describedby={statusId} data-testid="tactical-layer" data-edge-scroll="">
      <p id={statusId} role="status" className={styles.status} data-testid="tactical-status">
        {status}
      </p>
      <div className={styles.map}>
        <MilitaryMap view={view} select={clickProvince} tactical={{ targets, armyProvince: army?.provinceId, fleetId, selectShip, lines }} />
      </div>
      <p className={styles.note}>
        At each province our regiments stand on the left, the others&apos; we know of on the right; our squadrons are
        ringed in gold. Lines are this turn&apos;s moves. &quot;Tactical map&quot; again shows the terrain.
      </p>
    </section>
  );
}

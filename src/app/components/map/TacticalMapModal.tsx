"use client";
import React, { useId, useMemo, useState } from "react";
import { useGameStore } from "@/store/rootStore";
import { MilitaryMap } from "../diplomacy/MilitaryMap";
import { militaryMapView } from "../diplomacy/militaryMapView";
import { Modal } from "../Modal";
import { tacticalClick, tacticalLines, tacticalStatusText, tacticalTargets } from "./tacticalMap";
import styles from "./TacticalMap.module.css";

/**
 * FR-1117, FR-1205 to FR-1208 (roadmap J16, owner 2026-12-11): the tactical map. The Diplomacy screen's Military map of the
 * whole world (FR-1104 to FR-1106), reused with click-to-order: our squadron and a province with free regiments of ours are
 * selected, then a province's click sends them with the main map's own Orders. The selection is the main map's, so it stays
 * when the dialog closes (×, Escape, the backdrop). A status line says what is selected and what the last click did.
 */
function TacticalMapDialog() {
  const titleId = useId();
  const statusId = useId();
  const game = useGameStore((s) => s.game);
  const nationId = useGameStore((s) => s.activeNationId);
  const army = useGameStore((s) => s.armySelection);
  const fleetId = useGameStore((s) => s.fleetSelection);
  const close = useGameStore((s) => s.closeTacticalMap);
  const [note, setNote] = useState<string | undefined>(undefined);

  const view = useMemo(() => militaryMapView(game, nationId), [game, nationId]);
  const targets = useMemo(() => tacticalTargets(game, nationId, { army, fleetId }), [game, nationId, army, fleetId]);
  const lines = useMemo(() => tacticalLines(game, nationId, view), [game, nationId, view]);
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
        if (!s.submitOrder(result.order).ok) return;
        s.clearArmySelection();
        s.selectFleet(null);
        setNote(result.text);
        // The main map's line says it too, once the dialog closes
        s.showMapStatus(result.text);
        return;
      case "attack":
        // FR-1206: one dialog at a time: the Attack screen takes the tactical map's place
        s.closeTacticalMap();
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
    <Modal titleId={titleId} describedBy={statusId} onClose={close} overlayClassName={styles.overlay} className={styles.dialog}>
      <header className={styles.header}>
        <h2 id={titleId} className={styles.title}>Tactical map</h2>
        <button type="button" className={styles.close} onClick={close} aria-label="Close the tactical map" title="Close (Escape)">
          <span aria-hidden="true">×</span>
        </button>
      </header>
      <p id={statusId} role="status" className={styles.status} data-testid="tactical-status">
        {status}
      </p>
      <div className={styles.map}>
        <MilitaryMap
          view={view}
          select={clickProvince}
          tactical={{ targets, armyProvince: army?.provinceId, fleetId, selectShip, lines }}
        />
      </div>
      <p className={styles.note}>
        At each province our regiments stand on the left, the others&apos; we know of on the right; our squadrons are
        ringed in gold. Lines are this turn&apos;s moves.
      </p>
    </Modal>
  );
}

/** FR-1205: mounted on the page; drawn while the store has it open. */
export const TacticalMapModal: React.FC = () => {
  const isOpen = useGameStore((s) => s.isTacticalMapOpen);
  return isOpen ? <TacticalMapDialog /> : null;
};

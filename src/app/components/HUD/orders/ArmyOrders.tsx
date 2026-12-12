import React, { useMemo, useState } from "react";
import { useGameStore } from "@/store/rootStore";
import { armyKey } from "@/store/controls/unitOrdersSlice";
import { RegimentPicture, UiIcon } from "../../art/ArtPicture";
import { campArt } from "../../art/inkArt";
import { activeGroupIds, armyView, disbandControl, disbandQuestion, stanceControl } from "../../army/armyView";
import { selectedForceText } from "../../army/moveChoice";
import { MAP_PICK_TEXT } from "../../ArmyModal";
import { selectNextArmy } from "../../army/NextArmyButton";
import { HudAction, HudActions } from "./HudAction";
import { QuestionCard, type UnitQuestion } from "./QuestionCard";
import styles from "./Orders.module.css";

/**
 * FR-1305 (owner 2026-12-11: "army in .. should show in the hud not a popup ... after clicking on the details action"):
 * a click on our army marker shows the army here, its free active regiments picked (FR-718's group). Pick regiments by
 * their pictures; then a click on the map sends them (FR-770). Next unit, Choose on map, Set to defend, Disband, No orders
 * this turn, Sleep and Details (the Army screen, FR-211) send the Army screen's Orders; a refused one is "not allowed".
 */
export function showArmy(provinceId: string): void {
  const { game, activeNationId, showArmyInHud, selectRegiments, clearMapStatus } = useGameStore.getState();
  clearMapStatus();
  showArmyInHud(provinceId);
  const group = activeGroupIds(game, activeNationId, provinceId);
  // With no regiment free the selection is empty and the HUD's army stays: a militia-only province still shows
  selectRegiments(provinceId, group);
}

export const ArmyOrders: React.FC<{ provinceId: string }> = ({ provinceId }) => {
  const game = useGameStore((s) => s.game);
  const nationId = useGameStore((s) => s.activeNationId);
  const selection = useGameStore((s) => s.armySelection);
  const skipped = useGameStore((s) => s.skippedUnitIds);
  const sleeping = useGameStore((s) => s.sleepingUnitIds);
  const [question, setQuestion] = useState<UnitQuestion | undefined>();
  const view = useMemo(() => armyView(game, nationId, provinceId), [game, nationId, provinceId]);
  const { selectRegiments, openArmy, showMapStatus, skipUnit, sleepUnit, wakeUnit, submitOrder } = useGameStore.getState();
  const picked = selection?.provinceId === provinceId ? selection.regimentIds : [];
  const active = view.rows.filter((r) => r.tab === "active");
  const defending = view.rows.filter((r) => r.tab === "defend");
  const pickedIds = active.filter((r) => r.selectable && picked.includes(r.id)).map((r) => r.id);
  const key = armyKey(provinceId);
  const asleep = sleeping.includes(key);
  const free = active.some((r) => r.selectable);
  const toDefend = stanceControl(game, nationId, provinceId, pickedIds, "defend");
  const disband = disbandControl(game, nationId, provinceId, pickedIds);
  const toggle = (id: string) => {
    const next = picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id];
    selectRegiments(provinceId, next);
  };
  const regiments = active.length + defending.length;

  return (
    <section className={styles.panel} aria-label={view.title} data-testid="army-orders">
      <header className={styles.unitHeader}>
        <UiIcon src={campArt(Math.max(1, active.length))} size={72} className={styles.unitPicture} />
        <div className={styles.unitTitle}>
          <h3 className={styles.unitName}>{view.title}</h3>
          <p className={styles.unitLine} data-testid="army-hud-force">Force size {view.forceSize} · {regiments === 1 ? "1 regiment" : `${regiments} regiments`}</p>
          {asleep && <p className={styles.unitLine}>Asleep</p>}
          {!asleep && skipped.includes(key) && <p className={styles.unitLine}>No orders this turn</p>}
        </div>
      </header>

      {active.length > 0 && (
        <div className={styles.section}>
          <h4 className={styles.sectionTitle}>Pick regiments</h4>
          <div className={styles.chooser} role="group" aria-label="Active regiments" data-testid="army-chooser">
            {active.map((r) => (
              <button key={r.id} type="button" className={styles.chooserItem} aria-pressed={r.selectable ? picked.includes(r.id) : undefined}
                aria-disabled={r.selectable ? undefined : true} data-blocked={r.selectable ? undefined : "true"}
                aria-label={`${r.name}, ${r.category}, ${r.health}%: ${r.status}`} title={`${r.name} · ${r.category} · ${r.status}`}
                onClick={r.selectable ? () => toggle(r.id) : undefined}>
                <RegimentPicture type={r.type} size={36} />
              </button>
            ))}
          </div>
          {pickedIds.length > 0 && <p className={styles.unitLine} data-testid="army-hud-picked">{selectedForceText(game, pickedIds)}</p>}
        </div>
      )}
      {defending.length > 0 && (
        <div className={styles.section}>
          <h4 className={styles.sectionTitle}>Defending</h4>
          <div className={styles.chooser} role="list" aria-label="Defending regiments">
            {defending.map((r) => (
              <span key={r.id} role="listitem" className={`${styles.chooserItem} ${styles.chooserStill}`} title={`${r.name} · ${r.category} · ${r.status}`}
                aria-label={`${r.name}, ${r.category}: ${r.status}`}>
                <RegimentPicture type={r.type} size={30} />
              </span>
            ))}
          </div>
        </div>
      )}

      <HudActions label="Army actions">
        <HudAction name="Next unit" caption="Next" icon="next" onClick={selectNextArmy} testId="army-next" />
        <HudAction name="Choose on map" caption="Move" icon="map" refusal={pickedIds.length === 0 ? (free ? "Pick the regiments to send first." : "No regiment here can march this turn.") : undefined}
          onClick={() => showMapStatus(MAP_PICK_TEXT)} />
        <HudAction name="Set to defend" caption="Defend" icon="defend" refusal={toDefend.refusal}
          onClick={() => {
            if (submitOrder(toDefend.order).ok) selectRegiments(provinceId, []);
          }} />
        <HudAction name="Disband" caption="Disband" icon="disband" refusal={disband.refusal}
          onClick={() =>
            setQuestion({
              title: "Disband regiments?",
              consequence: disbandQuestion(active.filter((r) => pickedIds.includes(r.id)).map((r) => r.name)),
              confirm: "Yes, disband",
              keep: "Keep them",
              orders: [disband.order],
              after: () => selectRegiments(provinceId, []),
            })
          } />
        <HudAction name="No orders this turn" caption="Skip" icon="skip" refusal={free ? undefined : "No regiment here waits for orders."}
          onClick={() => {
            skipUnit(key);
            selectNextArmy();
          }} />
        {asleep ? (
          <HudAction name="Wake" caption="Wake" icon="wake" onClick={() => wakeUnit(key)} />
        ) : (
          <HudAction name="Sleep" caption="Sleep" icon="sleep" refusal={free ? undefined : "No regiment here waits for orders."}
            onClick={() => {
              sleepUnit(key);
              selectNextArmy();
            }} />
        )}
        <HudAction name="Details" caption="Details" icon="details" onClick={() => openArmy(provinceId)} testId="army-details" />
      </HudActions>

      {question && <QuestionCard question={question} onDone={() => {
        setQuestion(undefined);
      }} />}
    </section>
  );
};

"use client";
import React, { useId, useMemo } from "react";
import { countryName } from "@/engine";
import { seaRegionAt } from "@/engine/map/seaRegions";
import { useGameStore } from "../../store/rootStore";
import { InkPicture } from "../art/ArtPicture";
import { NAVAL_MARK_ART, shipArt } from "../art/inkArt";
import { Modal } from "../Modal";
import { NationFlag } from "../NationFlag";
import marketStyles from "../market/Market.module.css";
import paper from "../ImperialTimes.module.css";
import styles from "./SeaBattle.module.css";
import { seaBattleView, type SeaBattleShipView } from "./seaBattleView";

/** The hull bar's colour: green while sound, yellow past half, red near sinking (the land battle's bars, FR-231). */
const barClass = (ship: SeaBattleShipView) => {
  const share = ship.hull ? ship.hullAfter / ship.hull : 0;
  return share <= 0.25 ? styles.broken : share <= 0.5 ? styles.hurt : "";
};

const ShipRow: React.FC<{ ship: SeaBattleShipView }> = ({ ship }) => (
  <li className={`${styles.ship} ${ship.fate === "sunk" ? styles.sunkShip : ""}`} data-testid="sea-battle-ship" data-fate={ship.fate}>
    {ship.warship ? <InkPicture src={shipArt(ship.warship)} alt="" size={52} className={styles.shipPicture} /> : <span />}
    <span className={styles.shipBody}>
      <span className={styles.shipName}>
        {ship.name} {ship.id}
      </span>
      <span className={styles.track} aria-hidden="true">
        <span className={`${styles.bar} ${barClass(ship)}`} style={{ width: `${ship.hull ? (ship.hullAfter / ship.hull) * 100 : 0}%` }} data-testid="sea-battle-hull" />
      </span>
      <span className={`${styles.shipText} ${ship.fate === "sunk" ? styles.sunkText : ""}`}>{ship.text}</span>
    </span>
    {ship.fate === "unharmed" ? <span /> : (
      <InkPicture src={NAVAL_MARK_ART[ship.fate]} alt={ship.fate === "sunk" ? "Sunk" : "Damaged"} title={ship.fate === "sunk" ? "Sunk" : "Damaged"} size={28} testId="sea-battle-mark" />
    )}
  </li>
);

/**
 * The Sea Battle report (FR-736): one naval engagement of the last resolved turn, opened from its line in the News.
 * Both squadrons side by side, the player's first, every ship with its picture, its hull before and after and the pack's
 * damaged or sunk mark (FR-737). Read-only: closing it returns to the map. The battle itself is not replayed (the battle
 * redesign is parked).
 */
export const SeaBattleModal: React.FC = () => {
  const event = useGameStore((s) => s.seaBattleShown);
  const close = useGameStore((s) => s.closeSeaBattle);
  const game = useGameStore((s) => s.game);
  const playerId = useGameStore((s) => s.activeNationId);
  const titleId = useId();
  const view = useMemo(() => {
    if (!event) return null;
    const nameOf = (id: string) => countryName(game, id) ?? game.provinces.find((p) => p.id === id)?.name ?? id;
    return seaBattleView(event, playerId, nameOf, seaRegionAt(game.map, event.seaId)?.name);
  }, [event, game, playerId]);
  if (!view) return null;

  return (
    <Modal titleId={titleId} onClose={close} overlayClassName={marketStyles.overlay} className={`${paper.paper} ${styles.report}`}>
      <header className={paper.masthead}>
        <h2 id={titleId} className={styles.title}>
          <InkPicture src={NAVAL_MARK_ART.seaBattle} alt="" size={40} />
          {view.title}
        </h2>
        <button type="button" onClick={close} className={paper.close} aria-label="Close Sea Battle">
          <span aria-hidden="true">×</span>
        </button>
      </header>
      <p className={paper.date} data-testid="sea-battle-place">{view.place}</p>
      <p className={`${styles.result} ${view.tone === "won" ? styles.won : view.tone === "lost" ? styles.lost : ""}`} role="status" data-testid="sea-battle-result">
        {view.resultText}
      </p>
      <p className={styles.outcome} data-testid="sea-battle-outcome">{view.outcome}</p>
      <div className={styles.sides}>
        {view.sides.map((side) => {
          const headingId = `${titleId}-${side.nationId}`;
          return (
            <section key={side.nationId} className={styles.side} data-testid="sea-battle-side">
              <h3 id={headingId}>
                <NationFlag nationId={side.nationId} />
                {side.name}
              </h3>
              <p className={styles.sideFacts}>
                Firepower afloat {side.firepower}
                {side.losses && ` · ${side.losses}`}
              </p>
              {side.ships ? (
                <ul className={styles.ships} aria-labelledby={headingId}>
                  {side.ships.map((ship) => <ShipRow key={ship.id} ship={ship} />)}
                </ul>
              ) : (
                <p className={paper.nothing}>This older report does not list the ships.</p>
              )}
            </section>
          );
        })}
      </div>
      <div className={styles.footer}>
        <button type="button" onClick={close} className={paper.close}>
          Close
        </button>
      </div>
    </Modal>
  );
};

export default SeaBattleModal;

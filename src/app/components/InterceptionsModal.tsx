"use client";
import React, { useId } from "react";
import { countryName } from "@/engine";
import type { GameEvent } from "@/engine/turn/context";
import { useGameStore } from "../store/rootStore";
import { dateText, interceptedDealText } from "./gameText";
import { Modal } from "./Modal";
import marketStyles from "./market/Market.module.css";
import styles from "./ImperialTimes.module.css";

type Interception = Extract<GameEvent, { type: "merchants-intercepted" }>;

/**
 * Enemy Merchants Intercepted! (FR-670; rules 11, rules 06 section 7.5): every interception of the last resolved turn,
 * each with the approach, the blockading task force and the deal it cancelled ("Testland: buying 2 Cotton from Pellis").
 * Opened from an interception's line in the News; read-only (closing it returns to the map).
 */
export const InterceptionsModal: React.FC = () => {
  const isOpen = useGameStore((s) => s.isInterceptionsOpen);
  const close = useGameStore((s) => s.closeInterceptions);
  const report = useGameStore((s) => s.eventLog[s.eventLog.length - 1]);
  const game = useGameStore((s) => s.game);
  const titleId = useId();
  if (!isOpen) return null;

  const nameOf = (id: string) => countryName(game, id) ?? game.provinces.find((p) => p.id === id)?.name ?? id;
  const caught = (report?.events ?? []).filter((e): e is Interception => e.type === "merchants-intercepted");

  return (
    <Modal titleId={titleId} onClose={close} overlayClassName={marketStyles.overlay} className={styles.paper}>
      <header className={styles.masthead}>
        <h2 id={titleId}>Enemy Merchants Intercepted!</h2>
        <button type="button" onClick={close} className={styles.close} aria-label="Close Enemy Merchants Intercepted">
          <span aria-hidden="true">×</span>
        </button>
      </header>
      {report && <p className={styles.date}>{dateText(report.turn, report.year)}</p>}
      {caught.length > 0 ? (
        <ul className={styles.interceptions} aria-labelledby={titleId}>
          {caught.map((e, i) => (
            <li key={i} data-testid="interception">
              <strong>Off {nameOf(e.provinceId)}</strong>
              <span>
                {nameOf(e.blockaderId)}&apos;s task force of {e.ships} {e.ships === 1 ? "vessel" : "vessels"}, under orders to {e.mission === "patrol" ? "patrol" : "blockade"}.
              </span>
              <span>
                {nameOf(e.nationId)}: {interceptedDealText(e, nameOf)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.nothing}>No merchants were intercepted last turn.</p>
      )}
    </Modal>
  );
};

export default InterceptionsModal;

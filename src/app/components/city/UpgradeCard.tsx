"use client";
import React, { useId } from "react";
import { validateOrder, type Order } from "@/engine";
import type { GameState } from "@/types/GameState";
import type { Nation } from "@/types/Nation";
import { MaterialType } from "@/types/Resource";
import { Card } from "../card/Card";
import { InkPicture } from "../art/ArtPicture";
import { goodsArt } from "../art/inkArt";
import { commodityName } from "../gameText";
import type { ExpansionView } from "../capital/capitalView";
import styles from "./UpgradeCard.module.css";

export interface UpgradeCardProps {
  /** "Upgrade Lumber mill" ("Build Power Plant" before the plant stands). */
  title: string;
  /** The building's picture. */
  art: string;
  /** The capacity it has, this turn's ordered expansions included. */
  from: number;
  expansion: ExpansionView;
  /** The order Accept sends; the engine judges whether it can be given. */
  order: Order;
  game: GameState;
  nation: Nation;
  onAccept: () => void;
  onDecline: () => void;
}

/**
 * FR-1740 (owner 2026-12-30: "when clicking upgrade I expect (similar to original game) another popup showing the needed
 * materials for upgrade + accept or deny options"): the question the Upgrade icon opens over the building's popup: the
 * capacity now and after, each material with what is needed and what the warehouse holds, then Accept and Decline. Only
 * Accept sends the order. FR-1741: Accept cannot be pressed while the engine would refuse the order.
 */
export const UpgradeCard: React.FC<UpgradeCardProps> = ({ title, art, from, expansion, order, game, nation, onAccept, onDecline }) => {
  const describedBy = useId();
  const stock = nation.warehouse as Record<string, number>;
  const materials = [
    { type: MaterialType.Lumber, need: expansion.lumber },
    { type: MaterialType.Steel, need: expansion.steel },
  ].map((m) => ({ ...m, name: commodityName(m.type), have: stock[m.type] ?? 0 }));
  const allowed = validateOrder(game, order).ok;
  const missing = materials.filter((m) => m.have < m.need).map((m) => `${m.need - m.have} more ${m.name}`);
  const refusal = allowed ? null : missing.length > 0 ? `Needs ${missing.join(" and ")}.` : "This cannot be ordered now.";

  return (
    <Card
      title={title}
      icon={art}
      describedBy={describedBy}
      onClose={onDecline}
      showClose={false}
      initialFocus="last-control"
      overlayClassName="question-overlay"
      className={styles.card}
      bodyClassName={styles.body}
      testId="upgrade"
      footer={
        <>
          <button type="button" className={`btn btn-primary ${styles.answer}`} disabled={!allowed} title={refusal ?? undefined} onClick={onAccept}>
            Accept
          </button>
          <button type="button" className={`btn btn-plain ${styles.answer}`} onClick={onDecline}>
            Decline
          </button>
        </>
      }
      portal
    >
      <div id={describedBy} className={styles.content}>
        <p className={styles.capacity} data-testid="upgrade-capacity">
          Capacity <strong>{from}</strong> <span aria-hidden="true">⇒</span>
          <span className="sr-only">to</span> <strong>{expansion.to}</strong>
        </p>
        <ul className={styles.materials} aria-label="Materials needed">
          {materials.map((m) => (
            <li key={m.type} className={styles.material} data-testid={`upgrade-${m.type}`} data-missing={m.have < m.need || undefined}>
              <InkPicture src={goodsArt(m.type)} alt="" size={56} />
              <span className={styles.need}>{`${m.need} ${m.name}`}</span>
              <span className={styles.have}>{`${m.have < m.need ? "✗ " : ""}${m.have} in the warehouse`}</span>
            </li>
          ))}
        </ul>
        <p className={styles.when} data-testid="upgrade-note">{refusal ?? "Ready next turn."}</p>
      </div>
    </Card>
  );
};

"use client";
import React from "react";
import { InkPicture } from "../art/ArtPicture";
import { goodsArt } from "../art/inkArt";
import { commodityName } from "../gameText";
import type { GoodsAbroadNote } from "../goodsSources";
import styles from "./Diplomacy.module.css";

/**
 * FR-1066 (G7): the source notes the Warehouse used to show (FR-606, FR-644), in the Foreign Office between the world map
 * and the country panes: each of Wool, Fish, Oil, Fuel and Horses with no known home source, its picture, name, the stock
 * held and where it could come from abroad (a consulate to open, war or a boycott in the way). None, no region.
 */
export const GoodsAbroad: React.FC<{ notes: readonly GoodsAbroadNote[] }> = ({ notes }) => {
  if (!notes.length) return null;
  return (
    <section className={styles.goodsAbroad} aria-label="Goods from abroad" tabIndex={0}>
      <h3 className={styles.goodsAbroadTitle}>Goods from abroad</h3>
      <ul className={styles.goodsAbroadList}>
        {notes.map(({ key, held, note }) => (
          <li key={key} className={styles.goodsAbroadItem} data-testid={`supply-${key}`}>
            <InkPicture src={goodsArt(key)} alt="" size={24} className={styles.goodsAbroadPicture} />
            <span className={styles.goodsAbroadName}>{commodityName(key)}</span>
            <span className={styles.goodsAbroadHeld}>{`${held} held`}</span>
            <span className={styles.goodsAbroadNote}>{note}</span>
          </li>
        ))}
      </ul>
    </section>
  );
};

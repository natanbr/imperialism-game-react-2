"use client";
import React from "react";
import { InkPicture } from "../art/ArtPicture";
import { goodsArt } from "../art/inkArt";
import { commodityName } from "../gameText";
import type { GoodsAbroadNote } from "../goodsSources";
import { DiplomacyIcon } from "./DiplomacyIcons";
import styles from "./Diplomacy.module.css";
import band from "./DiplomacyScreen.module.css";

/**
 * FR-1066 (G7): the source notes the Warehouse used to show (FR-606, FR-644), in the Foreign Office between the world map
 * and the country panes: each of Wool, Fish, Oil, Fuel and Horses with no known home source, its picture, name, the stock
 * held and where it could come from abroad (a consulate to open, war or a boycott in the way). None, no region.
 */
export const GoodsAbroad: React.FC<{ notes: readonly GoodsAbroadNote[] }> = ({ notes }) => {
  if (!notes.length) return null;
  return (
    <section className={styles.goodsAbroad} aria-label="Goods from abroad" tabIndex={0}>
      <h3 className={band.srOnly}>Goods from abroad</h3>
      <span className={band.picture} title="Goods from abroad: we have no known source of these at home">
        <DiplomacyIcon name="imports" size={36} />
      </span>
      <ul className={styles.goodsAbroadList}>
        {notes.map(({ key, held, note }) => (
          <li key={key} className={styles.goodsAbroadItem} data-testid={`supply-${key}`} title={`${commodityName(key)}, ${held} held. ${note}`}>
            <InkPicture src={goodsArt(key)} alt="" size={36} className={styles.goodsAbroadPicture} />
            <span className={band.srOnly}>{commodityName(key)}</span>
            <span className={styles.goodsAbroadHeld}>
              {held}
              <span className={band.srOnly}> held</span>
            </span>
            <span className={band.srOnly}>{note}</span>
          </li>
        ))}
      </ul>
    </section>
  );
};

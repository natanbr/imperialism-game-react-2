"use client";
import React from "react";
import { InkPicture } from "../art/ArtPicture";
import { goodsArt } from "../art/inkArt";
import { commodityName } from "../gameText";
import type { GoodsAbroadNote } from "../goodsSources";
import page from "./CountryPage.module.css";

/**
 * FR-1066 (G7): the source notes the Warehouse used to show (FR-606, FR-644), on our own country's page: each of Wool, Fish,
 * Oil, Fuel and Horses with no known home source, its picture, name and the stock held; where it could come from abroad (a
 * consulate to open, war or a boycott in the way) is its tooltip. None, no region.
 */
export const GoodsAbroad: React.FC<{ notes: readonly GoodsAbroadNote[] }> = ({ notes }) => {
  if (!notes.length) return null;
  return (
    <section className={page.part} aria-label="Goods from abroad" tabIndex={0}>
      <h4 className={page.partTitle}>Goods we must buy abroad</h4>
      <ul className={page.partLines}>
        {notes.map(({ key, held, note }) => (
          <li key={key} data-testid={`supply-${key}`} title={`${commodityName(key)}, ${held} held. ${note}`}>
            <InkPicture src={goodsArt(key)} alt="" size={34} />
            {commodityName(key)} <strong>{held}</strong>
            <span className={page.srOnly}> held. {note}</span>
          </li>
        ))}
      </ul>
    </section>
  );
};

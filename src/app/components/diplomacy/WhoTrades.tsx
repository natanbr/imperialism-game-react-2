"use client";
import React, { useId } from "react";
import type { CountryId } from "@/engine";
import type { TradeCommodity } from "@/types/Market";
import { InkPicture } from "../art/ArtPicture";
import { goodsArt } from "../art/inkArt";
import { HudIcon } from "../HUD/orders/HudIcons";
import { NationFlag } from "../NationFlag";
import { DiplomacyIcon } from "./DiplomacyIcons";
import type { Trader, TradeSide } from "./whoTradesView";
import page from "./CountryPage.module.css";

interface Props {
  goods: readonly { good: TradeCommodity; name: string }[];
  picked?: TradeCommodity;
  /** Picks a good; the one picked again is put down. */
  pick: (good: TradeCommodity | undefined) => void;
  traders: readonly Trader[];
  /** Shows a trader's own page (FR-1765). */
  showCountry: (id: CountryId) => void;
  toBoard: () => void;
}

const SIDES: readonly { side: TradeSide; title: string; nobody: string }[] = [
  { side: "sells", title: "Sellers", nobody: "Nobody sells it now" },
  { side: "buys", title: "Buyers", nobody: "Nobody buys it now" },
];

/**
 * FR-1766 (FR-1688, FR-1689; owner 2027-01-02: "the by good screen, I really like it as another view"): every good of the Board
 * as a picture; one picked, the map and the lists show who sells and who buys it, one we cannot trade with last and with what
 * stands in the way. A trader leads to its own page; the scales lead back to the Board, where the order is given.
 */
export const WhoTrades: React.FC<Props> = ({ goods, picked, pick, traders, showCountry, toBoard }) => {
  const nameId = useId();
  const name = goods.find((g) => g.good === picked)?.name;
  return (
    <>
      <div role="group" aria-label="Who trades it" className={page.goods} data-testid="goods-picker">
        {goods.map(({ good, name: label }) => (
          <button key={good} type="button" className={`${page.pick} ${picked === good ? page.picked : ""}`} aria-label={`Who trades ${label}`}
            title={`${label}: who trades it`} aria-pressed={picked === good} data-testid={`good-${good}`} onClick={() => pick(picked === good ? undefined : good)}>
            <InkPicture src={goodsArt(good)} alt="" size={44} />
          </button>
        ))}
      </div>
      {!picked ? (
        <p className={page.hint}>Pick a good: the map shows who sells and who buys it.</p>
      ) : (
        <section aria-labelledby={nameId} className={page.whoTrades} data-testid="who-trades">
          <h4 className={page.partTitle}>
            <InkPicture src={goodsArt(picked)} alt="" size={34} />
            <span id={nameId}>{name}</span>
            <button type="button" className={`pane-plate ${page.toBoard}`} aria-label="Back to the Board of Trade" title="Back to the Board of Trade" onClick={toBoard}>
              <HudIcon name="scales" size={24} />
            </button>
          </h4>
          {SIDES.map(({ side, title, nobody }) => {
            const here = traders.filter((t) => t.side === side);
            return (
              <div key={side} role="group" aria-label={title} className={page.part}>
                <h4 className={page.partTitle}>{title}</h4>
                {here.length === 0 ? (
                  <p className={page.muted}>{nobody}</p>
                ) : (
                  <ul className={page.traders}>
                    {here.map((t) => (
                      <li key={t.id} data-testid="trader" data-barred={t.barred?.icon}>
                        <button type="button" className={t.barred ? page.barred : undefined} title={t.text} aria-label={t.text} onClick={() => showCountry(t.id)}>
                          <NationFlag nationId={t.id} />
                          <span>{t.name}</span>
                          <strong>{t.units}</strong>
                          {t.barred && <DiplomacyIcon name={t.barred.icon} size={24} />}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </section>
      )}
    </>
  );
};

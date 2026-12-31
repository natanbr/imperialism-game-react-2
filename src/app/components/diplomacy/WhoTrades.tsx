"use client";
import React, { useId } from "react";
import type { TradeCommodity } from "@/types/Market";
import { InkPicture } from "../art/ArtPicture";
import { goodsArt } from "../art/inkArt";
import { HudIcon } from "../HUD/orders/HudIcons";
import { NationFlag } from "../NationFlag";
import { DiplomacyIcon } from "./DiplomacyIcons";
import { barredBy, type Trader, type TradeSide } from "./whoTradesView";
import band from "./DiplomacyScreen.module.css";

interface PickerProps {
  goods: readonly { good: TradeCommodity; name: string }[];
  picked?: TradeCommodity;
  /** Picks a good; the one picked again goes back to the policies. */
  pick: (good: TradeCommodity | undefined) => void;
}

/** FR-1688: every good of the Board as a picture; one picked, the map and the panel show who trades it. */
export const GoodsPicker: React.FC<PickerProps> = ({ goods, picked, pick }) => (
  <div role="group" aria-label="Who trades it" className={band.goodsPicker} data-testid="goods-picker">
    {goods.map(({ good, name }) => (
      <button key={good} type="button" className={`${band.goodButton} ${picked === good ? band.tilePressed : ""}`} aria-label={`Who trades ${name}`}
        title={`${name}: who trades it`} aria-pressed={picked === good} data-testid={`good-${good}`} onClick={() => pick(picked === good ? undefined : good)}>
        <InkPicture src={goodsArt(good)} alt="" size={30} />
      </button>
    ))}
  </div>
);

/** With more traders than this on a side the flags stand alone: the map and the tooltip have the names. */
const NAMED = 9;

const SIDES: readonly { side: TradeSide; title: string; nobody: string }[] = [
  { side: "sells", title: "Sellers", nobody: "Nobody sells it now" },
  { side: "buys", title: "Buyers", nobody: "Nobody buys it now" },
];

/**
 * FR-1689: who sells and who buys the good picked, each a flag, a name and the units; those we cannot trade with are counted
 * under the picture of what stands in the way (the map and the list of countries show which). The scales lead back to the Board, where the order is given.
 */
export const WhoTrades: React.FC<{ name: string; good: TradeCommodity; traders: readonly Trader[]; toBoard: () => void }> = ({ name, good, traders, toBoard }) => {
  const nameId = useId();
  return (
    <section aria-labelledby={nameId} className={band.whoTrades} data-testid="who-trades">
      <div className={band.whoTradesGood}>
        <InkPicture src={goodsArt(good)} alt="" size={48} />
        <h4 id={nameId} className={band.whoTradesName}>{name}</h4>
        <button type="button" className={`pane-plate ${band.toBoard}`} aria-label="Back to the Board of Trade" title="Back to the Board of Trade" onClick={toBoard}>
          <HudIcon name="scales" size={24} />
        </button>
      </div>
      <div className={band.whoTradesSides}>
        {SIDES.map(({ side, title, nobody }) => {
          const here = traders.filter((t) => t.side === side);
          return (
            <div key={side} role="group" aria-label={title} className={band.part}>
              <span className={band.picture} title={title}>
                <DiplomacyIcon name={side === "sells" ? "exports" : "imports"} size={36} />
              </span>
              {here.length === 0 ? (
                <span className={band.nobody} title={nobody}>
                  <span aria-hidden="true">–</span>
                  <span className={band.srOnly}>{nobody}</span>
                </span>
              ) : (
                <ul className={band.subjectLines}>
                  {here.filter((t) => !t.barred).map((t) => (
                    <li key={t.id} className={band.subjectLine} title={t.text} data-testid="trader">
                      <NationFlag nationId={t.id} />
                      {here.length <= NAMED && <span aria-hidden="true">{t.name}</span>}
                      <span className={band.figure} aria-hidden="true" data-figure={t.units} />
                      <span className={band.srOnly}>{t.text}</span>
                    </li>
                  ))}
                  {barredBy(here).map(({ icon, text, traders: shut }) => (
                    <li key={icon} className={band.subjectLine} title={`${text[0].toUpperCase()}${text.slice(1)}: ${shut.map((t) => `${t.name} ${t.units}`).join(", ")}`}
                      data-testid="traders-barred" data-barred={icon}>
                      <DiplomacyIcon name={icon} size={26} />
                      <span className={band.figure} aria-hidden="true" data-figure={`× ${shut.length}`} />
                      <span className={band.srOnly}>{shut.map((t) => t.text).join(". ")}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};

"use client";
import { ScreenSwitch } from "./card/ScreenSwitch";
import screenStyles from "./card/ScreenSwitch.module.css";
import React, { useId, useRef } from "react";
import { useTransportAllocations } from "../hooks/useTransportAllocations";
import { townChains } from "@/engine/world/towns";
import { TRANSPORT_PAGES } from "./commodityKinds";
import { commoditiesOf } from "@/engine/systems/transportPairs";
import { GEMS_CASH_PER_UNIT, GOLD_CASH_PER_UNIT } from "@/definisions/cashValues";
import { commodityName, money } from "./gameText";
import { Modal } from "./Modal";
import { InkPicture } from "./art/ArtPicture";
import { buildingArt, goodsArt } from "./art/inkArt";
import { BuildingBanner } from "./city/BuildingBanner";
import cityStyles from "./city/City.module.css";
import styles from "./Transport.module.css";
import type { WarehouseCommodities } from "@/types/Resource";

interface TransportAllocationModalProps {
  capacity: number;
  onClose: () => void;
}

type Plan = ReturnType<typeof useTransportAllocations>;

const townCommodities = new Set<string>(townChains.flatMap(([, material, good]) => [material, good]));
/** FR-1251: a row's name, "Cotton and Wool" for a pair. */
const rowName = (key: string) => commoditiesOf(key).map(commodityName).join(" and ");
/** Rules 04 §4: gold and gems become cash at once and never reach the warehouse. */
const CASH: Partial<Record<string, number>> = { gold: GOLD_CASH_PER_UNIT, gems: GEMS_CASH_PER_UNIT };
const percent = (part: number, whole: number) => (whole <= 0 ? 0 : Math.min(100, Math.round((part / whole) * 100)));

const Arrow: React.FC<{ back?: boolean }> = ({ back }) => (
  <svg width="12" height="16" viewBox="0 0 12 16" aria-hidden="true" focusable="false">
    <path d={back ? "M10.5 1.5 L2 8 L10.5 14.5 Z" : "M1.5 1.5 L10 8 L1.5 14.5 Z"} />
  </svg>
);

/** FR-1720, FR-1721: one commodity in its fixed place: "carried / available", or a faint picture with nothing to carry. */
const TransportRow: React.FC<{ rowKey: string; plan: Plan }> = ({ rowKey, plan }) => {
  const inputId = `transport-${rowKey}`;
  const noteId = useId();
  const name = rowName(rowKey);
  const available = plan.available(rowKey);
  const carried = plan.carried(rowKey);
  const { stock, use, urgency } = plan.figuresOf(rowKey);
  const idle = available <= 0;
  const cap = plan.capOf(rowKey);
  // FR-913: only a meal floor carries a food above what the player set
  const fedFirst = plan.feedFirst && cap !== undefined && carried > Math.min(cap, available);
  const refusal =
    carried >= available ? "All of it is on the way" : carried >= plan.mostOf(rowKey) ? "Every freight car is in use: carry less of something else first" : undefined;
  return (
    <li className={styles.row} data-testid={`transport-row-${rowKey}`} data-idle={idle || undefined} data-urgency={idle ? undefined : urgency}
      title={idle ? `${name}: none to carry` : undefined}>
      <span className={styles.art}>
        {commoditiesOf(rowKey).map((c, i) => (
          <React.Fragment key={c}>
            {i > 0 && <span className={styles.plus} aria-hidden="true">+</span>}
            <InkPicture src={goodsArt(c as WarehouseCommodities)} alt="" size={48} />
          </React.Fragment>
        ))}
      </span>
      <span className={styles.words}>
        <label htmlFor={idle ? undefined : inputId} data-testid="name">{name}</label>
        {!idle && (
          <small id={noteId} className={styles.note} data-testid="transport-flow">
            {CASH[rowKey] ? `Sells for ${money(CASH[rowKey])} each` : `In stock ${stock}${use > 0 ? `, uses ${use} a turn` : ""}`}
            {townCommodities.has(rowKey) && ", made in our towns"}
            {fedFirst && ", kept for the workers' meal"}
          </small>
        )}
      </span>
      {!idle && (
        <>
          <button type="button" className={styles.arrow} aria-label={`Carry one less ${name}`} disabled={carried <= 0}
            onClick={() => plan.carry(rowKey, carried - 1)}>
            <Arrow back />
          </button>
          <span className={styles.bar}>
            <input
              id={inputId}
              type="range"
              min={0}
              max={available}
              step={1}
              value={carried}
              style={{ "--carried": `${percent(carried, available)}%` } as React.CSSProperties}
              aria-valuetext={`${carried} of ${available} carried`}
              aria-describedby={noteId}
              onChange={(e) => plan.carry(rowKey, Number(e.target.value) || 0)}
            />
            {/* FR-1112, FR-1139: the need line, use against the slider's scale */}
            <span className={styles.need} aria-hidden="true">
              <span data-testid="need-line" data-urgency={urgency ?? "covered"} style={{ width: `${percent(use, available)}%` }} />
            </span>
          </span>
          <button type="button" className={styles.arrow} aria-label={`Carry one more ${name}`} aria-disabled={refusal ? true : undefined}
            title={refusal} onClick={() => refusal || plan.carry(rowKey, carried + 1)}>
            <Arrow />
          </button>
          <span className={styles.amount} data-testid="transport-amount" aria-hidden="true">
            <strong>{carried}</strong> / {available}
          </span>
        </>
      )}
    </li>
  );
};

/**
 * The Transport screen as the original's book (owner 2026-12-30: "stay closer to original game"): two pages, every
 * commodity in its own place (FR-1720), a bar between two arrows with "carried / available" (FR-1721), no automatic and
 * set rows (FR-1722), and at the foot of the right page the freight cars in use out of all (FR-1723).
 * J19 (FR-1251): cotton and wool share one row, livestock and fish another. C7 (FR-910 to FR-913): the 'Feed workers
 * first' tick box sends the meal floor with the plan.
 */
const TransportAllocationModal: React.FC<TransportAllocationModalProps> = ({ capacity, onClose }) => {
  const plan = useTransportAllocations(capacity);
  const { shippedTotal, spare, waiting, feedFirst, mealFloor, mealNeed, setFeedFirst, fillCars } = plan;
  const titleId = useId();
  const feedId = useId();
  const total = useRef<HTMLElement>(null);

  return (
    <Modal titleId={titleId} onClose={onClose} overlayClassName={screenStyles.overlay} className={`${cityStyles.buildingDialog} ${screenStyles.screen}`}>
      <BuildingBanner
        titleId={titleId}
        name="Transportation of Commodities"
        art={buildingArt("railyard")}
        onClose={onClose}
        closeLabel="Close transport"
        extra={<ScreenSwitch current="transport" />}
      />
      <div className={styles.book}>
        {TRANSPORT_PAGES.map((keys, i) => (
          <div key={i} className={styles.page}>
            <p className={styles.heading} aria-hidden="true">
              <span>Commodity</span>
              <span>Carried / available</span>
            </p>
            <ul className={styles.rows} aria-label={i === 0 ? "Left page" : "Right page"}>
              {keys.map((key) => <TransportRow key={key} rowKey={key} plan={plan} />)}
            </ul>
            {i === 1 && (
              <div className={styles.foot}>
                <p className={styles.legend} data-testid="transport-key">
                  The line under a bar is what we use each turn:
                  <span data-urgency="covered">enough</span>
                  <span data-urgency="drawing">taken from stock</span>
                  <span data-urgency="short">running short</span>
                </p>
                <div className={styles.feed} data-testid="feed-workers-first">
                  <input id={feedId} type="checkbox" checked={feedFirst} aria-describedby={`${feedId}-note`}
                    onChange={(e) => setFeedFirst(e.target.checked)} />
                  <label htmlFor={feedId}>Feed workers first</label>
                  <small id={`${feedId}-note`}>
                    {feedFirst
                      ? `Food takes the first ${mealFloor} cars.`
                        + (mealFloor !== mealNeed ? ` The meal now needs ${mealNeed}: untick and tick again to update.` : "")
                      : mealNeed > 0 ? `Their meal needs ${mealNeed} food from this turn's cars.` : "What is in stock feeds them this turn."}
                  </small>
                </div>
                <section ref={total} tabIndex={-1} className={styles.total} aria-label="Freight cars" data-full={spare <= 0 || undefined}>
                  <InkPicture src={buildingArt("railyard")} alt="" size={56} />
                  <span className={styles.words}>
                    <span>Freight cars in use</span>
                    <small className={styles.note} data-testid="transport-spare">
                      {spare > 0 ? `${spare} free` : waiting > 0 ? "All in use: carry less of something to make room" : "All in use"}
                    </small>
                  </span>
                  <span className={styles.totalBar} aria-hidden="true"><span style={{ width: `${percent(shippedTotal, capacity)}%` }} /></span>
                  <span className={styles.amount} data-testid="transport-figures"><strong>{shippedTotal}</strong> / {capacity}</span>
                  {spare > 0 && waiting > 0 && (
                    <button type="button" className="btn btn-sm" title="Carry as much as the cars hold" onClick={() => {
                      // The button goes with the last free car, so the focus stays on the total
                      if (fillCars()) total.current?.focus();
                    }}>
                      Fill the cars
                    </button>
                  )}
                </section>
                <p className={styles.arrival}>Goods arrive after this turn&apos;s production.</p>
              </div>
            )}
          </div>
        ))}
      </div>
    </Modal>
  );
};

export default TransportAllocationModal;

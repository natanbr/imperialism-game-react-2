"use client";
import { ScreenSwitch } from "./card/ScreenSwitch";
import screenStyles from "./card/ScreenSwitch.module.css";
import React, { useId, useLayoutEffect, useRef } from "react";
import { useTransportAllocations } from "../hooks/useTransportAllocations";
import { townChains } from "@/engine/world/towns";
import { transportKinds, transportRowKeys } from "./commodityKinds";
import { commoditiesOf, pairMembers, pairOf } from "@/engine/systems/transportPairs";
import { GOODS_WITH_SOURCE_NOTES } from "./goodsSources";
import { commodityName } from "./gameText";
import { Modal } from "./Modal";
import { InkPicture } from "./art/ArtPicture";
import { buildingArt, goodsArt } from "./art/inkArt";
import { BuildingBanner } from "./city/BuildingBanner";
import cityStyles from "./city/City.module.css";
import type { WarehouseCommodities } from "@/types/Resource";

interface TransportAllocationModalProps {
  capacity: number;
  onClose: () => void;
}

/** FR-1086 (owner 2026-12-10): large goods pictures, as in every City popup (FR-1038 style rules). */
const ROW_ICON = 48;
const townCommodities = new Set<string>(townChains.flatMap(([, material, good]) => [material, good]));
/** FR-1251: a row's name, "Cotton and Wool" for a pair. */
const rowName = (key: string) => commoditiesOf(key).map(commodityName).join(" and ");

/**
 * The transport plan (FR-133, FR-135): one slider per commodity, the commodities grouped by kind
 * (FR-134) and the groups laid out in up to three columns, each row the commodity's picture and name (FR-331).
 * Only what the network can carry is listed (FR-141), and a group all 0 / 0 is hidden (FR-142). The title shows the
 * railyard, as the HUD button that opens it (FR-334). M12 (FR-389, FR-390): a commodity is set (its slider is a hard
 * cap, "1 / 4" and an Auto button) or automatic ("Auto: 4", what it ships this turn from the capacity the set ones leave).
 * The header's Allocated counts every row that ships, and Remaining the capacity left over (FR-646).
 * C7 (FR-910 to FR-913): the 'Feed workers first' tick box sends the meal floor with the plan; a set raw food that ships
 * above its set amount under it says so.
 * J14 (FR-1110 to FR-1112, FR-1139): each row shows "stock / use / haul" from the engine's `transportNeeds`, carries a
 * red (`short`) or yellow (`drawing`) mark, and a thin line under its slider marks the use against the slider's scale.
 * J19 (FR-1251, FR-1252, OC-15): cotton and wool share one row, livestock and fish another, as in the original: one
 * slider over both, both pictures, the figures summed.
 */
const TransportAllocationModal: React.FC<TransportAllocationModalProps> = ({ capacity, onClose }) => {
  const {
    allocations, handleAllocChange, setAuto, isSet, capOf, scheduledAmount, shippedTotal, spare, sliderMax, figuresOf,
    feedFirst, mealFloor, mealNeed, setFeedFirst,
  } = useTransportAllocations(capacity);
  const titleId = useId();
  const feedId = useId();
  const kinds = transportKinds((key) => {
    const row = pairOf(key) ?? key;
    return sliderMax(row) > 0 || capOf(row) > 0 || (GOODS_WITH_SOURCE_NOTES.includes(key) && isSet(row));
  });
  const closeButton = useRef<HTMLButtonElement>(null);
  const clearedSlider = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (!clearedSlider.current) return;
    (document.getElementById(clearedSlider.current) ?? closeButton.current)?.focus();
    clearedSlider.current = null;
  }, [allocations]);

  return (
    <Modal titleId={titleId} onClose={onClose} overlayClassName={screenStyles.overlay} className={`${cityStyles.buildingDialog} ${screenStyles.screen}`}>
      {/* FR-1086: the City popups' one banner (FR-1038); the capacity numbers at its right, as the Diplomacy screen's cash */}
      <BuildingBanner
        titleId={titleId}
        name="Transportation of Commodities"
        art={buildingArt("railyard")}
        onClose={onClose}
        closeLabel="Close transport"
        closeRef={closeButton}
        extra={
          <>
          <ScreenSwitch current="transport" />
          <span className={cityStyles.bannerFigures} data-testid="transport-figures">
            <span>Capacity: <strong>{capacity}</strong></span>
            <span>Allocated: <strong>{shippedTotal}</strong></span>
            <span>Remaining: <strong>{spare}</strong></span>
          </span>
          </>
        }
      />
      <div className={`${cityStyles.buildingBody} ${cityStyles.transportBody}`}>
        {/* C7 (FR-910, FR-911): the meal floor of the human's freight Order; default off */}
        <div className="transport-feed-first" data-testid="feed-workers-first">
          <input id={feedId} type="checkbox" checked={feedFirst} aria-describedby={`${feedId}-note`}
            onChange={(e) => setFeedFirst(e.target.checked)} />
          <label htmlFor={feedId}>Feed workers first</label>
          <small id={`${feedId}-note`} className="tile-note">
            {feedFirst
              ? `Raw food takes the cars first, up to ${mealFloor}, before a mill or a town.`
                + (mealFloor !== mealNeed ? ` The meal now needs ${mealNeed}: untick and tick again to update.` : "")
              : `The workers' meal needs ${mealNeed} raw food from this turn's freight.`}
          </small>
        </div>

        {kinds.length === 0 && <p className="transport-empty">Nothing to ship this turn.</p>}
        {/* No more columns than groups shown, so two groups share the width instead of leaving a third empty */}
        <div className="transport-groups" style={{ columnCount: Math.min(3, Math.max(1, kinds.length)) }}>
          {kinds.map((kind) => (
            <section key={kind.title} className="transport-group" aria-label={kind.title}>
              <h4 className="transport-group-title">{kind.title}</h4>
              {transportRowKeys(kind.keys).map((key) => {
                const inputId = `transport-${key}`;
                const set = isSet(key);
                const max = sliderMax(key);
                const scheduled = scheduledAmount(key);
                const cap = capOf(key);
                const name = rowName(key);
                const savedAboveSupply = set && cap > max;
                const townFreight = townCommodities.has(key) && (max > 0 || set);
                const freightId = `${inputId}-freight`;
                // FR-913: only a meal floor ships a set commodity above its set amount (FR-389's exception)
                const fedFirst = set && scheduled > cap;
                const { stock, use, haul, urgency } = figuresOf(key);
                const needWidth = use <= 0 ? 0 : max <= 0 ? 100 : Math.min(100, Math.round((use / max) * 100));
                return (
                  <div key={key} className="transport-row" data-testid={`transport-row-${key}`} data-urgency={urgency}>
                    <label htmlFor={inputId} className="transport-name" data-testid="name">
                      {pairMembers(key) ? (
                        // FR-1251: a pair's two pictures overlap by half, and its name may take two lines
                        <>
                          <span className="transport-pair-art">
                            {commoditiesOf(key).map((c) => <InkPicture key={c} src={goodsArt(c as WarehouseCommodities)} alt="" size={ROW_ICON} />)}
                          </span>
                          <span className="transport-pair-name">{name}</span>
                        </>
                      ) : (
                        <><InkPicture src={goodsArt(key as WarehouseCommodities)} alt="" size={ROW_ICON} />{name}</>
                      )}
                    </label>
                    <span className="transport-slider">
                    <input
                      id={inputId}
                      type="range"
                      min={0}
                      max={max}
                      step={1}
                      value={set ? Math.min(cap, max) : scheduled}
                      aria-valuetext={savedAboveSupply ? `Saved allocation ${cap}, ${max} available` : undefined}
                      aria-describedby={townFreight ? freightId : undefined}
                      onChange={(e) => handleAllocChange(key, Number(e.target.value) || 0)}
                    />
                    {/* FR-1112, FR-1139: the need line, use against the slider's scale */}
                    <span className="transport-need" aria-hidden="true">
                      <span className="transport-need-line" data-testid="need-line" data-urgency={urgency ?? "covered"}
                        style={{ width: `${needWidth}%` }} />
                    </span>
                    </span>
                    <span className="transport-amount">
                      {set ? (savedAboveSupply ? `Set: ${cap}` : `${cap} / ${max}`) : `Auto: ${scheduled}`}
                    </span>
                    <span className="transport-flow" data-testid="transport-flow"
                      aria-label={`Stock ${stock}, uses ${use} a turn, hauls ${haul} a turn`}
                      title={`Stock ${stock}, uses ${use} a turn, hauls ${haul} a turn`}>
                      {`${stock} / ${use} / ${haul}`}
                    </span>
                    {set && (
                      <button type="button" className="btn btn-sm" aria-label={`Auto ${name}`} onClick={() => {
                        clearedSlider.current = inputId;
                        if (!setAuto(key)) clearedSlider.current = null;
                      }}>
                        Auto
                      </button>
                    )}
                    {fedFirst && (
                      <small className="town-freight-amount">Ships {scheduled}: workers fed first</small>
                    )}
                    {townFreight && (
                      <small id={freightId} className="town-freight-amount">
                        Town freight · {max} available · {scheduled} scheduled
                      </small>
                    )}
                  </div>
                );
              })}
            </section>
          ))}
        </div>

        {/* FR-1407: the rows come first, what explains them stands at the screen's foot */}
        <div className="transport-foot">
          {/* J14 (FR-1139): the key of the figures and the marks */}
          <p className="tile-note transport-key" data-testid="transport-key">
            Each row: stock / use a turn / haul a turn. <span className="transport-key-short">Red</span>: the stock will not
            cover use above haul next turn. <span className="transport-key-drawing">Yellow</span>: use above haul comes out of
            stock. The line under a slider marks the use.
          </p>
          <p className="tile-note">Goods shipped this turn reach the warehouse after this turn&apos;s production.</p>
        </div>
      </div>
    </Modal>
  );
};

export default TransportAllocationModal;

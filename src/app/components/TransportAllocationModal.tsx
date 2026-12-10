"use client";
import React, { useId, useLayoutEffect, useRef } from "react";
import { useTransportAllocations } from "../hooks/useTransportAllocations";
import { townChains } from "@/engine/world/towns";
import { transportKinds } from "./commodityKinds";
import { GOODS_WITH_SOURCE_NOTES } from "./goodsSources";
import { commodityName } from "./gameText";
import { Modal } from "./Modal";
import { InkPicture } from "./art/ArtPicture";
import { buildingArt, goodsArt } from "./art/inkArt";
import { BuildingBanner } from "./city/BuildingBanner";
import cityStyles from "./city/City.module.css";
import capital from "./capital/Capital.module.css";

interface TransportAllocationModalProps {
  capacity: number;
  onClose: () => void;
}

/** A row: name, slider, amount, and the Auto button of a set commodity (FR-390), which the 3-column CSS grid has no cell for. */
const ROW_COLUMNS = { gridTemplateColumns: "minmax(7.5rem, 10rem) minmax(4rem, 1fr) 4rem 3rem" };
/** FR-1086 (owner 2026-12-10): large goods pictures, as in every City popup (FR-1038 style rules). */
const ROW_ICON = 36;
const townCommodities = new Set<string>(townChains.flatMap(([, material, good]) => [material, good]));

/**
 * The transport plan (FR-133, FR-135): one slider per commodity, the commodities grouped by kind
 * (FR-134) and the groups laid out in up to three columns, each row the commodity's picture and name (FR-331).
 * Only what the network can carry is listed (FR-141), and a group all 0 / 0 is hidden (FR-142). The title shows the
 * railyard, as the HUD button that opens it (FR-334). M12 (FR-389, FR-390): a commodity is set (its slider is a hard
 * cap, "1 / 4" and an Auto button) or automatic ("Auto: 4", what it ships this turn from the capacity the set ones leave).
 * The header's Allocated counts every row that ships, and Remaining the capacity left over (FR-646).
 * C7 (FR-910 to FR-913): the 'Feed workers first' tick box sends the meal floor with the plan; a set raw food that ships
 * above its set amount under it says so.
 */
const TransportAllocationModal: React.FC<TransportAllocationModalProps> = ({ capacity, onClose }) => {
  const {
    allocations, handleAllocChange, setAuto, isSet, scheduledAmount, shippedTotal, spare, sliderMax,
    feedFirst, mealFloor, mealNeed, setFeedFirst,
  } = useTransportAllocations(capacity);
  const titleId = useId();
  const feedId = useId();
  const kinds = transportKinds((key) => sliderMax(key) > 0 || (allocations[key] ?? 0) > 0 || (GOODS_WITH_SOURCE_NOTES.includes(key) && isSet(key)));
  const closeButton = useRef<HTMLButtonElement>(null);
  const clearedSlider = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (!clearedSlider.current) return;
    (document.getElementById(clearedSlider.current) ?? closeButton.current)?.focus();
    clearedSlider.current = null;
  }, [allocations]);

  return (
    <Modal titleId={titleId} onClose={onClose} overlayClassName={capital.overlay} className={`${cityStyles.buildingDialog} ${cityStyles.transportDialog}`}>
      {/* FR-1086: the City popups' one banner (FR-1038); the capacity numbers at its right, as the Diplomacy screen's cash */}
      <BuildingBanner
        titleId={titleId}
        name="Transportation of Commodities"
        art={buildingArt("railyard")}
        onClose={onClose}
        closeLabel="Close transport"
        closeRef={closeButton}
        extra={
          <span className={cityStyles.bannerFigures} data-testid="transport-figures">
            <span>Capacity: <strong>{capacity}</strong></span>
            <span>Allocated: <strong>{shippedTotal}</strong></span>
            <span>Remaining: <strong>{spare}</strong></span>
          </span>
        }
      />
      <div className={`${cityStyles.buildingBody} ${cityStyles.transportBody}`}>
        <p className="tile-note">Goods shipped this turn reach the warehouse after this turn&apos;s production.</p>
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
              {kind.keys.map((key) => {
                const inputId = `transport-${key}`;
                const set = isSet(key);
                const max = sliderMax(key);
                const scheduled = scheduledAmount(key);
                const cap = allocations[key] ?? 0;
                const savedAboveSupply = set && cap > max;
                const townFreight = townCommodities.has(key) && (max > 0 || set);
                const freightId = `${inputId}-freight`;
                // FR-913: only a meal floor ships a set commodity above its set amount (FR-389's exception)
                const fedFirst = set && scheduled > cap;
                return (
                  <div key={key} className="transport-row" data-testid={`transport-row-${key}`} style={ROW_COLUMNS}>
                    <label htmlFor={inputId} className="transport-name" data-testid="name">
                      <InkPicture src={goodsArt(key)} alt="" size={ROW_ICON} />{commodityName(key)}
                    </label>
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
                    <span className="transport-amount">
                      {set ? (savedAboveSupply ? `Set: ${cap}` : `${cap} / ${max}`) : `Auto: ${scheduled}`}
                    </span>
                    {set && (
                      <button type="button" className="btn btn-sm" aria-label={`Auto ${commodityName(key)}`} onClick={() => {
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
      </div>
    </Modal>
  );
};

export default TransportAllocationModal;

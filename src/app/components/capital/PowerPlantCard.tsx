"use client";
import React from "react";
import type { Order, ValidationResult } from "@/engine";
import { MaterialType } from "@/types/Resource";
import { InkPicture } from "../art/ArtPicture";
import { LABOUR_ART, buildingArt, goodsArt } from "../art/inkArt";
import type { PowerPlantView } from "./capitalView";
import styles from "./Capital.module.css";

interface PowerPlantCardProps {
  view: PowerPlantView;
  nationId: string;
  submitOrder: (order: Order) => ValidationResult;
}

/**
 * FR-687: the Power Plant in the Industry section, after the production buildings. It burns Fuel for labour the same
 * turn (FR-686): the amount control sets the standing order, up to the capacity in service; Build/Expand pays lumber
 * and steel like any building (FR-685).
 */
export const PowerPlantCard: React.FC<PowerPlantCardProps> = ({ view, nationId, submitOrder }) => {
  const built = view.capacity > 0;
  return (
    <section className={styles.card} data-testid="building-powerPlant" aria-label="Power Plant">
      <header className={styles.cardHeader}>
        <h3 className={styles.cardTitle}>
          <InkPicture src={buildingArt("powerPlant")} alt="" inline className={styles.buildingPicture} />Power Plant
        </h3>
        <span className={styles.capacity} data-testid="capacity">
          {built ? `Capacity ${view.capacity}` : "Not built"}
          {view.pendingCapacity > 0 && <span className={styles.pending}> (+{view.pendingCapacity} next turn)</span>}
        </span>
      </header>
      <div className={styles.output} data-testid="output-power">
        <div className={styles.outputName}>
          <InkPicture src={LABOUR_ART} alt="" inline />Labour from Fuel
        </div>
        <ul className={styles.inputs} aria-label="Power needs">
          <li className={view.fuelInStock > 0 ? styles.input : styles.inputMissing} data-testid="input-fuel">
            <InkPicture src={goodsArt(MaterialType.Fuel)} alt="" inline />
            {`1 Fuel for ${view.labourPerFuel} labour (${view.fuelInStock})`}
          </li>
        </ul>
        {built && (
          <div className={styles.amount}>
            <button
              className={styles.stepButton}
              aria-label="Less Fuel burned"
              disabled={view.fuel <= 0}
              onClick={() => submitOrder({ kind: "setPowerPlant", nationId, fuel: Math.max(0, view.burned - 1) })}
            >
              −
            </button>
            <span className={styles.amountValue} data-testid="order-power">{`${view.burned} of ${view.capacity}`}</span>
            <button
              className={styles.stepButton}
              aria-label="More Fuel burned"
              disabled={view.burned >= view.capacity || view.burned >= view.fuelInStock}
              onClick={() => submitOrder({ kind: "setPowerPlant", nationId, fuel: view.burned + 1 })}
            >
              +
            </button>
          </div>
        )}
        {view.fuel > view.burned && (
          <p className={styles.shortNote} data-testid="short-power">{`Order ${view.fuel}: only ${view.burned} Fuel in the warehouse`}</p>
        )}
        {view.power > 0 && <p className={styles.note} data-testid="power-labour">{`+${view.power} labour this turn`}</p>}
      </div>
      <div className={styles.actionRow}>
        <button
          className={styles.expandButton}
          aria-label={built || view.pendingCapacity > 0 ? "Expand Power Plant" : "Build Power Plant"}
          onClick={() => submitOrder({ kind: "expandPowerPlant", nationId })}
        >
          {`${built || view.pendingCapacity > 0 ? "Expand" : "Build"} to ${view.expansion.to} (${view.expansion.lumber} Lumber, ${view.expansion.steel} Steel)`}
        </button>
        <button
          className={styles.cancelButton}
          aria-label="Cancel expansion of Power Plant"
          disabled={view.pendingCapacity <= 0}
          onClick={() => submitOrder({ kind: "expandPowerPlant", nationId, delta: -1 })}
        >
          Cancel
        </button>
      </div>
    </section>
  );
};

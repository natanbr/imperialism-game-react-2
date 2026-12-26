"use client";
import React from "react";
import type { Order, ValidationResult } from "@/engine";
import { BUILDING_TEXT } from "../gameText";
import { InkPicture } from "../art/ArtPicture";
import { buildingArt, goodsArt } from "../art/inkArt";
import type { BuildingCardView } from "./capitalView";
import styles from "./Capital.module.css";

interface ProductionCardProps {
  card: BuildingCardView;
  nationId: string;
  submitOrder: (order: Order) => ValidationResult;
}

/**
 * One production building: capacity, Expand, and per output its inputs and amount control (FR-046).
 * The control shows what will really be made, of the most that can be ordered (FR-119): "−" and "+"
 * step from the planned amount, so a standing order the stock no longer covers is cleared in one press.
 * The head shows the building's picture at 44 px (FR-565), each output and input its goods pictures (FR-331). The name
 * is an h3: the card sits right under the dialog's h2 title, as the Industry section has no heading of its own.
 */
export const ProductionCard: React.FC<ProductionCardProps> = ({ card, nationId, submitOrder }) => {
  const name = BUILDING_TEXT[card.building];
  const { building, expansion } = card;

  return (
    <section className={styles.card} data-testid={`building-${building}`} aria-label={name}>
      <header className={styles.cardHeader}>
        <h3 className={styles.cardTitle}>
          <InkPicture src={buildingArt(building)} alt="" inline className={styles.buildingPicture} />{name}
        </h3>
        <span className={styles.capacity} data-testid="capacity">
          {card.unlimited ? "No limit" : `Capacity ${card.capacity}`}
          {card.pendingCapacity > 0 && <span className={styles.pending}> (+{card.pendingCapacity} next turn)</span>}
        </span>
      </header>

      {card.outputs.map((out) => (
        <div key={out.output} className={styles.output} data-testid={`output-${out.output}`}>
          <div className={styles.outputName} data-testid="output-name">
            <InkPicture src={goodsArt(out.output)} alt="" inline />{out.name}
          </div>
          <ul className={styles.inputs} aria-label={`${out.name} needs`}>
            {out.inputs.map((input) => (
              <li
                key={input.key}
                className={input.missing ? styles.inputMissing : styles.input}
                data-testid={`input-${input.key}`}
                data-missing={input.missing ? "true" : undefined}
                title={out.acceptsInputs && input.missing ? "Not enough in the warehouse for one batch" : undefined}
              >
                {input.missing && <span aria-hidden="true">✗ </span>}
                {input.types.map((type) => (
                  <InkPicture key={type} src={goodsArt(type)} alt="" inline />
                ))}
                {out.acceptsInputs ? `${input.label} (${input.stock})` : `${input.label} (${input.stock} in warehouse, 0 available for production)`}
              </li>
            ))}
            {out.singleInputs && (
              <li className={styles.input} data-testid="single-can">{`or 1 can: ${out.singleInputs.map((input) => input.label).join(", ")}`}</li>
            )}
          </ul>
          <div className={styles.amount}>
            <button
              className={styles.stepButton}
              aria-label={`Less ${out.name}`}
              disabled={out.order <= 0}
              onClick={() => submitOrder({ kind: "setProduction", nationId, building, output: out.output, amount: Math.max(0, out.planned - out.batch) })}
            >
              −
            </button>
            <span className={styles.amountValue} data-testid={`order-${out.output}`}>
              {`${out.planned} of ${out.max}`}
            </span>
            <button
              className={styles.stepButton}
              aria-label={`More ${out.name}`}
              disabled={out.planned + out.batch > out.max}
              onClick={() => submitOrder({ kind: "setProduction", nationId, building, output: out.output, amount: out.planned + out.batch })}
            >
              +
            </button>
          </div>
          {out.short && (
            <p className={styles.shortNote} data-testid={`short-${out.output}`}>
              {out.acceptsInputs
                ? `Order ${out.order}: only ${out.planned} can be made (short of ${out.short})`
                : `Order ${out.order}: waiting for an oil supply`}
            </p>
          )}
        </div>
      ))}

      {expansion && (
        <div className={styles.actionRow}>
          <button
            className={styles.expandButton}
            aria-label={`Expand ${name}`}
            onClick={() => submitOrder({ kind: "expandBuilding", nationId, building })}
          >
            {`Expand to ${expansion.to} (${expansion.lumber} Lumber, ${expansion.steel} Steel)`}
          </button>
          <button
            className={styles.cancelButton}
            aria-label={`Cancel expansion of ${name}`}
            disabled={card.pendingCapacity <= 0}
            onClick={() => submitOrder({ kind: "expandBuilding", nationId, building, delta: -1 })}
          >
            Cancel
          </button>
        </div>
      )}
    </section>
  );
};

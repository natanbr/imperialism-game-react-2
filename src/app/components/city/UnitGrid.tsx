"use client";
import React, { useId, useState } from "react";
import type { Order } from "@/engine";
import { InkPicture } from "../art/ArtPicture";
import { money } from "../gameText";
import type { UnitAction, UnitGridItem, UnitGridView, UnitInput } from "./unitGridView";
import styles from "./UnitGrid.module.css";

const inputWords = (input: UnitInput) => `${input.label}: ${input.need} needed, ${input.left} left${input.left < input.need ? ", short" : ""}`;

/** FR-1056: one cost input as a 48 px picture over "need (left)", faded and marked ✗ when short. */
const InputItem: React.FC<{ input: UnitInput }> = ({ input }) => {
  const short = input.left < input.need;
  const words = inputWords(input);
  return (
    <li className={`${styles.input} ${short ? styles.short : ""}`} data-testid={`input-${input.key}`} data-short={short ? "true" : undefined} title={words}>
      <InkPicture src={input.picture} alt="" size={48} className={styles.inputPicture} />
      <span className={styles.inputAmount} aria-hidden="true">
        {short && <span className={styles.shortMark}>✗ </span>}
        <span data-testid="input-amount">{`${input.need} (${input.left})`}</span>
      </span>
      <span className={styles.srOnly}>{words}</span>
    </li>
  );
};

/** FR-1056: the selected item's info panel, at the left of the tiles (above them in a narrow window). */
const Info: React.FC<{ item: UnitGridItem }> = ({ item }) => {
  const headingId = useId();
  return (
    <section className={styles.info} aria-labelledby={headingId} data-testid="unit-info">
      <div className={styles.infoHead}>
        <h3 id={headingId} className={styles.infoName}>{item.name}</h3>
        <p className={styles.subtitle} data-testid="unit-subtitle">{item.subtitle}</p>
      </div>
      {/* The original's stat block: the stats, the portrait beside them */}
      <div className={styles.statBlock}>
        <dl className={styles.stats} data-testid="unit-stats">
          {item.stats.map((stat) => (
            <div key={stat.label} className={stat.muted ? styles.muted : undefined} data-muted={stat.muted ? "true" : undefined}>
              <dt>{stat.label}</dt>
              <dd>{stat.value}</dd>
            </div>
          ))}
        </dl>
        <InkPicture src={item.picture} alt="" size={112} className={styles.infoPicture} testId="unit-info-picture" />
      </div>
      {item.statsNote && <p className={styles.statsNote} data-testid="unit-stats-note">{item.statsNote}</p>}
      {item.description && <p className={styles.description} data-testid="unit-description">{item.description}</p>}
      <div className={styles.cost}>
        <span className={styles.costLabel} aria-hidden="true">Cost</span>
        <ul className={styles.inputs} aria-label="Cost">
          {item.inputs.map((input) => (
            <InputItem key={input.key} input={input} />
          ))}
        </ul>
        <p className={styles.priceRow}>
          {item.price !== undefined && (
            <span className={`${styles.price} ${item.priceShort ? styles.short : ""}`} title={item.priceShort ? "Not enough money for one more" : undefined}>
              {item.priceShort && <span className={styles.shortMark} aria-hidden="true">✗ </span>}
              <span data-testid="unit-price" data-short={item.priceShort ? "true" : undefined}>{money(item.price)}</span>
              {item.priceShort && <span className={styles.srOnly}>, short</span>}
            </span>
          )}
          <span className={styles.ordered} data-testid="unit-ordered">{`${item.orderedLabel}: ${item.ordered}`}</span>
        </p>
      </div>
      {item.notes.map((note) => (
        <p key={note} className={styles.note} data-testid="unit-note">{note}</p>
      ))}
      {item.more.refusal && (
        <p className={styles.refusal} data-testid="unit-refusal">{`Cannot ${item.verb} one more: ${item.more.refusal}`}</p>
      )}
    </section>
  );
};

/** The original's arrows: "−" or "+", disabled with its reason when the engine would refuse its Order. */
const StepButton: React.FC<{ action: UnitAction; sign: "−" | "+"; onPress: (order: Order) => void }> = ({ action, sign, onPress }) => {
  const reasonId = useId();
  const refused = !action.order;
  return (
    <>
      <button
        type="button"
        className={styles.step}
        aria-label={action.label}
        title={action.refusal}
        aria-describedby={refused && action.refusal ? reasonId : undefined}
        disabled={refused}
        onClick={() => action.order && onPress(action.order)}
      >
        <span aria-hidden="true">{sign}</span>
      </button>
      {refused && action.refusal && (
        <span id={reasonId} hidden>
          {action.refusal}
        </span>
      )}
    </>
  );
};

/** FR-1055: one tile: the item's picture as its select button, then "−", the count ordered this turn and "+". */
const Tile: React.FC<{ item: UnitGridItem; selected: boolean; onSelect: () => void; submit: (order: Order) => void }> = ({ item, selected, onSelect, submit }) => {
  const press = (order: Order) => {
    onSelect();
    submit(order);
  };
  return (
    <li className={`${styles.tile} ${selected ? styles.selected : ""}`} data-testid={`tile-${item.key}`}>
      <button type="button" className={styles.select} aria-label={item.name} aria-pressed={selected} title={item.name} onClick={onSelect}>
        <InkPicture src={item.picture} alt="" size={80} className={styles.tilePicture} />
        <span className={styles.tileName} aria-hidden="true">{item.name}</span>
      </button>
      <div className={styles.counter}>
        <StepButton action={item.less} sign="−" onPress={press} />
        <span className={`${styles.count} ${item.ordered > 0 ? styles.countActive : ""}`} data-testid={`count-${item.key}`}>
          {item.ordered}
        </span>
        <StepButton action={item.more} sign="+" onPress={press} />
      </div>
    </li>
  );
};

/**
 * FR-1055 (roadmap G4 to G6, the original Armory): the one layout of the Armoury, University and Trade School: an info panel
 * for the selected item and a grid of tiles with large pictures and the original's − count + arrows. Every arrow sends the
 * item's Order through `submitOrder`; the engine judges it.
 */
export const UnitGrid: React.FC<{ view: UnitGridView; submitOrder: (order: Order) => unknown }> = ({ view, submitOrder }) => {
  const [selectedKey, setSelectedKey] = useState(view.items[0]?.key);
  const selected = view.items.find((item) => item.key === selectedKey) ?? view.items[0];
  if (!selected) return null;
  const tile = (item: UnitGridItem) => (
    <Tile key={item.key} item={item} selected={item.key === selected.key} onSelect={() => setSelectedKey(item.key)} submit={(order) => submitOrder(order)} />
  );
  return (
    <div className={styles.grid} data-testid="unit-grid">
      <Info item={selected} />
      {view.groups ? (
        // FR-1209: one labelled list per group (the Shipyard's Cargo ships and Warships), the whole named as the one list was
        <div role="group" aria-label={view.label} className={styles.groups} data-testid="unit-tiles">
          {view.groups.map((group) => (
            <section key={group.label} className={styles.group}>
              <h4 className={styles.groupHeading}>{group.label}</h4>
              <ul className={styles.tiles} aria-label={group.label}>
                {group.keys.flatMap((key) => view.items.filter((item) => item.key === key)).map(tile)}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <ul className={styles.tiles} aria-label={view.label} data-testid="unit-tiles">
          {view.items.map(tile)}
        </ul>
      )}
    </div>
  );
};

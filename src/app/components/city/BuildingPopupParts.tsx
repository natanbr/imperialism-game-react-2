"use client";
import React, { useId } from "react";
import type { WarehouseCommodities } from "@/types/Resource";
import { InkPicture } from "../art/ArtPicture";
import { LABOUR_ART, goodsArt } from "../art/inkArt";
import { commodityName } from "../gameText";
import { useSliderDraft } from "../useSliderDraft";
import type { EquationInput } from "./buildingPopup";
import styles from "./City.module.css";

/** FR-1042: the equation's pictures, at least 48 px. */
export const EQUATION_PX = 52;
/** FR-1043: a product row's picture, at least 32 px. */
export const ROW_PX = 40;
/** A term of up to this many units repeats its picture, as the original does; a larger one is "N ×" and one picture. */
const MAX_REPEAT = 3;

/** One side's pictures: `amount` times the picture, or "N ×" and one (always so for an output); alternatives joined by "/". */
const Term: React.FC<{ pictures: readonly string[]; amount: number; title?: string; missing?: boolean; stock?: number; once?: boolean }> = ({ pictures, amount, title, missing, stock, once = false }) => {
  const repeat = !once && pictures.length === 1 && amount <= MAX_REPEAT ? amount : 1;
  return (
    <span className={styles.term} title={title} data-missing={missing ? "true" : undefined}>
      {repeat === 1 && amount > 1 && <span className={styles.termCount}>{`${amount} ×`}</span>}
      {Array.from({ length: repeat }, (_, i) =>
        pictures.map((src, j) => (
          <React.Fragment key={`${i}-${j}`}>
            {j > 0 && <span className={styles.termOr}>/</span>}
            <InkPicture src={src} alt="" size={EQUATION_PX} className={styles.termPicture} />
          </React.Fragment>
        ))
      )}
      {stock !== undefined && <span className={styles.termStock}>{missing ? `✗ ${stock}` : stock}</span>}
    </span>
  );
};

export interface EquationProps {
  /** The sentence, the equation's accessible name. */
  text: string;
  labour: number;
  /** FR-1089: the free labour the City HUD shows, under the labour term as each input's stock is under it. */
  labourFree?: number;
  inputs: readonly (EquationInput & { stock?: number; missing?: boolean })[];
  /** Each output's pictures and its units; outputs are alternatives ("/"). */
  outputs: readonly { pictures: readonly string[]; amount: number }[];
}

/**
 * FR-1042: the recipe "equation" in large pictures, as the owner's sketch and the original's Railyard draw it: labour +
 * inputs => outputs. Under each input the stock it is made from (✗ when short of one batch). One image to assistive
 * technology, named by its sentence.
 */
export const Equation: React.FC<EquationProps> = ({ text, labour, labourFree, inputs, outputs }) => {
  const left: React.ReactNode[] = [];
  if (labour > 0) {
    const short = labourFree !== undefined && labourFree < labour;
    left.push(
      <Term
        key="labour"
        pictures={[LABOUR_ART]}
        amount={labour}
        stock={labourFree}
        missing={short}
        title={labourFree === undefined ? `${labour} labour` : `${labour} labour (${labourFree} free${short ? ", not enough for one batch" : ""})`}
      />
    );
  }
  for (const input of inputs) {
    const names = input.types.map(commodityName).join(" or ");
    left.push(
      <Term
        key={input.types.join("-")}
        pictures={input.types.map((t) => goodsArt(t as WarehouseCommodities))}
        amount={input.amount}
        missing={input.missing}
        stock={input.stock}
        title={input.stock === undefined ? `${input.amount} ${names}` : `${input.amount} ${names} (${input.stock} in the warehouse${input.missing ? ", not enough for one batch" : ""})`}
      />
    );
  }
  return (
    <div className={styles.equation} role="img" aria-label={text} data-testid="equation">
      {left.map((term, i) => (
        <React.Fragment key={i}>
          {i > 0 && <span className={styles.equationSign}>+</span>}
          {term}
        </React.Fragment>
      ))}
      <span className={styles.equationArrow}>⇒</span>
      {outputs.map((out, i) => (
        <React.Fragment key={i}>
          {i > 0 && <span className={styles.equationOr}>/</span>}
          <Term pictures={out.pictures} amount={out.amount} once />
        </React.Fragment>
      ))}
    </div>
  );
};

interface AmountRowProps {
  testId: string;
  picture: string;
  name: string;
  /** The amount the engine holds now (what is made, or ordered). */
  value: number;
  max: number;
  step?: number;
  /** Sends the product's order with a new amount; the row shows `value` again once the engine has answered. */
  onChange: (value: number) => unknown;
  /**
   * The standing order, when it can exceed `value` (an order the stock cannot fill). While it does, the slider stays
   * enabled and a small Clear icon (`clearLabel`) sends 0, so an order that makes nothing never blocks the building.
   */
  order?: number;
  /** The Clear icon's accessible name; "Clear <name> order" by default. */
  clearLabel?: string;
  /** Beside the name, small: "3 in service". */
  aside?: React.ReactNode;
  /** Under the row: why less is made than ordered. */
  note?: React.ReactNode;
}

/**
 * FR-1043: one product: its picture, its name and a draggable amount from 0 to the most that can be ordered, with the
 * amount beside it. While the slider is dragged the amount is only shown; it is sent once, on release (pointer up,
 * touch end, the input's change, a key up or leaving the slider), so a drag is one order. A refused order leaves the
 * engine's amount, and the slider snaps back to it.
 */
export const AmountRow: React.FC<AmountRowProps> = ({ testId, picture, name, value, max, step = 1, onChange, order, clearLabel, aside, note }) => {
  const id = useId();
  const { input, shown, setDraft, commit } = useSliderDraft(value, onChange);
  const top = Math.max(max, value, shown);
  const fill = top > 0 ? `${(shown / top) * 100}%` : "0%";
  const clearable = order !== undefined && order > value;
  return (
    <div className={styles.amountRow} data-testid={testId}>
      <label className={styles.amountName} htmlFor={id}>
        <InkPicture src={picture} alt="" size={ROW_PX} />
        <span>{name}</span>
        {aside}
      </label>
      <span className={styles.amountBound} aria-hidden="true">0</span>
      <input
        ref={input}
        id={id}
        type="range"
        className={styles.slider}
        style={{ "--fill": fill } as React.CSSProperties}
        min={0}
        max={top}
        step={step}
        value={shown}
        disabled={top <= 0 && !clearable}
        aria-label={`${name} amount`}
        aria-valuetext={`${shown} of ${top}`}
        onChange={(event) => {
          // The release's change event is the native listener's; here only the steps of a drag
          if (event.nativeEvent.type === "change") return;
          setDraft(Number(event.target.value));
        }}
        onPointerUp={commit}
        onTouchEnd={commit}
        onKeyUp={commit}
        onBlur={commit}
      />
      <span className={styles.amountBound} aria-hidden="true">{top}</span>
      <output className={styles.amountValue} htmlFor={id} data-testid={`${testId}-value`}>{shown}</output>
      {clearable && (
        <button
          type="button"
          className={styles.amountClear}
          aria-label={clearLabel ?? `Clear ${name} order`}
          title={`${clearLabel ?? `Clear ${name} order`} (${order} ordered)`}
          data-testid={`${testId}-clear`}
          onClick={() => onChange(0)}
        >
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
            <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
      )}
      {note && <p className={styles.amountNote}>{note}</p>}
    </div>
  );
};

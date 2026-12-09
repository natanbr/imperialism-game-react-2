"use client";
import React, { useId } from "react";
import type { WarehouseCommodities } from "@/types/Resource";
import { InkPicture } from "../art/ArtPicture";
import { LABOUR_ART, goodsArt } from "../art/inkArt";
import { commodityName } from "../gameText";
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
  inputs: readonly (EquationInput & { stock?: number; missing?: boolean })[];
  /** Each output's pictures and its units; outputs are alternatives ("/"). */
  outputs: readonly { pictures: readonly string[]; amount: number }[];
}

/**
 * FR-1042: the recipe "equation" in large pictures, as the owner's sketch and the original's Railyard draw it: labour +
 * inputs => outputs. Under each input the stock it is made from (✗ when short of one batch). One image to assistive
 * technology, named by its sentence.
 */
export const Equation: React.FC<EquationProps> = ({ text, labour, inputs, outputs }) => {
  const left: React.ReactNode[] = [];
  if (labour > 0) left.push(<Term key="labour" pictures={[LABOUR_ART]} amount={labour} title={`${labour} labour`} />);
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
  value: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  /** Beside the name, small: "3 in service". */
  aside?: React.ReactNode;
  /** Under the row: why less is made than ordered. */
  note?: React.ReactNode;
}

/**
 * FR-1043: one product: its picture, its name and a draggable amount from 0 to the most that can be ordered, with the
 * amount beside it. Every change sends the product's order with the new amount (the caller's `onChange`).
 */
export const AmountRow: React.FC<AmountRowProps> = ({ testId, picture, name, value, max, step = 1, onChange, aside, note }) => {
  const id = useId();
  const top = Math.max(max, value);
  const fill = top > 0 ? `${(value / top) * 100}%` : "0%";
  return (
    <div className={styles.amountRow} data-testid={testId}>
      <label className={styles.amountName} htmlFor={id}>
        <InkPicture src={picture} alt="" size={ROW_PX} />
        <span>{name}</span>
        {aside}
      </label>
      <span className={styles.amountBound} aria-hidden="true">0</span>
      <input
        id={id}
        type="range"
        className={styles.slider}
        style={{ "--fill": fill } as React.CSSProperties}
        min={0}
        max={top}
        step={step}
        value={value}
        disabled={top <= 0}
        aria-label={`${name} amount`}
        aria-valuetext={`${value} of ${top}`}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (next !== value) onChange(next);
        }}
      />
      <span className={styles.amountBound} aria-hidden="true">{top}</span>
      <output className={styles.amountValue} htmlFor={id} data-testid={`${testId}-value`}>{value}</output>
      {note && <p className={styles.amountNote}>{note}</p>}
    </div>
  );
};

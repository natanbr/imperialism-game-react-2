import React, { useId, useRef, useState } from "react";
import type { ValidationResult } from "@/engine";
import { InkPicture } from "../art/ArtPicture";
import { MARKET_ART } from "../art/inkArt";
import { useSliderDraft } from "../useSliderDraft";
import { orderedSide, type BoardRowView, type TradeSide } from "./boardView";
import { Stepper } from "./Stepper";
import styles from "./Market.module.css";

const SIDE_NAME: Record<TradeSide, string> = { buy: "Buy", sell: "Sell" };

interface SideButtonProps {
  side: TradeSide;
  name: string;
  pressed: boolean;
  refusal?: string;
  /** What to know before the press while it is open: the debt a purchase would make (FR-605). */
  warning?: string;
  onPress: () => void;
  ref: React.Ref<HTMLButtonElement>;
}

/**
 * FR-1670: Buy or Sell. A press the game would refuse sends nothing: the button is faint with the "not allowed" cursor and
 * its reason as its tooltip and description (FR-1140's rule), shown beside it on focus or a press, as a refused "+" (FR-578).
 */
const SideButton: React.FC<SideButtonProps> = ({ side, name, pressed, refusal, warning, onPress, ref }) => {
  const reasonId = useId();
  const [reasonShown, setReasonShown] = useState(false);
  const reason = refusal ?? warning;
  return (
    <span className={styles.orderSlot} data-side={side}>
      <button
        ref={ref}
        type="button"
        className={styles.orderTab}
        data-side={side}
        aria-pressed={pressed}
        aria-label={`${SIDE_NAME[side]} ${name}`}
        aria-disabled={refusal ? true : undefined}
        aria-describedby={reason ? reasonId : undefined}
        title={reason ?? (pressed ? "Press again to cancel this order" : undefined)}
        onClick={() => (refusal ? setReasonShown(true) : onPress())}
        onFocus={refusal ? () => setReasonShown(true) : undefined}
        onBlur={() => setReasonShown(false)}
        onMouseLeave={(e) => {
          if (document.activeElement !== e.currentTarget) setReasonShown(false);
        }}
      >
        <InkPicture src={MARKET_ART[side]} alt="" inline />
        <span className={styles.orderTabName}>{SIDE_NAME[side]}</span>
      </button>
      {reason && (
        <span id={reasonId} className={styles.stepReason} hidden={!refusal || !reasonShown} data-testid={`${side}-reason`}>
          {reason}
        </span>
      )}
    </span>
  );
};

interface AmountProps {
  side: TradeSide;
  row: BoardRowView;
  onChange: (amount: number) => unknown;
}

/**
 * FR-1696 (FR-1672's amount, as the original's): the number, then a slider to the most that can be ordered between two arrows.
 * After it, only when there is something to say, why the order may come back (FR-1678), what it lacks (FR-1694) or the debt (FR-605).
 */
const Amount: React.FC<AmountProps> = ({ side, row, onChange }) => {
  const buying = side === "buy";
  const value = buying ? row.bid : row.offer;
  const max = Math.max(value, buying ? row.bidMax : row.offerMax);
  const { input, shown, setDraft, commit } = useSliderDraft(value, onChange);
  const top = Math.max(max, shown);
  const warningId = useId();
  const warning = buying ? row.purchaseWarning : undefined;
  const note = [row.waiting?.text, row.orderNote].filter(Boolean).join(". ");
  return (
    <div className={styles.orderAmount}>
      <Stepper
        label={SIDE_NAME[side]}
        name={row.name}
        value={shown}
        testId={buying ? "bid" : "offer"}
        moreRefusal={buying ? row.bidMoreRefusal : row.offerMoreRefusal}
        focusableRefusal
        onChange={onChange}
        describedById={warning && warningId}
      >
        <input
          ref={input}
          type="range"
          className={styles.orderSlider}
          style={{ "--fill": `${top > 1 ? ((shown - 1) / (top - 1)) * 100 : 100}%` } as React.CSSProperties}
          min={1}
          max={top}
          value={shown}
          disabled={top <= 1}
          title={`${shown} of ${top}`}
          aria-label={`${row.name} to ${side}`}
          aria-valuetext={`${shown} of ${top}`}
          onChange={(event) => {
            // The release's change event is the hook's native listener's; here only the steps of a drag
            if (event.nativeEvent.type === "change") return;
            setDraft(Number(event.target.value));
          }}
          onPointerUp={commit}
          onTouchEnd={commit}
          onKeyUp={commit}
          onBlur={commit}
        />
      </Stepper>
      {(note || warning) && (
        <span className={styles.orderNotes}>
          {note && <span data-testid="order-note">{note}</span>}
          {warning && <span id={warningId} data-testid="bid-note">{warning}</span>}
        </span>
      )}
    </div>
  );
};

interface RowOrderProps {
  row: BoardRowView;
  onBuy: (amount: number) => ValidationResult;
  onSell: (amount: number) => ValidationResult;
  /** The cells between the Order and the Amount: the price and what is available. */
  children: React.ReactNode;
}

/**
 * FR-1670 to FR-1672 (owner, 2026-12-30: "should be none by default ... I like the way it was setup in original game"; rules
 * 11 section 1): the row's Order and Amount cells. No order until Buy or Sell is pressed, and nothing in the Amount cell then.
 * Buy starts with one unit, Sell with the most the open minors want, else with all that can be sold, as the original's Offer; the pressed button cancels its
 * order, the other one takes it back and orders its own side (a row is bought or sold, never both, FR-062).
 */
export const RowOrder: React.FC<RowOrderProps> = ({ row, onBuy, onSell, children }) => {
  const side = orderedSide(row);
  const buttons = { buy: useRef<HTMLButtonElement>(null), sell: useRef<HTMLButtonElement>(null) };
  const send = { buy: onBuy, sell: onSell };
  const press = (next: TradeSide) => () => {
    if (side && !send[side](0).ok) return;
    if (side !== next) send[next](next === "buy" ? 1 : row.offerStart);
  };
  const change = (amount: number) => {
    if (!side) return;
    // The controls go with the order, so the focus returns to the button that gave it
    if (send[side](amount).ok && amount <= 0) buttons[side].current?.focus();
  };
  const cancelWaiting = (waiting: TradeSide) => () => {
    if (send[waiting](0).ok) buttons[waiting].current?.focus();
  };
  return (
    <>
      <td className={styles.orderGroove} data-testid="order">
        <span role="group" aria-label={`Order for ${row.name}`} className={styles.orderButtons}>
          <SideButton ref={buttons.buy} side="buy" name={row.name} pressed={side === "buy"} refusal={row.buyRefusal}
            warning={side === "buy" ? undefined : row.purchaseWarning} onPress={press("buy")} />
          <SideButton ref={buttons.sell} side="sell" name={row.name} pressed={side === "sell"} refusal={row.sellRefusal} onPress={press("sell")} />
        </span>
      </td>
      {children}
      <td className={styles.orderCell} data-testid="amount">
        {side ? <Amount key={side} side={side} row={row} onChange={change} /> : row.waiting ? (
          // FR-1694: a trade that stands but found nothing to place this turn
          <span className={styles.waiting} data-testid="waiting">
            {row.waiting.text}
            <button type="button" className={styles.plainButton} aria-label={`Cancel the order to ${row.waiting.side} ${row.name}`} onClick={cancelWaiting(row.waiting.side)}>
              Cancel
            </button>
          </span>
        ) : <span className={styles.srOnly}>No order</span>}
      </td>
    </>
  );
};

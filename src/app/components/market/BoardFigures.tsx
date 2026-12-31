import React from "react";
import { InkPicture } from "../art/ArtPicture";
import { shipArt } from "../art/inkArt";
import { money } from "../gameText";
import type { BoardView } from "./boardView";
import styles from "./Market.module.css";

const Figure: React.FC<{ testId: string; label: string; title: string; strong?: boolean; full?: boolean; children: React.ReactNode }> = ({ testId, label, title, strong, full, children }) => (
  <span className={`${styles.figure} ${strong ? styles.figureStrong : ""}`} data-testid={testId} data-full={full ? "true" : undefined} title={title}>
    <span className={styles.figureLabel}>{label}</span> <strong>{children}</strong>
  </span>
);

/** The sum's sign between two figures; the figures' names carry the meaning for assistive technology. */
const Sign: React.FC<{ children: string }> = ({ children }) => (
  <span className={styles.figureSign} aria-hidden="true">
    {children}
  </span>
);

/**
 * FR-1695 (as the original's ship at the board's edge): what limits the orders, beside the rows: the holds, the goods we buy
 * and the money left.
 */
export const BoardSide: React.FC<{ view: BoardView }> = ({ view }) => (
  <aside className={styles.boardSide} aria-label="What we can still order" data-testid="board-status">
    <InkPicture src={shipArt("indiaman")} alt="" width={140} height={98} className={styles.holdsShip} />
    <Figure testId="market-holds" label={view.holdsLabel} title={view.holdsTitle} full={view.bidHoldsFree <= 0}>{view.holdsText}</Figure>
    <Figure testId="market-bids" label="Goods we buy" title="At most this many different goods can be bought in one turn" full={view.bids.used >= view.bids.max}>{`${view.bids.used} of ${view.bids.max}`}</Figure>
    <Figure testId="market-power" label="Left to spend" title="Cash plus available credit after this turn's purchases" strong>{money(view.buyingPower)}</Figure>
  </aside>
);

/** FR-1695 (FR-1673's sum, now in the Details): how the money left comes about, and what the sales may bring. */
export const BoardSum: React.FC<{ view: BoardView }> = ({ view }) => (
  <div className={styles.statusBar} data-testid="board-sum">
    <Figure testId="market-cash" label="Cash before orders" title="The treasury before this turn's purchases">{money(view.cash)}</Figure>
    {view.creditLimit !== undefined && (
      <>
        <Sign>+</Sign>
        <Figure testId="market-credit" label="Credit" title="What the bank lends us at most">{money(view.creditLimit)}</Figure>
      </>
    )}
    <Sign>−</Sign>
    <Figure testId="market-committed" label="Purchases" title="Set aside for this turn's purchases at the board price; End Turn settles them at this turn's price and pays back any unit not bought">
      {money(view.committed)}
    </Figure>
    <Sign>=</Sign>
    <Figure testId="market-left" label="Left to spend" title="Cash plus available credit after this turn's purchases" strong>{money(view.buyingPower)}</Figure>
    <span className={styles.figureGap} aria-hidden="true" />
    <Figure testId="market-sales" label="Sales, if all sell" title="What our sales bring at the board price if every unit finds a buyer; paid at End Turn">{money(view.sales)}</Figure>
  </div>
);

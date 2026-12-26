"use client";
import React, { useEffect, useId, useMemo, useState } from "react";
import { countryName, offerAdvice, type OfferSheet } from "@/engine";
import { isMinorNation } from "@/engine/world/countries";
import { knownFreightPlan } from "@/engine/systems/freightForecast";
import { useGameStore } from "../store/rootStore";
import type { PendingTurn } from "../store/gameSlice";
import { InkPicture } from "./art/ArtPicture";
import { goodsArt, UI_ART } from "./art/inkArt";
import { Card, BannerFigure } from "./card/Card";
import { commodityName, dateText, money } from "./gameText";
import { MarketBook } from "./market/MarketBook";
import { marketBookView } from "./market/marketBookView";
import { offerSheetView, type OfferSheetView } from "./market/offerSheetView";
import { NationFlag } from "./NationFlag";
import screen from "./card/ScreenSwitch.module.css";
import styles from "./OfferSheet.module.css";

/** The paper: the offer and our answer to it. One per sheet, so the units start at the bid's number each time. */
const Sheet: React.FC<{ sheet: OfferSheet; view: OfferSheetView; noMore: boolean; onNoMore: (noMore: boolean) => void }> = ({ sheet, view, noMore, onNoMore }) => {
  const answer = useGameStore((s) => s.answerOfferSheet);
  const [amount, setAmount] = useState(sheet.suggested);
  const goods = commodityName(sheet.commodity);
  const unitsId = useId();
  const limitId = useId();
  const atMost = amount >= sheet.most;
  const set = (n: number) => setAmount(Math.max(0, Math.min(sheet.most, Number.isFinite(n) ? Math.floor(n) : 0)));
  return (
    <form className={styles.sheet} data-testid="offer-sheet" onSubmit={(e) => {
      e.preventDefault();
      answer(sheet, amount, noMore);
    }}>
      <InkPicture src={goodsArt(sheet.commodity)} alt="" size={88} />
      <p className={styles.offer} data-testid="offer-sheet-text">
        <span><NationFlag nationId={sheet.sellerId} />{view.lines[0]}</span>{" "}
        <strong>{view.lines[1]}</strong>{" "}
        <span>{view.lines[2]}</span>
      </p>
      <div className={styles.purchase}>
        <label htmlFor={unitsId}>Purchase</label>
        <button type="button" className={styles.step} aria-label="One unit less" disabled={amount <= 0} onClick={() => set(amount - 1)}>−</button>
        <input id={unitsId} className={styles.units} type="number" inputMode="numeric" min={0} max={sheet.most} step={1} value={amount}
          data-initial-focus="" aria-describedby={view.limitText ? limitId : undefined}
          onFocus={(e) => e.currentTarget.select()} onChange={(e) => set(e.currentTarget.valueAsNumber)} />
        <button type="button" className={styles.step} aria-label="One unit more" disabled={atMost}
          title={atMost ? view.limitText ?? "That is all they offer" : undefined} onClick={() => set(amount + 1)}>+</button>
        <span>{amount === 1 ? "unit" : "units"}</span>
      </div>
      <p className={styles.cost} data-testid="offer-sheet-cost">Cost {money(amount * sheet.unitPrice)}</p>
      {view.limitText && <p id={limitId} className={styles.limit}>{view.limitText}</p>}
      <label className={styles.noMore}>
        <input type="checkbox" checked={noMore} onChange={(e) => onNoMore(e.currentTarget.checked)} />
        No more offers of {goods}
      </label>
      <div className={styles.answers}>
        <button type="button" className={`${styles.seal} ${styles.reject}`} title="Buy nothing from this offer (Escape)" onClick={() => answer(sheet, 0, noMore)}>Reject</button>
        <button type="submit" className={`${styles.seal} ${styles.accept}`} title="Buy the units above (Enter)" disabled={amount === 0}>Accept</button>
      </div>
    </form>
  );
};

const Waiting: React.FC<{ pending: PendingTurn }> = ({ pending }) => {
  const { sheet, pages, answers } = pending;
  const game = useGameStore((s) => s.game);
  const answer = useGameStore((s) => s.answerOfferSheet);
  const takeBids = useGameStore((s) => s.answerRestByBids);
  // the offer whose "No more offers" is ticked, so the next one starts unticked
  const [closing, setClosing] = useState<OfferSheet | null>(null);
  const noMore = closing === sheet;
  // FR-1524: Enter or Escape held down answers one sheet, not each one that follows
  useEffect(() => {
    const ignoreHeld = (e: KeyboardEvent) => {
      if (!e.repeat || (e.key !== "Enter" && e.key !== "Escape")) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener("keydown", ignoreHeld, true);
    return () => window.removeEventListener("keydown", ignoreHeld, true);
  }, []);
  const { view, book } = useMemo(() => {
    const nameOf = (id: string) => countryName(game, id) ?? id;
    const nation = game.nations.find((n) => n.id === sheet.nationId);
    const advice = offerAdvice(game, sheet, knownFreightPlan(game, sheet.nationId, nation?.transportCapacity ?? 0).shipments);
    return { view: offerSheetView(sheet, advice, nameOf, isMinorNation(game, sheet.sellerId)), book: marketBookView(pages, sheet.nationId, nameOf) };
  }, [game, sheet, pages]);
  return (
    <Card title="Offer Sheet" icon={UI_ART.market} focusKey={String(answers.length)}
      onEscape={() => answer(sheet, 0, noMore)}
      actions={<>
        <BannerFigure testId="offer-sheet-cash" title="The top bar shows it without the money our bids set aside">Cash with open bids {money(sheet.cash)}</BannerFigure>
        <BannerFigure testId="offer-sheet-holds" title="Each unit bought takes one hold this turn">Free holds {sheet.holds}</BannerFigure>
      </>}
      overlayClassName={screen.overlay} className={screen.screen} bodyClassName={styles.body}
      footer={<>
        <span className={styles.hint}>Enter accepts, Escape rejects</span>
        <button type="button" className={styles.rest} onClick={takeBids} title="Take what our bids ask for from every offer left, and end the turn">Fill the rest from my bids</button>
      </>}>
      <Sheet key={answers.length} sheet={sheet} view={view} noMore={noMore} onNoMore={(on) => setClosing(on ? sheet : null)} />
      <div className={styles.right}>
        <section className={styles.trade} aria-label="Trade Book">
          <MarketBook fill key={sheet.commodity} pages={book} startAt={sheet.commodity} dateLine={dateText(game.turn, game.year)} />
        </section>
        <section className={styles.minister} aria-label="Foreign Minister" data-testid="offer-sheet-advice">
          <h3 className={styles.headline}>{view.headline}</h3>
          <p>{view.reason}</p>
          <dl className={styles.figures}>
            {view.figures.map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
          </dl>
          <p>{view.about}</p>
        </section>
      </div>
    </Card>
  );
};

/**
 * The Offer Sheet between turns (FR-1524, FR-1525; Imp1, rules 11 section 1.1): while End Turn waits for an answer, the
 * seller's offer on the left with the units to buy, Reject and Accept; on the right the round's Trade Book and
 * the Foreign Minister's word under it. It has no ×: the turn waits for an answer. Escape rejects, Enter accepts.
 */
export const OfferSheetModal: React.FC = () => {
  const pending = useGameStore((s) => s.pendingTurn);
  return pending && <Waiting pending={pending} />;
};

export default OfferSheetModal;

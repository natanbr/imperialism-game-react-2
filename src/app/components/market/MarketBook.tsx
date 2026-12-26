"use client";
import React, { useId, useMemo, useRef, useState } from "react";
import { countryName } from "@/engine";
import { marketRound, marketRoundHolds, marketRoundOf } from "@/engine/market/marketRound";
import type { GameState } from "@/types/GameState";
import type { TradeCommodity } from "@/types/Market";
import type { TurnReport } from "../../store/gameSlice";
import { dateText } from "../gameText";
import { InkPicture } from "../art/ArtPicture";
import { goodsArt } from "../art/inkArt";
import { NationFlag } from "../NationFlag";
import { marketBookView, marketHoldsView, type MarketBookLine, type MarketBookPage } from "./marketBookView";
import styles from "./Market.module.css";
import book from "./MarketBook.module.css";

interface Props {
  pages: MarketBookPage[];
  /** The page it opens on (FR-1183: the first commodity we traded in); the first page when absent or not in the round. */
  startAt?: TradeCommodity;
  /** "Turn 3, Fall 1815": the round's turn and date. */
  dateLine: string;
  /** FR-1255: each Great Power's holds in the round ("Remaining Merchant Marine"); none for an older round. */
  holds?: MarketBookLine[];
  /** The selected tab takes the dialog's first focus (`data-initial-focus`, Modal), so the paging keys work on opening. */
  focusTab?: boolean;
  /** The book fills its box's height, the sellers in columns (the Offer Sheet, FR-1525); else it is as high as its lines. */
  fill?: boolean;
}

const PAGE_KEYS: Record<string, 1 | -1> = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 };
const TAB_KEYS: Record<string, 1 | -1> = { ArrowDown: 1, ArrowUp: -1 };

const Line: React.FC<{ line: MarketBookLine; prefersLabel?: string }> = ({ line, prefersLabel }) => (
  <li className={`${book.line} ${line.ours ? book.ours : ""}`} data-ours={line.ours ? "true" : undefined}>
    <span className={book.who}><NationFlag nationId={line.countryId} />{line.text}</span>
    {prefersLabel && line.prefers.length > 0 && (
      <ol className={book.prefers} aria-label={prefersLabel}>
        {line.prefers.map((p) => (
          <li key={p.id}>
            <span role="img" aria-label={p.name} title={p.name}><NationFlag nationId={p.id} /></span>
          </li>
        ))}
      </ol>
    )}
  </li>
);

/**
 * The Market book (FR-1184; Imp1 Trade Book, rules 11 section 1.2): one commodity a page, "Offering Nations" with each
 * seller's units and its preferred bidders' flags, "Bidding Nations" with each bidder. Previous and Next, a tab per
 * commodity on the spine (click, Up and Down) and Left / Right, Page Up / Page Down on the book turn the pages.
 */
export const MarketBook: React.FC<Props> = ({ pages, startAt, dateLine, focusTab, fill, holds = [] }) => {
  const id = useId();
  const [chosen, setChosen] = useState<TradeCommodity | undefined>(startAt);
  const tabs = useRef(new Map<TradeCommodity, HTMLButtonElement>());
  if (pages.length === 0) return <p className={styles.nothing} data-testid="market-book-empty">No market round recorded yet.</p>;
  const at = Math.max(0, pages.findIndex((p) => p.commodity === chosen));
  const page = pages[at];
  const go = (index: number, focusTab = false) => {
    if (index < 0 || index >= pages.length) return;
    setChosen(pages[index].commodity);
    if (focusTab) tabs.current.get(pages[index].commodity)?.focus();
  };
  const onBookKey = (e: React.KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const step = PAGE_KEYS[e.key];
    if (step === undefined) return;
    e.preventDefault();
    go(at + step, (e.target as HTMLElement).getAttribute("role") === "tab");
  };
  const onTabKey = (e: React.KeyboardEvent) => {
    const step = TAB_KEYS[e.key] ?? (e.key === "Home" ? -at : e.key === "End" ? pages.length - 1 - at : undefined);
    if (step === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    go(at + step, true);
  };
  const tabId = (c: TradeCommodity) => `${id}-tab-${c}`;
  const panelId = `${id}-page`;
  return (
    <div className={`${book.book} ${fill ? book.fill : ""}`} data-testid="market-book" onKeyDown={onBookKey}>
      <div role="tabpanel" id={panelId} aria-labelledby={tabId(page.commodity)} className={book.spread} data-testid={`market-page-${page.commodity}`}>
        <section className={book.leaf} aria-label="Offering Nations">
          <h3 className={book.title} data-testid="market-commodity"><InkPicture src={goodsArt(page.commodity)} alt="" inline />{page.name}</h3>
          <h4 className={book.heading}>Offering Nations</h4>
          {page.offers.length > 0 ? (
            <ul className={book.lines} data-testid="market-offers">
              {page.offers.map((line) => <Line key={line.countryId + line.text} line={line} prefersLabel={`${line.text}: preferred bidders`} />)}
            </ul>
          ) : <p className={styles.nothing}>Nobody offered {page.name}.</p>}
        </section>
        <section className={book.leaf} aria-label="Bidding Nations">
          <p className={book.title} data-testid="market-date">{dateLine}</p>
          <h4 className={book.heading}>Bidding Nations</h4>
          {page.bids.length > 0 ? (
            <ul className={book.lines} data-testid="market-bids">
              {page.bids.map((line) => <Line key={line.countryId} line={line} />)}
            </ul>
          ) : <p className={styles.nothing}>Nobody bid for {page.name}.</p>}
          {/* FR-1255: the round's holds, the same on every page (the original shows them on its first sheet) */}
          {holds.length > 0 && (
            <>
              <h4 className={book.heading} id={`${id}-holds`}>Remaining Merchant Marine</h4>
              <ul className={book.lines} aria-labelledby={`${id}-holds`} data-testid="market-round-holds">
                {holds.map((line) => <Line key={line.countryId} line={line} />)}
              </ul>
            </>
          )}
        </section>
      </div>
      <div role="tablist" aria-label="Commodities" aria-orientation="vertical" className={book.spine} onKeyDown={onTabKey}>
        {pages.map((p) => (
          <button
            key={p.commodity}
            ref={(el) => {
              if (el) tabs.current.set(p.commodity, el);
              else tabs.current.delete(p.commodity);
            }}
            id={tabId(p.commodity)}
            type="button"
            role="tab"
            aria-selected={p.commodity === page.commodity}
            aria-controls={p.commodity === page.commodity ? panelId : undefined}
            tabIndex={p.commodity === page.commodity ? 0 : -1}
            data-initial-focus={focusTab && p.commodity === page.commodity ? "" : undefined}
            title={p.name}
            aria-label={p.name}
            className={`${book.spineTab} ${p.commodity === page.commodity ? book.spineTabSelected : ""}`}
            onClick={() => go(pages.indexOf(p))}
          >
            <InkPicture src={goodsArt(p.commodity)} alt="" inline />
            <span className={book.spineName}>{p.name}</span>
          </button>
        ))}
      </div>
      <nav className={book.turn} aria-label="Pages">
        <button type="button" className={styles.plainButton} disabled={at === 0} onClick={() => go(at - 1)}>Previous commodity</button>
        <span data-testid="market-page-count">Page {at + 1} of {pages.length}</span>
        <button type="button" className={styles.plainButton} disabled={at === pages.length - 1} onClick={() => go(at + 1)}>Next commodity</button>
      </nav>
    </div>
  );
};

/** FR-1184, FR-1185: the book of a report's round for the nation, opening on the first commodity it traded in. */
export function LatestMarketBook({ game, nationId, report, focusTab }: { game: GameState; nationId: string; report: TurnReport | undefined; focusTab?: boolean }) {
  const pages = useMemo(() => marketRound(report?.events ?? []), [report]);
  const view = useMemo(() => marketBookView(pages ?? [], nationId, (id) => countryName(game, id) ?? id), [pages, nationId, game]);
  const holds = useMemo(() => marketHoldsView(marketRoundHolds(report?.events ?? []), nationId, (id) => countryName(game, id) ?? id), [report, nationId, game]);
  return (
    <MarketBook
      key={report?.turn}
      pages={view}
      startAt={marketRoundOf(pages, nationId)[0]}
      focusTab={focusTab}
      holds={holds}
      dateLine={report ? `Turn ${report.turn}, ${dateText(report.turn, report.year)}` : ""}
    />
  );
}

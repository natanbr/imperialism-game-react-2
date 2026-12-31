"use client";
import React, { useId, useMemo, useRef, useState } from "react";
import { useGameStore } from "../../store/rootStore";
import { selectActiveNation } from "../../store/selectors";
import type { Order, ValidationResult } from "@/engine";
import type { TradeCommodity } from "@/types/Market";
import { money } from "../gameText";
import { AVAILABLE_COLUMN_TITLE, boardView, orderedSide, orderHint, priceMoveOf } from "./boardView";
import { RowOrder } from "./RowOrder";
import { GoodsCard } from "./GoodsCard";
import { BoardSide } from "./BoardFigures";
import { startsKind } from "./rowKinds";
import { BoardDetails } from "./BoardDetails";
import { TradePolicies, type MapMode } from "./TradePolicies";
import { TradeBook } from "./TradeBook";
import { LatestMarketBook } from "./MarketBook";
import styles from "./Market.module.css";
import { ScreenSwitch } from "../card/ScreenSwitch";
import screenStyles from "../card/ScreenSwitch.module.css";
import { Card } from "../card/Card";
import { InkPicture } from "../art/ArtPicture";
import { MARKET_ART, UI_ART } from "../art/inkArt";
import { NationFlag } from "../NationFlag";

type TabId = "board" | "policies" | "book" | "market";

/** FR-907: each opening starts on the Board; Details sit under its table (FR-906), no tab of their own. */
const TABS: readonly { id: TabId; name: string }[] = [
  { id: "board", name: "Board" },
  { id: "policies", name: "Trade policies" },
  { id: "book", name: "Trade Book" },
  // FR-1185: the latest round, the book that opens between turns (FR-1183)
  { id: "market", name: "Market" },
];

/**
 * The Board of Trade (FR-194, FR-248, FR-252 to FR-254; M18c FR-573 to FR-577; Imp1 Board of Trade, rules 11 sections 1
 * and 1.2). Tabs (FR-907): the Board, one row per commodity in the Board order with the good
 * (`GoodsCard`, FR-1697: a press shows who trades it), the row's order (FR-1670: none until Buy or Sell is pressed, `RowOrder`),
 * Price, Available and Amount; beside it the holds, the goods bought and the money left (`BoardSide`, FR-1695); and under that table
 * the Details, what the rows no longer show (FR-906, was the FR-575 tab); Trade policies (FR-576); and the
 * bid-specific Trade Book (FR-612). Every order control
 * sends one order through submitOrder; a "+" the engine would refuse sends nothing and stays focusable, with its reason
 * beside it on focus or press and as its accessible description. A fixed frame: at 1280x720 the dialog fits the window
 * and only the open tab scrolls.
 */
export const BoardOfTrade: React.FC = () => {
  const close = useGameStore((s) => s.closeMarket);
  const submitOrder = useGameStore((s) => s.submitOrder);
  const game = useGameStore((s) => s.game);
  const nation = useGameStore(selectActiveNation);
  const titleId = useId();
  const tabsId = useId();

  const standingTrades = useGameStore((s) => s.standingTrades);
  const rankHistory = useGameStore((s) => s.rankHistory);
  const lastTurnPrices = useGameStore((s) => s.lastTurnPrices);
  const latestReport = useGameStore((s) => s.eventLog[s.eventLog.length - 1]);
  // Mounted only while the market is open (MarketModal), so each opening starts on the Board (FR-907)
  const [tab, setTab] = useState<TabId>("board");
  const [mapMode, setMapMode] = useState<MapMode>("Trade policies");
  const selectTab = (next: TabId) => {
    setTab(next);
    if (next !== "policies") setMapMode("Trade policies");
  };
  const tabButtons = useRef(new Map<TabId, HTMLButtonElement>());

  const view = useMemo(() => (nation ? boardView(game, nation, standingTrades) : null), [game, nation, standingTrades]);

  const send =
    (kind: "sellCommodity" | "buyCommodity", commodity: TradeCommodity) =>
    (amount: number): ValidationResult => {
      if (!nation) return { ok: false, reason: "unknown-nation" };
      const order: Order = { kind, nationId: nation.id, commodity, amount };
      return submitOrder(order);
    };

  /** FR-907: Left and Right (wrapping), Home and End move the focus and open that tab; only the open tab is in the Tab order. */
  const onTabKey = (e: React.KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const at = TABS.findIndex((t) => t.id === tab);
    const targets: Record<string, number> = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: TABS.length - 1 };
    const target = targets[e.key];
    if (target === undefined) return;
    e.preventDefault();
    const next = TABS[(target + TABS.length) % TABS.length].id;
    selectTab(next);
    tabButtons.current.get(next)?.focus();
  };
  const tabId = (id: TabId) => `${tabsId}-tab-${id}`;
  const panelId = `${tabsId}-panel`;

  return (
    // FR-1300: the one card banner with its ×
    <Card titleId={titleId} title={<>Board of Trade — {nation && <NationFlag nationId={nation.id} />}{nation?.name ?? "Unknown"}</>}
      icon={UI_ART.market} onClose={close} closeLabel="Close Board of Trade"
      actions={<ScreenSwitch current="trade" />} overlayClassName={screenStyles.overlay} className={`${styles.board} ${screenStyles.screen}`} bodyClassName={styles.boardBody}>
      <div className={styles.tabsRow}>
        <div role="tablist" aria-label="Board of Trade views" className={styles.tabs} onKeyDown={onTabKey}>
          {TABS.map((t) => (
            <button
              key={t.id}
              ref={(el) => {
                if (el) tabButtons.current.set(t.id, el);
                else tabButtons.current.delete(t.id);
              }}
              id={tabId(t.id)}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              aria-controls={tab === t.id ? panelId : undefined}
              tabIndex={tab === t.id ? 0 : -1}
              className={`${styles.tab} ${tab === t.id ? styles.tabSelected : ""}`}
              onClick={() => selectTab(t.id)}
            >
              {t.name}
            </button>
          ))}
        </div>
        {/* FR-1670: how the Order column works, in one line */}
        {tab === "board" && view && <p className={styles.orderHint} data-testid="order-hint">{orderHint(view)}</p>}
      </div>

      {view && nation && (
        <div className={styles.boardArea}>
          <div role="tabpanel" id={panelId} aria-labelledby={tabId(tab)} tabIndex={0} className={styles.boardPane} data-testid={`board-tab-${tab}`}>
            {tab === "board" && (
              <div className={styles.boardMain} style={{ "--rows": view.rows.length } as React.CSSProperties}>
                <table className={`${styles.table} ${styles.boardTable}`}>
                  <thead>
                    <tr>
                      <th>Commodity</th>
                      <th>
                        {/* FR-1695: which end buys and which sells, as the tucked tabs show only their pictures */}
                        <span className={styles.orderHead}>Orders</span>
                      </th>
                      <th className={styles.number}>Price</th>
                      <th className={styles.number} title={AVAILABLE_COLUMN_TITLE}>Available</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {view.rows.map((row, i) => {
                      const move = priceMoveOf(row.price, lastTurnPrices?.[row.commodity]);
                      return (
                        <tr key={row.commodity} data-testid={`trade-row-${row.commodity}`} data-order={orderedSide(row)}
                          className={startsKind(view.rows, i) ? styles.kindStart : undefined}>
                          <td className={styles.fixed} data-testid="name">
                            <GoodsCard row={row} />
                          </td>
                          <RowOrder row={row} onBuy={send("buyCommodity", row.commodity)} onSell={send("sellCommodity", row.commodity)}>
                            <td className={`${styles.number} ${styles.fixed}`} data-testid="price">
                              {money(row.price)}
                              {/* FR-735: a rise or fall since last turn; a price that held keeps the mark's room, so the column holds still */}
                              {move ? (
                                <span role="img" aria-label={move.text} title={move.text} className={styles.priceMark} data-testid="price-move"
                                  data-direction={move.direction}>
                                  <InkPicture src={MARKET_ART[move.direction]} alt="" inline />
                                </span>
                              ) : (
                                <span className={styles.priceMark} aria-hidden="true" />
                              )}
                            </td>
                            <td className={`${styles.number} ${styles.fixed}`} data-testid="available">
                              {row.available}
                            </td>
                          </RowOrder>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <BoardDetails view={view} />
              </div>
            )}
            {tab === "policies" && <TradePolicies game={game} nationId={nation.id} submitOrder={submitOrder} mode={mapMode} onModeChange={setMapMode}
              rankHistory={rankHistory} />}
            {tab === "book" && <TradeBook game={game} nationId={nation.id} view={view} />}
            {tab === "market" && <LatestMarketBook game={game} nationId={nation.id} report={latestReport} />}
          </div>
          {(tab === "board" || tab === "book") && <BoardSide view={view} />}
        </div>
      )}
    </Card>
  );
};

export default BoardOfTrade;

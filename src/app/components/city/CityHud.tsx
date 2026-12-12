"use client";
import React, { useMemo } from "react";
import { ordersGiven, orderStatusText } from "./orderStatus";
import { useGameStore } from "@/store/rootStore";
import { selectActiveNation } from "@/store/selectors";
import type { WorkerGrade } from "@/types/Industry";
import { LABOUR_PER_WORKER } from "@/definisions/ResourceConversions";
import { InkPicture, UiIcon } from "../art/ArtPicture";
import { LABOUR_ART, buildingArt, goodsArt, gradeArt, shipArt } from "../art/inkArt";
import { holdsItem } from "./holdsItem";
import { labourView } from "../capital/capitalView";
import { cityFood } from "./cityFood";
import { knownFreightPlan } from "@/engine/systems/freightForecast";
import { transportNeeds } from "@/engine/industry/transportNeeds";
import { SickIcon } from "./SickIcon";
import styles from "./City.module.css";

const GRADE_TEXT: Record<WorkerGrade, string> = { untrained: "Untrained workers", trained: "Trained workers", expert: "Expert workers" };
const ICON = 28;

/**
 * One HUD item: its picture and its number, no words (owner 2026-12-08). The words are the pictures' alt, the item's
 * tooltip and a sentence for screen readers; the number and its mark are hidden from them in its favour.
 */
const Item: React.FC<{ testId: string; sentence: string; short?: boolean; children: React.ReactNode; value: string }> = ({ testId, sentence, short, children, value }) => (
  <li className={styles.hudItem} data-testid={testId} data-short={short || undefined} title={sentence}>
    <span className={styles.hudIcons}>{children}</span>
    <span className={styles.hudValue} aria-hidden="true">
      {short && <span className={styles.hudMark}>✗</span>}
      {value}
    </span>
    <span className={styles.hudSr}>{`: ${sentence}`}</span>
  </li>
);

/**
 * FR-1050 (roadmap G9, owner 2026-12-09: "City HUD top: icon buttons for Transport Orders, Board of Trade orders,
 * Diplomacy orders"): the strip's first group, three icon buttons that open the screens the top bar's buttons open, with
 * the top bar's pictures from the interface sheet (no new file, FR-339). The name is the tooltip's first words.
 */
const OrdersButtons: React.FC = () => {
  const openTransport = useGameStore((s) => s.openTransportAllocation);
  const openMarket = useGameStore((s) => s.openMarket);
  const openDiplomacy = useGameStore((s) => s.openDiplomacy);
  // FR-1219: each tooltip ends with whether orders of its kind were given this turn
  const ordersThisTurn = useGameStore((s) => s.ordersThisTurn);
  const activeNationId = useGameStore((s) => s.activeNationId);
  const given = useMemo(() => ordersGiven(ordersThisTurn, activeNationId), [ordersThisTurn, activeNationId]);
  const buttons: { name: string; tip: string; given: boolean; icon: React.ReactNode; onClick: () => void }[] = [
    { name: "Transport orders", tip: "what the railways carry to the capital", given: given.transport, icon: <UiIcon src={buildingArt("railyard")} size={ICON} />, onClick: openTransport },
    { name: "Board of Trade orders", tip: "buy and sell goods", given: given.trade, icon: <UiIcon name="market" size={ICON} />, onClick: openMarket },
    { name: "Diplomacy orders", tip: "embassies, treaties, grants and trade policy", given: given.diplomacy, icon: <UiIcon name="diplomacy" size={ICON} />, onClick: openDiplomacy },
  ];
  return (
    <div role="group" aria-label="Orders" className={styles.hudOrders}>
      {buttons.map((b) => (
        <button key={b.name} type="button" className={styles.hudButton} aria-label={b.name} title={`${b.name}: ${b.tip} ${orderStatusText(b.given)}`} data-orders-given={b.given} onClick={b.onClick}>
          {b.icon}
        </button>
      ))}
    </div>
  );
};

/**
 * FR-981 (amends FR-730), FR-1050: the City's HUD, a strip of icons with numbers along the scene's edge: the workers by grade, free
 * of total labour, the cargo holds left of the total (FR-1210), and the food the meal asks for, held against needed, livestock and fish as one item, a shortage in the
 * warn colour and marked ✗, under the orders buttons (FR-1050). The warehouse and the Capital are the City's building and
 * the top bar's. It reads the same views as the Capital's labour bar (FR-566) and sends no order.
 */
export const CityHud: React.FC = () => {
  const game = useGameStore((s) => s.game);
  const nation = useGameStore(selectActiveNation);
  const labour = useMemo(() => (nation ? labourView(game, nation) : null), [game, nation]);
  // FR-1256 (OC-42): J14's haul per commodity over the plan the Transport dialog shows
  const food = useMemo(() => {
    if (!nation) return [];
    const rows = transportNeeds(game, nation.id, knownFreightPlan(game, nation.id, nation.transportCapacity ?? 0).shipments);
    return cityFood(nation, Object.fromEntries(Object.entries(rows).map(([key, row]) => [key, row.haul])));
  }, [game, nation]);
  // FR-1119, FR-1210: the cargo holds, and what this turn's offers and bids leave of them; FR-1230 (rules "j4"): what the bids leave
  const holds = useMemo(() => (nation ? holdsItem(game, nation.id) : null), [game, nation]);
  if (!nation || !labour || !holds) return null;
  const { total, committed, free, power } = labour.labour;
  // FR-1091 (owner 2026-12-10): workers sick for want of their food give no labour this turn; the HUD shows how many and what it costs
  const sick = labour.grades.reduce((n, g) => n + g.sick, 0);
  const lost = labour.grades.reduce((n, g) => n + g.sick * LABOUR_PER_WORKER[g.grade], 0);
  return (
    <aside className={styles.hud} aria-label="City summary" data-testid="city-hud">
      <OrdersButtons />
      <ul className={styles.hudGroup} aria-label="Labour">
        {labour.grades.map((g) => (
          <Item
            key={g.grade}
            testId={`hud-grade-${g.grade}`}
            value={String(g.count)}
            sentence={[`${GRADE_TEXT[g.grade]}: ${g.count}`, g.sick > 0 ? `${g.sick} sick` : "", g.training > 0 ? `${g.training} in training` : ""].filter(Boolean).join(", ")}
          >
            <InkPicture src={gradeArt(g.grade)} alt={GRADE_TEXT[g.grade]} size={ICON} />
          </Item>
        ))}
        {sick > 0 && (
          <Item
            testId="hud-sick"
            short
            value={`${sick} −${lost}`}
            sentence={`Sick: ${sick} worker${sick === 1 ? "" : "s"}, ${lost} labour lost this turn (fed only another raw food last turn)`}
          >
            <SickIcon size={ICON} />
          </Item>
        )}
        <Item
          testId="hud-labour"
          value={`${free}/${total}`}
          sentence={`Labour: ${free} free of ${total}, ${committed} committed${power ? `, ${power} from power` : ""}${lost > 0 ? `, ${lost} lost to sickness` : ""}`}
        >
          <InkPicture src={LABOUR_ART} alt="Labour" size={ICON} />
        </Item>
        <Item
          testId="hud-holds"
          short={holds.free === 0}
          value={`${holds.free}/${holds.holds}`}
          sentence={holds.sentence}
        >
          <InkPicture src={shipArt("trader")} alt="Cargo holds" size={ICON} />
        </Item>
      </ul>
      <ul className={styles.hudGroup} aria-label="Food for this turn's meal">
        {food.map((item) => (
          <Item
            key={item.id}
            testId={`hud-food-${item.id}`}
            short={item.short}
            value={`${item.held}/${item.needed}${item.transporting ? ` +${item.transporting}` : ""}`}
            sentence={`${item.name}: ${item.held} held, ${item.needed} needed this turn${item.short ? ", short" : ""}${item.transporting !== undefined ? `, ${item.transporting} transporting` : ""}`}
          >
            {item.commodities.length === 1 ? (
              <InkPicture src={goodsArt(item.commodities[0])} alt={item.name} size={ICON} />
            ) : (
              // Livestock and fish feed the same worker: one item, both pictures side by side
              <span role="img" aria-label={item.name} className={styles.hudPair}>
                {item.commodities.map((c) => (
                  <InkPicture key={c} src={goodsArt(c)} alt="" size={ICON - 6} />
                ))}
              </span>
            )}
          </Item>
        ))}
      </ul>
    </aside>
  );
};

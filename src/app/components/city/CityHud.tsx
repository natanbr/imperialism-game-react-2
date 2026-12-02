"use client";
import React, { useMemo } from "react";
import { useGameStore } from "@/store/rootStore";
import { selectActiveNation, selectFoodForecast } from "@/store/selectors";
import { GoodsType, MaterialType, ResourceType, type WarehouseCommodities } from "@/types/Resource";
import type { WorkerGrade } from "@/types/Industry";
import { InkPicture, UiIcon } from "../art/ArtPicture";
import { CAPITOL_ART, LABOUR_ART, buildingArt, goodsArt, gradeArt } from "../art/inkArt";
import { COMMODITY_TEXT } from "../gameText";
import { labourView } from "../capital/capitalView";
import styles from "./City.module.css";

const GRADE_TEXT: Record<WorkerGrade, string> = { untrained: "Untrained", trained: "Trained", expert: "Expert" };

/** What the workers eat (FR-049), in the warehouse's order. */
export const HUD_FOOD: readonly WarehouseCommodities[] = [ResourceType.Grain, ResourceType.Fruit, ResourceType.Livestock, ResourceType.Fish, MaterialType.CannedFood];
/** What the mills and factories take and make: the stock the original's city screen keeps at its edges. */
export const HUD_STOCK: readonly WarehouseCommodities[] = [
  ResourceType.Coal,
  ResourceType.IronOre,
  ResourceType.Timber,
  ResourceType.Cotton,
  ResourceType.Wool,
  MaterialType.Steel,
  MaterialType.Lumber,
  MaterialType.Fabric,
  MaterialType.Paper,
  GoodsType.Armaments,
  GoodsType.Clothing,
  GoodsType.Furniture,
];

/**
 * FR-730: the City's own HUD, as the original's city screen: a panel at its right with the labour (total, committed,
 * free; the workforce by grade with the sick and the trainees), the meal at the end of this turn and the food held, the
 * materials held, and the ways to the Capital, transport, trade and diplomacy. It reads the same views as the Capital's
 * labour bar (FR-566) and sends no order.
 */
export const CityHud: React.FC = () => {
  const game = useGameStore((s) => s.game);
  const nation = useGameStore(selectActiveNation);
  const food = useGameStore(selectFoodForecast);
  const openCityTarget = useGameStore((s) => s.openCityTarget);
  const openTransportAllocation = useGameStore((s) => s.openTransportAllocation);
  const labour = useMemo(() => (nation ? labourView(game, nation) : null), [game, nation]);
  if (!nation || !labour) return null;
  const held = (c: WarehouseCommodities) => nation.warehouse[c] ?? 0;
  const { total, committed, free, power } = labour.labour;

  return (
    <aside className={styles.hud} aria-label="City summary" data-testid="city-hud">
      <section className={styles.hudSection} aria-labelledby="city-hud-labour">
        <h3 id="city-hud-labour" className={styles.hudTitle}>Labour</h3>
        <ul className={styles.hudList}>
          {labour.grades.map((g) => (
            <li key={g.grade} className={styles.hudRow} data-testid={`hud-grade-${g.grade}`}>
              <InkPicture src={gradeArt(g.grade)} alt="" inline />
              <span className={styles.hudName}>
                {GRADE_TEXT[g.grade]}
                {g.sick > 0 && <span className={styles.hudWarn}>{` · ${g.sick} sick`}</span>}
                {g.training > 0 && <span className={styles.hudNote}>{` · ${g.training} training`}</span>}
              </span>
              <span className={styles.hudValue}>{g.count}</span>
            </li>
          ))}
          <li className={styles.hudRow} data-testid="hud-labour" title={power ? `${power} from power` : undefined}>
            <InkPicture src={LABOUR_ART} alt="" inline />
            <span className={styles.hudName}>Free of total</span>
            <span className={styles.hudValue}>{`${free} / ${total}`}</span>
          </li>
        </ul>
        <p className={styles.hudNote}>{`${committed} committed${power ? `, ${power} from power` : ""}`}</p>
      </section>

      <section className={styles.hudSection} aria-labelledby="city-hud-food">
        <h3 id="city-hud-food" className={styles.hudTitle}>Food</h3>
        <p className={food.short ? styles.hudWarn : styles.hudNote} data-testid="hud-meal">
          {`${food.fed} of ${food.mouths} fed at the end of this turn`}
          {food.sick > 0 ? `, ${food.sick} sick` : ""}
          {food.starved > 0 ? `, ${food.starved} starve${food.starved === 1 ? "s" : ""}` : ""}
        </p>
        <ul className={styles.hudList}>
          {HUD_FOOD.map((c) => (
            <li key={c} className={styles.hudRow} data-testid={`hud-${c}`}>
              <InkPicture src={goodsArt(c)} alt="" inline />
              <span className={styles.hudName}>{COMMODITY_TEXT[c]}</span>
              <span className={styles.hudValue}>{held(c)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.hudSection} aria-labelledby="city-hud-stock">
        <h3 id="city-hud-stock" className={styles.hudTitle}>Warehouse</h3>
        <ul className={styles.hudStock}>
          {HUD_STOCK.map((c) => (
            <li key={c} className={styles.hudStockItem} data-testid={`hud-${c}`} title={COMMODITY_TEXT[c]}>
              <InkPicture src={goodsArt(c)} alt={COMMODITY_TEXT[c]} inline />
              <span className={styles.hudValue}>{held(c)}</span>
            </li>
          ))}
        </ul>
      </section>

      <nav className={styles.hudButtons} aria-label="City screens">
        <button type="button" className={styles.hudButton} onClick={() => openCityTarget({ kind: "capital" })}>
          <InkPicture src={CAPITOL_ART} alt="" inline />Capital
        </button>
        <button type="button" className={styles.hudButton} onClick={openTransportAllocation}>
          <InkPicture src={buildingArt("railyard")} alt="" inline />Transport
        </button>
        <button type="button" className={styles.hudButton} onClick={() => openCityTarget({ kind: "market" })}>
          <UiIcon name="market" />Trade
        </button>
        <button type="button" className={styles.hudButton} onClick={() => openCityTarget({ kind: "diplomacy" })}>
          <UiIcon name="diplomacy" />Diplomacy
        </button>
      </nav>
    </aside>
  );
};

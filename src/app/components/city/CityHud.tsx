"use client";
import React, { useMemo } from "react";
import { useGameStore } from "@/store/rootStore";
import { selectActiveNation, selectFoodForecast } from "@/store/selectors";
import type { WorkerGrade } from "@/types/Industry";
import { InkPicture } from "../art/ArtPicture";
import { LABOUR_ART, goodsArt, gradeArt } from "../art/inkArt";
import { labourView } from "../capital/capitalView";
import { cityFood } from "./cityFood";
import styles from "./City.module.css";

const GRADE_TEXT: Record<WorkerGrade, string> = { untrained: "Untrained workers", trained: "Trained workers", expert: "Expert workers" };
const ICON = 28;

/**
 * One HUD item: its picture and its number, no words (owner 2026-12-08). The words are the pictures' alt, the item's
 * tooltip and a sentence for screen readers; the number and its mark are hidden from them in its favour.
 */
const Item: React.FC<{ testId: string; sentence: string; short?: boolean; children: React.ReactNode; value: string; marked?: boolean }> = ({ testId, sentence, short, children, value, marked = true }) => (
  <li className={styles.hudItem} data-testid={testId} data-short={short || undefined} title={sentence}>
    <span className={styles.hudIcons}>{children}</span>
    <span className={styles.hudValue} aria-hidden="true">
      {short && marked && <span className={styles.hudMark}>✗</span>}
      {value}
    </span>
    <span className={styles.hudSr}>{`: ${sentence}`}</span>
  </li>
);

/**
 * FR-981 (amends FR-730): the City's HUD, a strip of icons with numbers along the scene's edge: the workers by grade, free
 * of total labour, and the food the meal asks for, held against needed, livestock and fish as one item, a shortage in the
 * warn colour and marked ✗; then the meal the forecast gives (fed of mouths). The warehouse and the ways to the other
 * screens are the City's buildings and the top bar's. It reads the same views as the Capital's labour bar (FR-566) and
 * sends no order.
 */
export const CityHud: React.FC = () => {
  const game = useGameStore((s) => s.game);
  const nation = useGameStore(selectActiveNation);
  const meal = useGameStore(selectFoodForecast);
  const labour = useMemo(() => (nation ? labourView(game, nation) : null), [game, nation]);
  const food = useMemo(() => (nation ? cityFood(nation) : []), [nation]);
  if (!nation || !labour) return null;
  const { total, committed, free, power } = labour.labour;
  const mealSentence = [
    `${meal.fed} of ${meal.mouths} fed at the end of this turn`,
    meal.sick > 0 ? `${meal.sick} sick` : "",
    meal.starved > 0 ? `${meal.starved} starve${meal.starved === 1 ? "s" : ""}` : "",
  ].filter(Boolean).join(", ");

  return (
    <aside className={styles.hud} aria-label="City summary" data-testid="city-hud">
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
        <Item
          testId="hud-labour"
          value={`${free}/${total}`}
          sentence={`Labour: ${free} free of ${total}, ${committed} committed${power ? `, ${power} from power` : ""}`}
        >
          <InkPicture src={LABOUR_ART} alt="Labour" size={ICON} />
        </Item>
      </ul>
      <ul className={styles.hudGroup} aria-label="Food for this turn's meal">
        {food.map((item) => (
          <Item
            key={item.id}
            testId={`hud-food-${item.id}`}
            short={item.short}
            value={`${item.held}/${item.needed}`}
            sentence={`${item.name}: ${item.held} held, ${item.needed} needed this turn${item.short ? ", short" : ""}`}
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
        <Item testId="hud-meal" short={meal.short} marked={false} value={`${meal.fed}/${meal.mouths}`} sentence={`The meal: ${mealSentence}`}>
          <span className={styles.hudMealMark} data-short={meal.short || undefined} aria-hidden="true">
            {meal.short ? "✗" : "✓"}
          </span>
        </Item>
      </ul>
    </aside>
  );
};

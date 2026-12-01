"use client";
import React from "react";
import { scoreSheet, SCORE_SHEET_CATEGORIES } from "@/engine";
import type { GameState } from "@/types/GameState";
import { groupedNumber } from "./gameText";
import { NationFlag } from "./NationFlag";
import { InkPicture } from "./art/ArtPicture";
import { UI_ART } from "./art/inkArt";
import styles from "./ScoreSheet.module.css";

const LEFT = SCORE_SHEET_CATEGORIES.slice(0, 5);
const RIGHT = SCORE_SHEET_CATEGORIES.slice(5);
const DIFFICULTY_NAME: Record<GameState["difficulty"], string> = {
  introductory: "Introductory", easy: "Easy", normal: "Normal", hard: "Hard", nighOnImpossible: "Nigh on Impossible", demo: "Demo",
};

/**
 * FR-724: the original-style score sheet of one nation at the end of the game (rules 01 §5): "Victory for <Nation>!" when
 * it won, "Points for:" the nine categories in two columns, then Subtotal, Difficulty (the multiplier) and Total.
 * An inspired layout in the pack's ink style, not the original's art. It reads `scoreSheet` (FR-723) only.
 */
export const ScoreSheetPanel: React.FC<{ game: GameState; nationId: string; won: boolean }> = ({ game, nationId, won }) => {
  const sheet = scoreSheet(game, nationId);
  const name = game.nations.find((n) => n.id === nationId)?.name ?? nationId;
  const column = (cats: typeof LEFT | typeof RIGHT) => (
    <dl className={styles.column}>
      {cats.map((c) => (
        <div key={c.key} className={styles.row} data-testid={`sheet-${c.key}`}>
          <dt>{c.label}</dt>
          <dd>{groupedNumber(sheet.points[c.key])}</dd>
        </div>
      ))}
    </dl>
  );
  return (
    <section className={styles.sheet} aria-label="Score sheet" data-testid="score-sheet">
      <div className={styles.heading}>
        <InkPicture src={UI_ART.finalScores} alt="" size={48} />
        <h3>
          <NationFlag nationId={nationId} />
          {won ? `Victory for ${name}!` : `${name}'s points`}
        </h3>
      </div>
      <p className={styles.pointsFor}>Points for:</p>
      <div className={styles.columns}>
        {column(LEFT)}
        {column(RIGHT)}
      </div>
      <dl className={styles.sums}>
        <div className={styles.row} data-testid="sheet-subtotal"><dt>Subtotal</dt><dd>{groupedNumber(sheet.subtotal)}</dd></div>
        <div className={styles.row} data-testid="sheet-difficulty"><dt>Difficulty ({DIFFICULTY_NAME[game.difficulty]})</dt><dd>×{sheet.multiplier}</dd></div>
        <div className={`${styles.row} ${styles.total}`} data-testid="sheet-total"><dt>Total</dt><dd>{groupedNumber(sheet.total)}</dd></div>
      </dl>
    </section>
  );
};

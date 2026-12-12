"use client";
import React, { useId } from "react";
import { turnLimitOf } from "@/engine";
import type { SavedGame } from "@/store/persistence";
import { dateText } from "./gameText";
import { Card } from "./card/Card";

/** "Testland, turn 6 of 40, Summer 1816"; a finished game "Testland, game over after turn 40 of 40, Winter 1824" (FR-359). */
export function savedGameText(save: SavedGame): string {
  const { game } = save;
  const name = game.nations.find((n) => n.id === save.activeNationId)?.name ?? save.activeNationId;
  const limit = turnLimitOf(game);
  return game.gameOver
    ? `${name}, game over after turn ${game.gameOver.turn} of ${limit}, ${dateText(game.gameOver.turn, game.gameOver.year)}`
    : `${name}, turn ${game.turn} of ${limit}, ${dateText(game.turn, game.year)}`;
}

/** FR-362: a save that cannot be loaded is not guessed at. */
export const UNUSABLE_SAVE_TEXT = "The saved game could not be loaded (it was made by another version of the game).";

/**
 * The start of the page with a save in the slot (FR-359, FR-362): Continue (focused) restores it, New game throws it away.
 * An unusable save says why and offers New game only. No close: the player picks one, so Escape and the backdrop do
 * nothing. page.tsx mounts it and does what the buttons ask. Its backdrop is opaque: the page holds a new game until the
 * player chooses, and it is not the saved one (FR-447).
 */
export const SavedGameDialog: React.FC<{ save?: SavedGame; onContinue: () => void; onNewGame: () => void }> = ({ save, onContinue, onNewGame }) => {
  const textId = useId();
  return (
    // FR-1300: the one card banner; the answers are its footer
    <Card describedBy={textId} title="Saved game" overlayClassName="about-overlay saved-game-overlay" className="about-panel"
      bodyClassName="about-body"
      footer={
        <>
          {save && (
            <button type="button" className="btn btn-primary btn-sm" onClick={onContinue}>
              Continue
            </button>
          )}
          <button type="button" className={`btn btn-sm ${save ? "btn-plain" : "btn-primary"}`} onClick={onNewGame}>
            New game
          </button>
        </>
      }>
      <p id={textId} data-testid="saved-game-text">
        {save ? savedGameText(save) : UNUSABLE_SAVE_TEXT}
      </p>
    </Card>
  );
};

export default SavedGameDialog;

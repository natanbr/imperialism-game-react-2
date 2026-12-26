"use client";
import React, { useState } from "react";
import { UI_ART } from "./art/inkArt";
import { Card } from "./card/Card";
import { NewGameForm } from "./HUD/ConfirmNewGame";

/**
 * FR-1456 (roadmap O3): what a browser's first visit meets: New game (focused), which opens the choices the New game
 * card has, and the tutorial, which starts the default game and its first step. A visit with a saved game meets "Saved
 * game" instead (SavedGameDialog.tsx), whose first answer is Continue. No close: the player picks one, so Escape and the
 * backdrop do nothing. Its backdrop is opaque, as the Saved game dialog's: the game behind it is not one the player chose.
 */
export const StartMenu: React.FC<{ onStarted: () => void; onTutorial: () => void }> = ({ onStarted, onTutorial }) => {
  const [choosing, setChoosing] = useState(false);
  return (
    <Card key={choosing ? "choices" : "menu"} title={choosing ? "New game" : "Imperialism"} icon={UI_ART.newGame} overlayClassName="about-overlay saved-game-overlay"
      className={choosing ? "confirm-card" : "about-panel"} bodyClassName="about-body"
      footer={choosing ? undefined : (
        <>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setChoosing(true)}>
            New game
          </button>
          <button type="button" className="btn btn-plain btn-sm" onClick={onTutorial}>
            Start the tutorial
          </button>
        </>
      )}>
      {choosing ? (
        <div className="new-game-choices">
          <NewGameForm onDone={onStarted} cancelLabel="Back" onCancel={() => setChoosing(false)} />
        </div>
      ) : (
        <p data-testid="start-menu-text">
          Lead one of seven Great Powers from 1815: build its railways and factories, trade with the minor nations and win the Council of Governors.
        </p>
      )}
    </Card>
  );
};

export default StartMenu;

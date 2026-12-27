import React from "react";
import { useGameStore } from "@/store/rootStore";
import { endTurnAndGoOn } from "@/hooks/mapActions";
import { HudIcon } from "./orders/HudIcons";

/**
 * FR-1308 (owner 2026-12-11: "advance turn at the bottom", the original's End Turn bar): the one End Turn control of the
 * page, at the foot of the HUD (moved from the top bar's right end, card Q113 still holds: one on the page). The store
 * ignores advanceTurn after the end too (FR-077); the button says so (FR-076). FR-423: locked for 600 ms after each
 * turn; aria-disabled, not disabled, so it keeps the focus (Playwright waits for it too).
 */
export const EndTurnButton: React.FC = () => {
  const locked = useGameStore((s) => s.endTurnLocked);
  const isOver = useGameStore((s) => s.game.gameOver !== undefined);
  return (
    <button
      type="button"
      onClick={endTurnAndGoOn}
      className="btn btn-primary hud-end-turn"
      data-tutorial="advance-turn"
      data-testid="end-turn"
      disabled={isOver}
      aria-busy={locked || undefined}
      aria-disabled={locked || undefined}
      title={isOver ? "The game is over" : "End the turn (key N)"}
    >
      Advance Turn <HudIcon name="turn" size={30} />
    </button>
  );
};

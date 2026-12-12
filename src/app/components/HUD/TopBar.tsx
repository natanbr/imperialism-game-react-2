import React, { useCallback, useRef, useState } from "react";
import { UiIcon } from "../art/ArtPicture";
import { useGameStore } from "@/store/rootStore";
import { selectActiveNation } from "@/store/selectors";
import { NationFlag } from "../NationFlag";
import { AboutPanel } from "./AboutPanel";
import { ActionButtons, BarButton } from "./ActionButtons";
import { CONFIRM_NEW_GAME_ID, ConfirmNewGame } from "./ConfirmNewGame";
import { DebugDashboard } from "./DebugDashboard";
import { HelpMenu } from "./HelpMenu";
import { CashChange, NationStats } from "./NationStats";
import { StatsDialog } from "./StatsDialog";
import { TurnIndicator } from "./TurnIndicator";
import styles from "./TopBar.module.css";

/**
 * New game and About (FR-109, FR-089). The question and the credits are view state only, so they live here; the question
 * opens under New game (FR-480), right after it in the page (the Tab order, M12b review A11Y-1), and gives the focus back
 * to New game when it closes. FR-562: on the Demo level only, Dashboard after About; whether it is open is view state too.
 * FR-568: Stats first, the score, standing and Council dialog, view state too. FR-1260: Help after About, the one menu
 * of the original's help entries (HelpMenu.tsx).
 */
const GameButtons: React.FC = () => {
  const [isConfirming, setConfirming] = useState(false);
  const [isAboutOpen, setAboutOpen] = useState(false);
  const [isDashboardOpen, setDashboardOpen] = useState(false);
  const [isStatsOpen, setStatsOpen] = useState(false);
  const isDemo = useGameStore((s) => s.game.difficulty === "demo");
  const newGame = useRef<HTMLButtonElement>(null);
  const openStats = useCallback(() => setStatsOpen(true), []);
  return (
    <div className="topbar-group">
      <BarButton
        name="Stats"
        title="Stats: score, standing and the Council's votes"
        icon={<UiIcon name="stats" />}
        aria-haspopup="dialog"
        onClick={() => setStatsOpen((open) => !open)}
      />
      {isStatsOpen && <StatsDialog onClose={() => setStatsOpen(false)} />}
      <BarButton
        ref={newGame}
        name="New game"
        title="Start a new game"
        icon={<UiIcon name="newGame" />}
        onClick={() => setConfirming((open) => !open)}
        aria-expanded={isConfirming}
        aria-controls={isConfirming ? CONFIRM_NEW_GAME_ID : undefined}
      />
      {isConfirming && (
        <ConfirmNewGame
          anchor={newGame}
          onDone={() => {
            setConfirming(false);
            newGame.current?.focus();
          }}
        />
      )}
      <BarButton name="About" title="About and credits" icon={<UiIcon name="about" />} onClick={() => setAboutOpen((open) => !open)} />
      {isAboutOpen && <AboutPanel onClose={() => setAboutOpen(false)} />}
      {/* FR-1260: the original's one Help menu; its Status is the Stats dialog above */}
      <HelpMenu onStatus={openStats} />
      {isDemo && (
        <BarButton
          name="Dashboard"
          title="Dashboard: every nation's numbers (Demo level)"
          icon={<UiIcon name="dashboard" />}
          aria-haspopup="dialog"
          onClick={() => setDashboardOpen((open) => !open)}
        />
      )}
      {isDemo && isDashboardOpen && <DebugDashboard onClose={() => setDashboardOpen(false)} />}
    </div>
  );
};

/**
 * The top bar (FR-465, FR-466; docs/specs/hud.md section 2a), in the spirit of the original's strip of season, year and
 * treasury: across the window's top, the right pane and the map drawn from its bottom (camera.ts mapAreaOf). Left, the
 * status blocks of two 16 px lines each: the nation, the turn (and the date), the cash (and last turn's change); right,
 * the buttons, Advance Turn last. FR-568: the score, its rank and the next Council moved to the Stats dialog. `data-edge-scroll`: a pointer over it never scrolls
 * the map (FR-479, FR-366). Below 700 px the nation and the "Turn:", "Cash:", "Score:" prefixes are hidden from sight
 * only (`topbar-wide-only`, FR-467).
 */
export const TopBar: React.FC = () => {
  const nation = useGameStore(selectActiveNation);
  return (
    <header className={styles.bar} data-testid="topbar" data-edge-scroll="">
      <div className={styles.status} data-testid="topbar-status">
        <div className={`${styles.nation} topbar-wide-only`} data-testid="topbar-nation">
          {nation && <NationFlag nationId={nation.id} />}
          {/* The title: short of room the name ends in an ellipsis (M12b review A11Y-5) */}
          <h2 className="hud-title" title={nation?.name}>
            {nation?.name ?? "HUD"}
          </h2>
        </div>
        <div className={`${styles.block} ${styles.turn}`} data-testid="topbar-turn">
          <TurnIndicator />
        </div>
        <div className={styles.block} data-testid="topbar-cash" role="group" aria-label="Treasury">
          <NationStats />
          <CashChange />
        </div>
      </div>
      <div className={styles.actions} data-testid="topbar-actions">
        <ActionButtons>
          <GameButtons />
        </ActionButtons>
      </div>
    </header>
  );
};

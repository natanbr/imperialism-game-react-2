import React from "react";
import { useGameStore } from "@/store/rootStore";
import { selectActiveNation } from "@/store/selectors";
import { NationFlag } from "../NationFlag";
import { HoverHint } from "./HoverHint";
import { CashChange, NationStats } from "./NationStats";
import { TurnIndicator } from "./TurnIndicator";
import styles from "./TopBar.module.css";

/**
 * The top bar (FR-465, FR-466; docs/specs/hud.md section 2a), the original's strip: the nation, the season and year (FR-1780), the cash
 * with last turn's change, and at its right end what the pointer is over (FR-1405). Its buttons moved to the right pane,
 * where the original has them (FR-1400 to FR-1403). Across the window's top; the right pane and the map are drawn from its
 * bottom (camera.ts mapAreaOf). `data-edge-scroll`: a pointer over it never scrolls the map (FR-479, FR-366). Below 700 px
 * the nation and the "Cash:" prefix are hidden from sight only (`topbar-wide-only`, FR-467).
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
      <HoverHint />
    </header>
  );
};

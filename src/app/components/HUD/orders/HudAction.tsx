import React from "react";
import { HudIcon, type HudIconName } from "./HudIcons";
import styles from "./Orders.module.css";

/**
 * FR-1301: one of the HUD's unit buttons, as the original's: a picture with no caption, the full name as its
 * accessible name, tooltip and hint (FR-1405). FR-1140's rule (owner 2026-12-11): an action the game would refuse is never offered as an
 * error: it shows "not allowed", says why on hover, and its click does nothing.
 */
export const HudAction: React.FC<{
  name: string;
  icon: HudIconName;
  onClick: () => void;
  /** Why the game would refuse it now; the button is "not allowed" while it is set. */
  refusal?: string;
  pressed?: boolean;
  testId?: string;
}> = ({ name, icon, onClick, refusal, pressed, testId }) => (
  <button
    type="button"
    className={`pane-plate ${styles.action}`}
    aria-label={name}
    title={refusal ? `${name}: ${refusal}` : name}
    aria-disabled={refusal ? true : undefined}
    aria-pressed={pressed}
    data-blocked={refusal ? "true" : undefined}
    data-testid={testId}
    onClick={refusal ? undefined : onClick}
  >
    <HudIcon name={icon} size={34} />
  </button>
);

/**
 * FR-1404: the selection's order buttons, first in the pane under the four screens and never scrolled away. The first row
 * has the same four places for every unit, as the original's: next unit, sleep, no orders this turn, and disband (a
 * squadron's: cancel its order); what only that unit can do follows on the next row.
 */
export const HudActions: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className={styles.actions} role="group" aria-label={label}>
    {children}
  </div>
);

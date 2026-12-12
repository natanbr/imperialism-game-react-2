import React from "react";
import { HudIcon, type HudIconName } from "./HudIcons";
import styles from "./Orders.module.css";

/**
 * FR-1301: one of the HUD's unit buttons, as the original's: an icon over a one-word caption, the full name as its
 * accessible name and tooltip. FR-1140's rule (owner 2026-12-11): an action the game would refuse is never offered as an
 * error: it shows "not allowed", says why on hover, and its click does nothing.
 */
export const HudAction: React.FC<{
  name: string;
  caption: string;
  icon: HudIconName;
  onClick: () => void;
  /** Why the game would refuse it now; the button is "not allowed" while it is set. */
  refusal?: string;
  pressed?: boolean;
  testId?: string;
}> = ({ name, caption, icon, onClick, refusal, pressed, testId }) => (
  <button
    type="button"
    className={styles.action}
    aria-label={name}
    title={refusal ? `${name}: ${refusal}` : name}
    aria-disabled={refusal ? true : undefined}
    aria-pressed={pressed}
    data-blocked={refusal ? "true" : undefined}
    data-testid={testId}
    onClick={refusal ? undefined : onClick}
  >
    <HudIcon name={icon} />
    <span className={styles.caption} aria-hidden="true">{caption}</span>
  </button>
);

/** A row of unit buttons, wrapping as the pane needs. */
export const HudActions: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className={styles.actions} role="group" aria-label={label}>
    {children}
  </div>
);

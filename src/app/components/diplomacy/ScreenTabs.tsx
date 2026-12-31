"use client";
import React, { useRef } from "react";
import { ActionPicture } from "./DiplomacyIcons";
import type { DiplomacyIconName } from "./iconNames";
import { DIPLOMACY_SCREENS, type DiplomacyScreen } from "./worldMapView";
import styles from "./DiplomacyScreen.module.css";

/** The original's blue "i" medallion (08, 09, 10: its Information button), drawn: the pack has no information picture. */
export const InfoMedallion: React.FC<{ size?: number }> = ({ size = 30 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false" data-art="info-medallion">
    <circle cx="16" cy="16" r="14.5" style={{ fill: "var(--color-surface-raised)", stroke: "var(--color-flag-map-2)" }} strokeWidth="2.5" />
    <circle cx="16" cy="9.5" r="2.3" style={{ fill: "var(--color-flag-map-2)" }} />
    <path d="M12.5 14 H17.6 V22.5 H19.8 V25 H12.5 V22.5 H14.7 V16.5 H12.5 Z" style={{ fill: "var(--color-flag-map-2)" }} />
  </svg>
);

/** FR-1682: each screen's picture: the scroll of the overtures, the grant's paper, the trade token, the swords. */
const TAB_ICON: Record<Exclude<DiplomacyScreen, "info">, DiplomacyIconName> = {
  overtures: "embassy",
  grants: "grant",
  policies: "subsidy25",
  military: "army",
};

interface Props {
  screen: DiplomacyScreen;
  onChoose: (screen: DiplomacyScreen) => void;
  /** The case's id: the chosen tab's panel. */
  panelId: string;
  tabId: (screen: DiplomacyScreen) => string;
}

/**
 * FR-1067, FR-1682: the screens (five since FR-1104) as cards at the left edge of the panel under the map, as in the
 * original, each a picture with its name as its tooltip, the chosen one joined to the panel. A tab list: the arrows
 * (wrapping), Home and End move the focus and the choice; only the chosen card is in the Tab order.
 */
export const ScreenTabs: React.FC<Props> = ({ screen, onChoose, panelId, tabId }) => {
  const refs = useRef(new Map<DiplomacyScreen, HTMLButtonElement>());
  const onKeyDown = (event: React.KeyboardEvent) => {
    // A key with a modifier belongs to the browser or the system (Alt+Left goes back), never to the tabs
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const at = DIPLOMACY_SCREENS.findIndex((s) => s.id === screen);
    const n = DIPLOMACY_SCREENS.length;
    const targets: Record<string, number> = { ArrowRight: (at + 1) % n, ArrowDown: (at + 1) % n, ArrowLeft: (at - 1 + n) % n, ArrowUp: (at - 1 + n) % n, Home: 0, End: n - 1 };
    const target = targets[event.key];
    if (target === undefined) return;
    event.preventDefault();
    const next = DIPLOMACY_SCREENS[target].id;
    onChoose(next);
    refs.current.get(next)?.focus();
  };
  return (
    <div role="tablist" aria-label="Diplomacy screens" aria-orientation="vertical" className={styles.screenTabs} onKeyDown={onKeyDown}>
      {DIPLOMACY_SCREENS.map(({ id, label }) => {
        const chosen = id === screen;
        return (
          <button
            key={id}
            ref={(el) => {
              if (el) refs.current.set(id, el);
              else refs.current.delete(id);
            }}
            id={tabId(id)}
            type="button"
            role="tab"
            aria-label={label}
            title={label}
            aria-selected={chosen}
            aria-controls={chosen ? panelId : undefined}
            tabIndex={chosen ? 0 : -1}
            className={`${styles.screenTab} ${chosen ? styles.screenTabChosen : ""}`}
            data-testid={`screen-tab-${id}`}
            onClick={() => onChoose(id)}
          >
            {id === "info" ? <InfoMedallion /> : <ActionPicture name={TAB_ICON[id]} size={id === "overtures" ? 28 : 30} />}
            <span className={styles.srOnly}>{label}</span>
          </button>
        );
      })}
    </div>
  );
};

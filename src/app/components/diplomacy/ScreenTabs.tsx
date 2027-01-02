"use client";
import React, { useRef } from "react";
import { DiplomacyIcon } from "./DiplomacyIcons";
import type { DiplomacyIconName } from "./iconNames";
import { DIPLOMACY_SCREENS, type DiplomacyScreen } from "./worldMapView";
import styles from "./DiplomacyScreen.module.css";

/** FR-1760: each screen's picture: the globe, the sealed scroll, the purse, the scales, the swords. */
const TAB_ICON: Record<DiplomacyScreen, DiplomacyIconName> = {
  info: "world",
  overtures: "treaties",
  grants: "grant",
  policies: "trade",
  military: "swords",
};

interface Props {
  screen: DiplomacyScreen;
  onChoose: (screen: DiplomacyScreen) => void;
  /** The case's id: the chosen tab's panel. */
  panelId: string;
  tabId: (screen: DiplomacyScreen) => string;
}

/**
 * FR-1067, FR-1760: the screens (five since FR-1104) as the folders at the desk's left edge (FR-1769), each its picture and its name, the
 * chosen one drawn out to the map. A tab list: the arrows (wrapping), Home and End move the focus and the choice; only the chosen tab
 * is in the Tab order.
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
            aria-selected={chosen}
            aria-controls={chosen ? panelId : undefined}
            tabIndex={chosen ? 0 : -1}
            className={`${styles.screenTab} ${chosen ? styles.screenTabChosen : ""}`}
            data-testid={`screen-tab-${id}`}
            onClick={() => onChoose(id)}
          >
            <DiplomacyIcon name={TAB_ICON[id]} size={46} />
            {label}
          </button>
        );
      })}
    </div>
  );
};

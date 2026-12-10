"use client";
import React, { useRef } from "react";
import { InkPicture } from "../art/ArtPicture";
import { DIPLOMACY_ART } from "../art/inkArt";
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

const TAB_ART: Record<Exclude<DiplomacyScreen, "info">, string> = {
  overtures: DIPLOMACY_ART.pact,
  grants: DIPLOMACY_ART.grant,
  policies: DIPLOMACY_ART.subsidy,
  military: DIPLOMACY_ART.war,
};

interface Props {
  screen: DiplomacyScreen;
  onChoose: (screen: DiplomacyScreen) => void;
  /** The case's id: the chosen tab's panel. */
  panelId: string;
  tabId: (screen: DiplomacyScreen) => string;
}

/**
 * FR-1067: the screens (five since FR-1104) as file cards standing on the map's case, the chosen one joined to it. A tab list: Arrow Left and
 * Right (wrapping), Home and End move the focus and the choice; only the chosen card is in the Tab order.
 */
export const ScreenTabs: React.FC<Props> = ({ screen, onChoose, panelId, tabId }) => {
  const refs = useRef(new Map<DiplomacyScreen, HTMLButtonElement>());
  const onKeyDown = (event: React.KeyboardEvent) => {
    // A key with a modifier belongs to the browser or the system (Alt+Left goes back), never to the tabs
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const at = DIPLOMACY_SCREENS.findIndex((s) => s.id === screen);
    const n = DIPLOMACY_SCREENS.length;
    const targets: Record<string, number> = { ArrowRight: (at + 1) % n, ArrowLeft: (at - 1 + n) % n, Home: 0, End: n - 1 };
    const target = targets[event.key];
    if (target === undefined) return;
    event.preventDefault();
    const next = DIPLOMACY_SCREENS[target].id;
    onChoose(next);
    refs.current.get(next)?.focus();
  };
  return (
    <div role="tablist" aria-label="Diplomacy screens" className={styles.screenTabs} onKeyDown={onKeyDown}>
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
            aria-selected={chosen}
            aria-controls={chosen ? panelId : undefined}
            tabIndex={chosen ? 0 : -1}
            className={`${styles.screenTab} ${chosen ? styles.screenTabChosen : ""}`}
            data-testid={`screen-tab-${id}`}
            onClick={() => onChoose(id)}
          >
            {id === "info" ? <InfoMedallion /> : <InkPicture src={TAB_ART[id]} alt="" size={30} className={styles.screenTabArt} />}
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
};

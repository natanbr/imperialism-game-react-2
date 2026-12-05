"use client";
import React, { useEffect, useId, useMemo, useRef } from "react";
import { useGameStore } from "@/store/rootStore";
import { selectActiveNation } from "@/store/selectors";
import { InkPicture, UiIcon } from "../art/ArtPicture";
import { CAPITOL_ART, CITY_GROUND_ART, GROUND_ART } from "../art/inkArt";
import { isDialogOpen, isField } from "@/hooks/useMapKeyboard";
import { CITY_SPOTS, cityPlots, type CityPlot } from "./cityLayout";
import { CityHud } from "./CityHud";
import styles from "./City.module.css";

/**
 * FR-870: a picture's address as a CSS `url()` for a custom property. A relative `url()` in a custom property resolves
 * against the style sheet that reads it (the CSS chunk), not the page, so the painted capital failed to load wherever the
 * game is served with relative asset paths (the playable preview). Resolved against the page here, it loads everywhere.
 */
export const pageUrl = (src: string): string =>
  `url(${typeof document === "undefined" ? src : new URL(src, document.baseURI).href})`;

const Plot: React.FC<{ plot: CityPlot; onOpen: (plot: CityPlot) => void }> = ({ plot, onOpen }) => {
  const empty = plot.emptyReason !== null;
  const spot = CITY_SPOTS[plot.id];
  const place = { "--x": `${spot.x}%`, "--y": `${spot.y}%`, "--w": `${spot.w}%`, "--ar": spot.ar ?? 1 } as React.CSSProperties;
  return (
    <li className={styles.plot} style={place} data-plot={plot.id} data-stagger={spot.stagger || undefined}>
      <button
        type="button"
        className={styles.building}
        data-testid={`city-${plot.id}`}
        data-empty={empty || undefined}
        disabled={empty}
        title={empty ? `${plot.name}: ${plot.emptyReason}` : `Open ${plot.name}`}
        onClick={() => onOpen(plot)}
      >
        <span className={plot.artKind === "icon" ? styles.iconStand : styles.stand}>
          <InkPicture src={plot.art} alt="" className={styles.picture} />
        </span>
        <span className={styles.plate}>
          <span className={styles.name}>{plot.name}</span>
          <span className={styles.note}>{plot.note}</span>
        </span>
      </button>
    </li>
  );
};

/**
 * FR-726: the way into the City, a labelled button at the map area's bottom left above the zoom steps (the top bar is full
 * at 1800 px and on a phone), and the key "c" (not in a form field, not under a dialog). The City covers it while open.
 */
export const CityButton: React.FC = () => {
  const openCity = useGameStore((s) => s.openCity);
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || isField(e.target) || isDialogOpen()) return;
      if (e.key !== "c" && e.key !== "C") return;
      e.preventDefault();
      const { isCityOpen, openCity: open, closeCity } = useGameStore.getState();
      if (isCityOpen) closeCity();
      else open();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  return (
    <button type="button" className={styles.cityButton} title='City: click a building to open it (key "c")' onClick={openCity} data-edge-scroll="" data-tutorial="city">
      {/* From the interface sheet, already loaded for the top bar: no extra first-paint file (FR-339) */}
      <UiIcon src={CAPITOL_ART} size={28} />
      City
    </button>
  );
};

/**
 * FR-726: the City, the capital drawn as its buildings as in the original game (on the painted capital, FR-731), in
 * place of the map under the top bar; each building is a button that opens its screen over it (FR-727, FR-729). Not a dialog: dialogs open over it and give
 * it back when they close. "Back to map", the key "c" and Escape (with no dialog open) return to the map.
 * Mounted only while open, so its pictures load only then (the first-paint budget, FR-339).
 */
export const CityView: React.FC = () => {
  const isOpen = useGameStore((s) => s.isCityOpen);
  return isOpen ? <CityScene /> : null;
};

const CityScene: React.FC = () => {
  const game = useGameStore((s) => s.game);
  const nation = useGameStore(selectActiveNation);
  const closeCity = useGameStore((s) => s.closeCity);
  const openCityTarget = useGameStore((s) => s.openCityTarget);
  const titleId = useId();
  const back = useRef<HTMLButtonElement>(null);
  const plots = useMemo(() => (nation ? cityPlots(game, nation) : []), [game, nation]);

  // The focus comes in on open, so the keyboard starts in the City, and goes back where it was on close (as a dialog's)
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    back.current?.focus();
    return () => {
      if (opener?.isConnected) opener.focus();
    };
  }, []);
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // With a dialog open, Escape is the dialog's key
      if (e.key !== "Escape" || e.defaultPrevented || isDialogOpen()) return;
      e.preventDefault();
      closeCity();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closeCity]);

  const ground = {
    "--city-grass": pageUrl(GROUND_ART.grass),
    "--city-water": pageUrl(GROUND_ART.water),
    "--city-scene": pageUrl(CITY_GROUND_ART),
  } as React.CSSProperties;

  return (
    <section className={styles.city} aria-labelledby={titleId} data-testid="city-view" data-edge-scroll="" style={ground}>
      <header className={styles.header}>
        <h2 id={titleId} className={styles.title}>
          {/* The capital has no name of its own: the map labels it with the country's (FR-772) */}
          The capital of {nation?.name ?? "the nation"}
        </h2>
        <p className={styles.hint}>Click a building to open it.</p>
        <button ref={back} type="button" className={styles.back} onClick={closeCity}>
          Back to map
        </button>
      </header>
      <div className={styles.main}>
        {/* FR-731: the painted capital, its buildings standing in its lots */}
        <div className={styles.stage}>
          <div className={styles.scene} data-testid="city-scene">
            <div className={styles.patch} aria-hidden="true" />
            <ul className={styles.grid} aria-label="Buildings">
              {plots.map((plot) => (
                <Plot key={plot.id} plot={plot} onOpen={(p) => openCityTarget(p.target)} />
              ))}
            </ul>
          </div>
        </div>
        <CityHud />
      </div>
    </section>
  );
};

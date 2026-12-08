"use client";
import React, { useEffect, useId, useMemo, useRef } from "react";
import { useGameStore } from "@/store/rootStore";
import { selectActiveNation } from "@/store/selectors";
import { UiIcon } from "../art/ArtPicture";
import { CAPITOL_ART, GROUND_ART } from "../art/inkArt";
import { isDialogOpen, isField } from "@/hooks/useMapKeyboard";
import { cityPlots, type CityPlot } from "./cityView";
import { CITY_BASE_ART, CITY_CANVAS, LAYER_OF, cityPatches, hitClipPath, labelAnchor, percentBox, type CityPatch } from "./cityDevelopment";
import { CityHud } from "./CityHud";
import styles from "./City.module.css";

/**
 * FR-870: a picture's address as a CSS `url()` for a custom property. A relative `url()` in a custom property resolves
 * against the style sheet that reads it (the CSS chunk), not the page, so a picture failed to load wherever the game is
 * served with relative asset paths (the playable preview). Resolved against the page here, it loads everywhere.
 */
export const pageUrl = (src: string): string =>
  `url(${typeof document === "undefined" ? src : new URL(src, document.baseURI).href})`;

/** FR-961: a plot's label, the accessible control, standing near the bottom of its layer (`labelAnchor`). */
const Plot = React.forwardRef<HTMLButtonElement, { plot: CityPlot; onOpen: (plot: CityPlot) => void }>(({ plot, onOpen }, ref) => {
  const empty = plot.emptyReason !== null;
  const at = labelAnchor(plot.id);
  const place = { "--x": `${(at.x / CITY_CANVAS.width) * 100}%`, "--y": `${(at.y / CITY_CANVAS.height) * 100}%` } as React.CSSProperties;
  return (
    <li className={styles.plot} style={place} data-plot={plot.id}>
      <button
        ref={ref}
        type="button"
        className={styles.building}
        data-testid={`city-${plot.id}`}
        data-empty={empty || undefined}
        disabled={empty}
        title={empty ? `${plot.name}: ${plot.emptyReason}` : `Open ${plot.name}`}
        onClick={() => onOpen(plot)}
      >
        <span className={styles.plate}>
          <span className={styles.name}>{plot.name}</span>
          <span className={styles.note}>{plot.note}</span>
        </span>
      </button>
    </li>
  );
});
Plot.displayName = "Plot";

/** FR-960: one patch at its registered box and z-index on the canvas, scaled with the scene. */
const Patch: React.FC<{ patch: CityPatch }> = ({ patch: { layer, level, src } }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img
    className={styles.patch}
    src={src}
    alt=""
    decoding="async"
    draggable={false}
    style={{ ...percentBox(layer), zIndex: layer.zIndex }}
    data-layer={layer.id}
    data-level={level}
  />
);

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
 * FR-726: the City, the capital drawn as its buildings as in the original game (the development set, FR-960), in place of
 * the map under the top bar; each building's label is a button that opens its screen over it (FR-727, FR-729), and its
 * picture opens it for the mouse (FR-962). Not a dialog: dialogs open over it and give it back when they close. "Back to
 * map", the key "c" and Escape (with no dialog open) return to the map. Mounted only while open, so its pictures load only
 * then (the first-paint budget, FR-339).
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
  const patches = useMemo(() => (nation ? cityPatches(nation, plots) : []), [nation, plots]);
  const labels = useRef<Partial<Record<CityPlot["id"], HTMLButtonElement | null>>>({});
  const open = (plot: CityPlot) => openCityTarget(plot.target);
  // A click on a picture hands the focus to its label first, so a dialog gives it back to the accessible control
  const openFromPicture = (plot: CityPlot) => {
    labels.current[plot.id]?.focus();
    open(plot);
  };
  // FR-962: an open plot alone on its layer is also its picture's click area
  const clickable = plots.filter((p) => p.emptyReason === null && LAYER_OF[p.id].plots.length === 1);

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

  const ground = { "--city-grass": pageUrl(GROUND_ART.grass) } as React.CSSProperties;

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
        {/* FR-960: the base, each building's patch at its size and the click areas, then the labels in reading order */}
        <div className={styles.stage}>
          <div className={styles.scene} data-testid="city-scene">
            <div className={styles.layers} aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className={styles.base} src={CITY_BASE_ART} alt="" decoding="async" draggable={false} data-testid="city-base" />
              {patches.map((patch) => (
                <Patch key={patch.layer.id} patch={patch} />
              ))}
              {clickable.map((plot) => (
                <div
                  key={plot.id}
                  className={styles.hit}
                  style={{ ...percentBox(LAYER_OF[plot.id]), zIndex: LAYER_OF[plot.id].zIndex, clipPath: hitClipPath(LAYER_OF[plot.id]) }}
                  tabIndex={-1}
                  title={`Open ${plot.name}`}
                  data-hit={plot.id}
                  onClick={() => openFromPicture(plot)}
                />
              ))}
            </div>
            <ul className={styles.grid} aria-label="Buildings">
              {plots.map((plot) => (
                <Plot
                  key={plot.id}
                  ref={(button) => {
                    labels.current[plot.id] = button;
                  }}
                  plot={plot}
                  onOpen={open}
                />
              ))}
            </ul>
          </div>
        </div>
        <CityHud />
      </div>
    </section>
  );
};

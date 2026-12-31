"use client";
import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { useGameStore } from "@/store/rootStore";
import { selectActiveNation } from "@/store/selectors";
import { isDialogOpen, isField } from "@/hooks/useMapKeyboard";
import { cityPlots, type CityPlot } from "./cityLayout";
import {
  CITY_BASE_ART,
  CITY_CANVAS,
  LAYER_OF,
  areaClipPath,
  cityAreas,
  cityPatches,
  hitClipPath,
  labelAnchor,
  labelledPlot,
  percentBox,
  type CityArea,
  type CityPatch,
} from "./cityDevelopment";
import { CITY_PUFF_ART, drawnStateArt, siteStates, smokeOf, stateArt, type SiteState } from "./cityStates";
import { useCityArtPreload, useCityArtReady } from "./cityArtPreload";
import { CityHud } from "./CityHud";
import { ScreenSwitch } from "../card/ScreenSwitch";
import { HudIcon } from "../HUD/orders/HudIcons";
import { PaneButton } from "../HUD/PaneButton";
import styles from "./City.module.css";

/** A plot's tooltip; an industrial site says its state in words too (FR-1742). */
const openTitle = (plot: CityPlot, state: SiteState | null) => `Open ${plot.name}${state === null ? "" : state === "working" ? " (working this turn)" : " (idle this turn)"}`;

/** FR-961: a plot's label, the accessible control, standing near the bottom of its layer (`labelAnchor`), FR-1047. */
const Plot = React.forwardRef<HTMLButtonElement, { plot: CityPlot; state: SiteState | null; onOpen: (plot: CityPlot) => void }>(({ plot, state, onOpen }, ref) => {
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
        title={empty ? `${plot.name}: ${plot.emptyReason}` : openTitle(plot, state)}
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

/**
 * FR-1048, FR-1076: a plot with no label (the Capitol's halves, the train): the button is its picture's area, clipped to
 * its outline (--clip), named by the plot, its tooltip "Open <name>". In the narrow layout it is a card like the labels (City.module.css).
 */
const AreaPlot: React.FC<{ plot: CityPlot; area: CityArea; onOpen: (plot: CityPlot) => void }> = ({ plot, area, onOpen }) => {
  // Custom properties, not left/top/width/height, so the narrow layout's cards can drop the box (City.module.css)
  const box = percentBox(area);
  const place = { "--left": box.left, "--top": box.top, "--width": box.width, "--height": box.height, "--clip": areaClipPath(area) } as React.CSSProperties;
  return (
    <li className={styles.areaPlot} style={place} data-plot={plot.id} data-area={plot.id}>
      <button
        type="button"
        className={`${styles.building} ${styles.areaButton}`}
        data-testid={`city-${plot.id}`}
        aria-label={plot.name}
        title={`Open ${plot.name}`}
        onClick={() => onOpen(plot)}
      >
        <span className={styles.plate} aria-hidden="true">
          <span className={styles.name}>{plot.name}</span>
          <span className={styles.note}>{plot.note}</span>
        </span>
      </button>
      {/* FR-1090 (owner 2026-12-10, "missing labels for the clickable areas"): the area's name shows on hover and focus */}
      <span className={`${styles.plate} ${styles.areaLabel}`} aria-hidden="true" data-testid={`city-label-${plot.id}`}>
        <span className={styles.name}>{plot.name}</span>
      </span>
    </li>
  );
};

/**
 * FR-960: one patch at its registered box and z-index on the canvas, scaled with the scene; over it, in the same box, what
 * its state adds or takes away (FR-1742, FR-1743).
 */
const Patch: React.FC<{ patch: CityPatch; state: SiteState | null }> = ({ patch: { layer, level, src }, state }) => {
  const place = { ...percentBox(layer), zIndex: layer.zIndex };
  const over = stateArt(layer.id, level, state);
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className={styles.patch}
        src={src}
        alt=""
        decoding="async"
        draggable={false}
        style={place}
        data-layer={layer.id}
        data-level={level}
        data-state={state ?? undefined}
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {over && <img className={styles.patch} src={over} alt="" decoding="async" draggable={false} style={place} data-over={layer.id} />}
    </>
  );
};

/** FR-1744: how many puffs a plume has; City.module.css spaces them out. */
const PUFFS = [0, 1, 2, 3, 4, 5, 6, 7] as const;

/** FR-1744: the smoke of one chimney, its foot at the chimney's mouth; its puffs drift up slowly, or stand still for reduced motion. */
const Smoke: React.FC<{ at: { x: number; y: number }; steam: boolean }> = ({ at, steam }) => (
  <span
    className={`${styles.smoke} ${steam ? styles.steam : ""}`}
    style={{ left: `${(at.x / CITY_CANVAS.width) * 100}%`, top: `${(at.y / CITY_CANVAS.height) * 100}%` }}
    data-smoke=""
  >
    {PUFFS.map((i) => (
      // eslint-disable-next-line @next/next/no-img-element
      <img key={i} src={CITY_PUFF_ART} alt="" decoding="async" draggable={false} style={{ "--puff": i } as React.CSSProperties} />
    ))}
  </span>
);

/**
 * FR-726, FR-1402: the way into the City, one of the right pane's four screens (it lay over the map's bottom left), and the
 * key "c" (not in a form field, not under a dialog). The City covers it while open.
 */
export const CityButton: React.FC = () => {
  const openCity = useGameStore((s) => s.openCity);
  // FR-1052: the City's art is fetched and decoded from the first input on the map, so its first visit paints whole
  useCityArtPreload();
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
    // The picture is from the interface sheet, already loaded for the pane: no extra first-paint file (FR-339)
    <PaneButton name="City" title="City: your industry, click a building to open it (key 2 or C)" icon={<HudIcon name="factory" size={34} />} onClick={openCity} data-tutorial="city" />
  );
};

/**
 * FR-726: the City, the capital drawn as its buildings as in the original game (the development set, FR-960), a popup over
 * the map under the top bar (FR-980); each building's label is a button that opens its screen over it (FR-727, FR-729),
 * and its picture opens it for the mouse (FR-962). Not a dialog (no dialog role, so "c" and Escape stay its keys): dialogs
 * open over it and give it back when they close. Its × ("Back to map"), the key "c" and Escape (with no dialog open) return
 * to the map. Mounted only while open; its pictures are preloaded from the map's first input (FR-1052), never in the first
 * paint (FR-339), and it shows them once decoded (FR-1053).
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
  // FR-1742: which sites work this turn, as the orders stand now
  const stateOf = useMemo(() => (nation ? siteStates(game, nation) : () => null), [game, nation]);
  // FR-1053: the scene shows when its base and patches are decoded, never a half-painted City
  const art = useMemo(() => [CITY_BASE_ART, ...patches.map((p) => p.src), ...drawnStateArt(patches, stateOf)], [patches, stateOf]);
  const artReady = useCityArtReady(art);
  const areas = useMemo(() => new Map(cityAreas().map((a) => [a.plot, a])), []);
  const labels = useRef<Partial<Record<CityPlot["id"], HTMLButtonElement | null>>>({});
  const open = (plot: CityPlot) => openCityTarget(plot.target);
  // A click on a picture hands the focus to its label first, so a dialog gives it back to the accessible control
  const openFromPicture = (plot: CityPlot) => {
    labels.current[plot.id]?.focus();
    open(plot);
  };
  // FR-962, FR-1049: an open plot alone on its layer is also its picture's click area (the Capitol's halves and the train,
  // FR-1048 and FR-1076, are their own)
  const clickable = plots.filter((p) => p.emptyReason === null && labelledPlot(p.id));

  // The focus comes in on open, so the keyboard starts in the City, and goes back where it was on close (as a dialog's).
  // Trap (e2e FR-980): the commit that opens the City makes the map's wrapper inert, and the browser moves the focus off the
  // City button to the body at once, before any effect runs; so the opener is read on the first render, before that commit.
  const [opener] = useState(() => (document.activeElement instanceof HTMLElement ? document.activeElement : null));
  useEffect(() => {
    back.current?.focus();
    return () => {
      if (opener?.isConnected) opener.focus();
    };
  }, [opener]);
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

  return (
    // FR-980: a popup over the map under the top bar; City.module.css sizes the 3:2 scene from the area's container units,
    // as large as fits, with the HUD strip flush against its edge
    <div className={styles.city} data-testid="city-view" data-edge-scroll="">
      <section className={styles.popup} aria-labelledby={titleId} data-testid="city-popup">
        <header className={styles.titleBar}>
          <h2 id={titleId} className={styles.title}>
            {/* The capital has no name of its own: the map labels it with the country's (FR-772) */}
            The capital of {nation?.name ?? "the nation"}
          </h2>
          <ScreenSwitch current="city" />
          <button ref={back} type="button" className={styles.back} aria-label="Back to map" title='Back to map (Escape or "c")' onClick={closeCity}>
            <span aria-hidden="true">×</span>
          </button>
        </header>
        <div className={styles.body}>
          {/* FR-960: the base, each building's patch at its size and the click areas, then the labels in reading order */}
          <div className={styles.scene} data-testid="city-scene" data-art-ready={artReady}>
            <div className={styles.layers} aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className={styles.base} src={CITY_BASE_ART} alt="" decoding="async" draggable={false} data-testid="city-base" />
              {patches.map((patch) => (
                <Patch key={patch.layer.id} patch={patch} state={stateOf(patch.layer)} />
              ))}
              {patches.flatMap((patch) =>
                smokeOf(patch, stateOf(patch.layer)).map((at, i) => <Smoke key={`${patch.layer.id}-${i}`} at={at} steam={patch.layer.id === "refinery"} />)
              )}
              {clickable.map((plot) => (
                <div
                  key={plot.id}
                  className={styles.hit}
                  style={{ ...percentBox(LAYER_OF[plot.id]), zIndex: LAYER_OF[plot.id].zIndex, clipPath: hitClipPath(LAYER_OF[plot.id]) }}
                  tabIndex={-1}
                  title={openTitle(plot, stateOf(LAYER_OF[plot.id]))}
                  data-hit={plot.id}
                  onClick={() => openFromPicture(plot)}
                />
              ))}
            </div>
            <ul className={styles.grid} aria-label="Buildings">
              {plots.map((plot) => {
                const area = areas.get(plot.id);
                return area ? (
                  <AreaPlot key={plot.id} plot={plot} area={area} onOpen={open} />
                ) : (
                  <Plot
                    key={plot.id}
                    ref={(button) => {
                      labels.current[plot.id] = button;
                    }}
                    plot={plot}
                    state={plot.emptyReason === null ? stateOf(LAYER_OF[plot.id]) : null}
                    onOpen={open}
                  />
                );
              })}
            </ul>
          </div>
          <CityHud />
        </div>
      </section>
    </div>
  );
};

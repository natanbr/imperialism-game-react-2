"use client";
import React, { useEffect, useId, useMemo, useRef } from "react";
import { useGameStore } from "@/store/rootStore";
import { selectActiveNation } from "@/store/selectors";
import { InkPicture } from "../art/ArtPicture";
import { GROUND_ART, terrainArt } from "../art/inkArt";
import { TerrainType } from "@/types/Tile";
import { isDialogOpen } from "@/hooks/useKeyboardShortcuts";
import { cityPlots, type CityPlot } from "./cityView";
import styles from "./City.module.css";


const Plot: React.FC<{ plot: CityPlot; onOpen: (plot: CityPlot) => void }> = ({ plot, onOpen }) => {
  const empty = plot.emptyReason !== null;
  return (
    <li className={styles.plot} style={{ "--area": plot.id } as React.CSSProperties} data-plot={plot.id}>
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
 * FR-726 (roadmap IS-30): the City, the capital drawn as its buildings as in the original game, in place of the map under the
 * top bar; each building is a button that opens its screen over it (FR-727). Not a dialog: dialogs open over it and give
 * it back when they close. "Back to map", the top bar's City button and Escape (with no dialog open) return to the map.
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

  // The focus comes in on open, so the keyboard starts in the City
  useEffect(() => back.current?.focus(), []);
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
    "--city-grass": `url(${GROUND_ART.grass})`,
    "--city-water": `url(${GROUND_ART.water})`,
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
      <ul className={styles.grid} aria-label="Buildings">
        {plots.map((plot) => (
          <Plot key={plot.id} plot={plot} onOpen={(p) => openCityTarget(p.target)} />
        ))}
        {/* A park of the pack's trees in the one plot no building takes (decorative) */}
        <li className={styles.park} aria-hidden="true">
          <InkPicture src={terrainArt(TerrainType.HardwoodForest)!} alt="" />
          <InkPicture src={terrainArt(TerrainType.HardwoodForest)!} alt="" />
        </li>
      </ul>
    </section>
  );
};

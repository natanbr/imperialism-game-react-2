import React, { useMemo } from "react";
import { useGameStore } from "@/store/rootStore";
import type { GameMap } from "@/types/Map";
import { InkPicture } from "../art/ArtPicture";
import { FlagDrawing } from "../NationFlag";
import { seaLabels, seaRegionBorderPath, squadronMarks, tileCentrePx } from "../navy/squadronView";
import { fleetSelectedText } from "../navy/fleetOnMap";
import { harboursOf } from "../navy/harbours";
import { nationMark } from "../nationMark";
import styles from "./SeaLayer.module.css";

/**
 * FR-696: the named sea regions: a faint dashed line where two meet and each one's name on its water. Drawn from the
 * map alone, so it is memoised with it and never redrawn by a turn.
 */
export const SeaNames: React.FC<{ map: GameMap; width: number; height: number }> = React.memo(({ map, width, height }) => {
  const labels = useMemo(() => seaLabels(map), [map]);
  const lines = useMemo(() => seaRegionBorderPath(map), [map]);
  return (
    <svg width={width} height={height} className={styles.seaNames} data-testid="sea-names" aria-hidden="true">
      {lines && <path d={lines} className={styles.seaLine} data-testid="sea-line" />}
      {labels.map((l) => (
        <text key={l.regionId} x={l.x} y={l.y} className={styles.seaName} data-testid="sea-name" data-region-id={l.regionId}>
          {l.name}
        </text>
      ))}
    </svg>
  );
});
SeaNames.displayName = "SeaNames";

/** FR-1624: a compass and its needle: our squadron is on its way here, not here yet. */
const NavigationMark: React.FC = () => (
  <svg viewBox="0 0 18 18" className={styles.navigation} data-testid="squadron-navigation" aria-hidden="true" focusable="false">
    <circle cx="9" cy="9" r="8" className={styles.navigationDial} />
    <path d="M9 2.2V3.8M9 14.2V15.8M2.2 9H3.8M14.2 9H15.8" className={styles.navigationTicks} />
    <path d="M13.2 4.8L10.6 10.6 7.4 7.4Z" className={styles.navigationNorth} />
    <path d="M4.8 13.2L7.4 7.4 10.6 10.6Z" className={styles.navigationSouth} />
  </svg>
);

/**
 * FR-697, FR-1622: every squadron on the water where it is: its strongest ship, about a tile wide, under its owner's
 * flag as in the original, with its number of ships when there are more than one; a blockade or a landing site has its mark. FR-890 (owner 2026-12-05, replaces FR-698's Shipyard): our own are
 * toggle buttons that select the squadron on the map, as in Imp1, so a click on a coast sends it there (no City, no
 * Capital); the others name themselves on hover. FR-1624: ours on its way is drawn faded where it goes, under a compass.
 */
export const SquadronMarks: React.FC = () => {
  const game = useGameStore((s) => s.game);
  const activeNationId = useGameStore((s) => s.activeNationId);
  const fleetSelection = useGameStore((s) => s.fleetSelection);
  const marks = useMemo(() => squadronMarks(game, activeNationId), [game, activeNationId]);
  if (marks.length === 0) return null;
  const toggle = (fleetId: string) => {
    const { selectFleet, showMapStatus, clearMapStatus } = useGameStore.getState();
    const fleet = game.fleets.find((f) => f.id === fleetId);
    if (fleetSelection === fleetId || !fleet) {
      selectFleet(null);
      clearMapStatus();
      return;
    }
    selectFleet(fleetId);
    showMapStatus(fleetSelectedText(game, fleet));
  };
  return (
    <div className={styles.squadrons} data-testid="squadrons">
      {marks.map((m) => {
        const body = (
          <>
            <span className={styles.ship} data-testid="squadron-ship">
              <InkPicture src={m.art} alt="" className={styles.shipArt} />
              <FlagDrawing mark={m.flag} className={styles.flag} data-testid="squadron-flag"
                style={{ color: m.colour, left: `${m.masthead.x * 100}%`, top: `${m.masthead.y * 100}%` }} />
            </span>
            {m.ships > 1 && <span className={styles.count} data-testid="squadron-count">{m.ships}</span>}
            {m.placeArt && <InkPicture src={m.placeArt} alt="" className={styles.mission} testId="squadron-mission" />}
            {m.onTheWay && <NavigationMark />}
          </>
        );
        const common = {
          className: styles.squadron,
          style: { left: m.x, top: m.y },
          title: m.label,
          "data-testid": "squadron",
          "data-fleet-id": m.fleetId,
          "data-tile-id": m.tileId,
          "data-place": m.place,
          "data-on-the-way": m.onTheWay || undefined,
        };
        return m.own ? (
          <button key={m.fleetId} type="button" aria-label={`${m.label}. Select it to sail`} aria-pressed={fleetSelection === m.fleetId}
            data-selected={fleetSelection === m.fleetId || undefined} onClick={() => toggle(m.fleetId)} {...common}>
            {body}
          </button>
        ) : (
          <span key={m.fleetId} role="img" aria-label={m.label} {...common}>
            {body}
          </span>
        );
      })}
    </div>
  );
};

/**
 * FR-1668: while a squadron of ours is selected, an anchor on the water at every other Great Power's capital, in its
 * colour, ringed red when we are at war with it: a click there sails to it or, in war, blockades it. The click is the tile's.
 */
export const HarbourMarks: React.FC = () => {
  const game = useGameStore((s) => s.game);
  const activeNationId = useGameStore((s) => s.activeNationId);
  const selected = useGameStore((s) => s.fleetSelection !== null);
  if (!selected) return null;
  const tiles = new Map(game.map.tiles.flat().map((t) => [t.id, t]));
  return (
    <div className={styles.squadrons} data-testid="harbours">
      {harboursOf(game, activeNationId).map((h) => {
        const { x, y } = tileCentrePx(tiles.get(h.tileId)!);
        return (
          <svg key={h.nationId} viewBox="0 0 28 28" className={styles.harbour} style={{ left: x, top: y }} role="img" data-testid="harbour"
            aria-label={`Port of ${h.province}, capital of ${h.country}${h.war ? ", at war with us" : ""}`} data-war={h.war || undefined} data-tile-id={h.tileId}>
            <circle cx="14" cy="14" r="12.5" fill={nationMark(game, h.nationId).colour} className={styles.harbourDisc} />
            <path d="M14 9.4V21M10.4 12.2H17.6M7.8 16.2C8.4 19.6 11 21.2 14 21.4 17 21.2 19.6 19.6 20.2 16.2" className={styles.harbourAnchor} />
            <circle cx="14" cy="7.4" r="1.9" className={styles.harbourAnchor} />
          </svg>
        );
      })}
    </div>
  );
};

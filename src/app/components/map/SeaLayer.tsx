import React, { useMemo } from "react";
import { useGameStore } from "@/store/rootStore";
import type { GameMap } from "@/types/Map";
import { InkPicture } from "../art/ArtPicture";
import { seaLabels, seaRegionBorderPath, squadronMarks } from "../navy/squadronView";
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

/**
 * FR-697, FR-698: every squadron on the water where it is, its strongest ship's picture, its number of ships and its
 * owner's colour; a blockade or a landing site has its mark. Our own are buttons that open the Capital's Shipyard (its
 * Task Force Report); the others name themselves on hover.
 */
export const SquadronMarks: React.FC = () => {
  const game = useGameStore((s) => s.game);
  const activeNationId = useGameStore((s) => s.activeNationId);
  const openShipyard = useGameStore((s) => s.openShipyard);
  const marks = useMemo(() => squadronMarks(game, activeNationId), [game, activeNationId]);
  if (marks.length === 0) return null;
  return (
    <div className={styles.squadrons} data-testid="squadrons">
      {marks.map((m) => {
        const body = (
          <>
            <InkPicture src={m.art} alt="" className={styles.ship} />
            <span className={styles.count}>{m.ships}</span>
            {m.placeArt && <InkPicture src={m.placeArt} alt="" className={styles.mission} testId="squadron-mission" />}
          </>
        );
        const common = {
          className: styles.squadron,
          style: { left: m.x, top: m.y, borderColor: m.colour },
          title: m.label,
          "data-testid": "squadron",
          "data-fleet-id": m.fleetId,
          "data-tile-id": m.tileId,
          "data-place": m.place,
        };
        return m.own ? (
          <button key={m.fleetId} type="button" aria-label={`${m.label}. Open the Task Force Report`} onClick={openShipyard} {...common}>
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

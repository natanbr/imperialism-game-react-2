import React, { useId, useMemo } from "react";
import type { GameMap } from "@/types/Map";
import { riverDrawing } from "./riverCourse";
import styles from "./RiverLayer.module.css";

/**
 * What the river drawing reads: each river tile, its terrain and its six neighbours' terrain (the water it runs into, the
 * mountain a spring rises at), so a turn that changes none of them reuses the drawing.
 */
export const riverSignature = (map: GameMap): string => {
  const parts: string[] = [];
  const at = (x: number, y: number) => map.tiles[y]?.[x]?.terrain ?? "";
  for (const row of map.tiles) {
    for (const t of row) {
      if (!t.hasRiver) continue;
      const o = t.y % 2;
      const around = [[1, 0], [o, 1], [o - 1, 1], [-1, 0], [o - 1, -1], [o, -1]].map(([dx, dy]) => at(t.x + dx, t.y + dy));
      parts.push(`${t.id}:${t.terrain}:${around.join("/")}`);
    }
  }
  return parts.length === 0 ? "" : `${map.config.cols}x${map.config.rows}|${parts.join(",")}`;
};

export interface RiverLayerProps {
  map: GameMap;
  /** `riverSignature(map)`: the layer is drawn again only when it changes. */
  signature: string;
}

/**
 * FR-871, FR-872: the map's rivers as thin ink lines, a group of the map's overlay SVG over the tile pictures: after the
 * border lines, so a river runs on into the sea across a coastal border, and before the rail, so a bridge lies across
 * it. Each mouth widens into the water and fades out over the shallows. Decorative: Tile Info says River.
 */
const RiverLayerInner: React.FC<RiverLayerProps> = ({ map }) => {
  const prefix = `river-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  // The drawing depends on the river tiles and the terrain around them only (the memo's signature)
  const rivers = useMemo(() => riverDrawing(map), [map]);
  if (rivers.length === 0) return null;
  return (
    <g aria-hidden="true" data-testid="river-layer">
      <defs>
        {rivers.map((r) =>
          r.mouth ? (
            <linearGradient
              key={r.id}
              id={`${prefix}-${r.id}`}
              gradientUnits="userSpaceOnUse"
              x1={r.mouth.from.x}
              y1={r.mouth.from.y}
              x2={r.mouth.to.x}
              y2={r.mouth.to.y}
            >
              <stop offset="0" className={styles.mouthStart} />
              <stop offset="0.35" className={styles.mouthStart} />
              <stop offset="1" className={styles.mouthEnd} />
            </linearGradient>
          ) : null
        )}
      </defs>
      {rivers.map((r) => (
        <g key={r.id} data-testid="river" data-river-id={r.id} data-river-tiles={r.tileIds.join(" ")} data-stopped-at={r.stoppedAt.join(" ") || undefined}>
          {r.mouth && <path d={r.mouth.d} fill={`url(#${prefix}-${r.id})`} className={styles.mouth} data-testid="river-mouth" />}
          <path d={r.body} className={styles.water} data-testid="river-body" />
          <path d={r.banks} className={styles.bank} data-testid="river-banks" />
        </g>
      ))}
    </g>
  );
};

/** Rebuilt only when the river signature changes (MapView passes `riverSignature(map)`; the map object changes every turn). */
export const RiverLayer = React.memo(
  RiverLayerInner,
  (a, b) => a.signature === b.signature
);
RiverLayer.displayName = "RiverLayer";

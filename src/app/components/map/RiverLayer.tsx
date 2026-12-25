import React, { useId } from "react";
import type { GameMap } from "@/types/Map";
import type { RiverDrawing } from "./riverCourse";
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
  /** `riverDrawing(map)`, worked out again only when `riverSignature(map)` changes (the map object changes every turn). */
  rivers: readonly RiverDrawing[];
}

/**
 * The map's rivers (FR-871, FR-1330, FR-1331), in their own SVG on the ground under the tile pictures (FR-1313: the
 * pictures beside a river step aside, `riverSteps`), as the original draws them: the sea's water in a thin, wandering
 * channel between ragged earth banks. Decorative: Tile Info says River.
 */
const RiverLayerInner: React.FC<RiverLayerProps> = ({ rivers }) => {
  if (rivers.length === 0) return null;
  return (
    <g aria-hidden="true" data-testid="river-layer">
      {rivers.map((r) => (
        <g key={r.id} data-testid="river" data-river-id={r.id} data-river-tiles={r.tileIds.join(" ")} data-stopped-at={r.stoppedAt.join(" ") || undefined}>
          <path d={r.earth} className={styles.earth} data-testid="river-earth" />
          <path d={r.body} className={styles.water} data-testid="river-body" />
          <path d={r.shadow} className={styles.shadow} data-testid="river-shadow" />
        </g>
      ))}
    </g>
  );
};

export const RiverLayer = React.memo(RiverLayerInner);
RiverLayer.displayName = "RiverLayer";

/**
 * FR-1332: the rivers' mouths, in the overlay over the coast's border lines, so the river opens into the sea as one water
 * and no border runs across it.
 */
const RiverMouthsInner: React.FC<RiverLayerProps> = ({ rivers }) => {
  const prefix = `mouth-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const mouths = rivers.flatMap((r) => (r.mouth ? [{ id: r.id, ...r.mouth }] : []));
  if (mouths.length === 0) return null;
  return (
    <g aria-hidden="true" data-testid="river-mouths">
      {mouths.map((m) => (
        <React.Fragment key={m.id}>
          <linearGradient id={`${prefix}-${m.id}`} gradientUnits="userSpaceOnUse" x1={m.from.x} y1={m.from.y} x2={m.to.x} y2={m.to.y}>
            <stop offset="0" className={styles.mouthStart} />
            <stop offset="0.45" className={styles.mouthShore} />
            <stop offset="1" className={styles.mouthEnd} />
          </linearGradient>
          <path d={m.d} fill={`url(#${prefix}-${m.id})`} data-testid="river-mouth" />
        </React.Fragment>
      ))}
    </g>
  );
};

export const RiverMouths = React.memo(RiverMouthsInner);
RiverMouths.displayName = "RiverMouths";

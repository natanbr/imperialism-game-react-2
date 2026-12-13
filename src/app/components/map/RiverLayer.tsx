import React, { useId, useMemo } from "react";
import type { GameMap } from "@/types/Map";
import { RIVER_SPRING_ART, sheetFrameOf } from "../art/inkArt";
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

/** FR-874: the spring picture's box in px. */
const SPRING_PX = 32;
/**
 * The spring is a 48 px frame of the map-marks sheet (FR-339: no pack file of its own on the first paint), the 256 px
 * picture scaled to the frame. The top band is shown: rows 0 to 176 of 256 (the grass, the pond at rows 78 to 150 and the
 * top of its stem), with the pond's centre at the picture's (128, 128).
 */
const SPRING = (() => {
  const at = sheetFrameOf(RIVER_SPRING_ART)!;
  const frame = 48;
  const s = frame / 256;
  return { sheet: at.sheet, x: at.index * frame, sheetWidth: at.count * frame, frame, crop: 176 * s, pond: { x: 128 * s, y: 128 * s } };
})();

/**
 * FR-874 (owner 2026-12-05: "I would prefer to use artwork for rivers"): drawn in the pack's river style, an ink edge and
 * sand banks round slate-blue water with white current strokes, rising at the pack's spring picture.
 * FR-871, FR-872, FR-1313: the map's rivers, in their own SVG on the ground under the tile pictures (owner 2026-12-13: a
 * river must not run "on top of trees and cows"; the pictures beside it step aside, `riverSteps`). Each mouth widens into
 * the water and fades out over the shallows. Decorative: Tile Info says River.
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
          <path d={r.banks} className={styles.edge} />
          <path d={r.banks} className={styles.sand} />
          <path d={r.body} className={styles.water} data-testid="river-body" />
          <path d={r.currents} className={styles.shine} />
          <path d={r.banks} className={styles.bank} data-testid="river-banks" />
          <path d={r.currents} className={styles.current} data-testid="river-currents" />
          {r.springs.map((s) => {
            const k = SPRING_PX / SPRING.frame;
            return (
              <g key={`${s.x},${s.y}`} transform={`rotate(${s.angle} ${s.x} ${s.y})`} data-testid="river-spring" data-art={RIVER_SPRING_ART}>
                <svg x={s.x - SPRING.pond.x * k} y={s.y - SPRING.pond.y * k} width={SPRING_PX} height={SPRING.crop * k} viewBox={`${SPRING.x} 0 ${SPRING.frame} ${SPRING.crop}`}>
                  <image href={SPRING.sheet} width={SPRING.sheetWidth} height={SPRING.frame} />
                </svg>
              </g>
            );
          })}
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

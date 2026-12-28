import React from "react";
import type { LandDrawing } from "./landDrawing";
import { MAP_LAND_ATLAS, spriteBox } from "./landSprites";
import styles from "./LandLayer.module.css";

/** FR-1652: the earth and grass of the farms and orchards, in the ground's SVG under the rivers. */
const LandParcelsInner: React.FC<{ parcels: LandDrawing["parcels"] }> = ({ parcels }) => (
  <g aria-hidden="true" data-testid="land-parcels">
    {parcels.map((p) => (
      <g key={p.tileId} data-parcel={p.kind} data-parcel-tile={p.tileId}>
        <path d={p.outline} className={p.kind === "farm" ? styles.farm : styles.orchard} />
        <path d={p.rows} className={p.kind === "farm" ? styles.farmRows : styles.orchardRows} />
        {p.plough && (
          <>
            <path d={p.plough.outline} className={styles.plough} />
            <path d={p.plough.furrows} className={styles.furrows} />
          </>
        )}
      </g>
    ))}
  </g>
);
export const LandParcels = React.memo(LandParcelsInner);
LandParcels.displayName = "LandParcels";

/** The sheet's URL comes from the table, never from the CSS (FR-319). */
const SHEET: React.CSSProperties = { backgroundImage: `url(${MAP_LAND_ATLAS})` };

/**
 * FR-1650, FR-1651, FR-1653: everything that stands on the land by nature, back to front, over the whole map: ranges and
 * woods run on across the tiles. Under every tile's own marks; decorative (each tile's name says what it holds, FR-095).
 */
const LandLayerInner: React.FC<{ pieces: LandDrawing["pieces"] }> = ({ pieces }) => (
  <div className={styles.land} aria-hidden="true" data-testid="land-layer">
    {pieces.map((p, i) => (
      <i
        key={i}
        className={p.flip ? `${styles.piece} ${styles.flip}` : styles.piece}
        style={{ ...SHEET, left: p.left, top: p.top, ...spriteBox(p.sprite, p.width) }}
        data-land={p.sprite}
        data-land-tile={p.tileId}
      />
    ))}
  </div>
);
export const LandLayer = React.memo(LandLayerInner);
LandLayer.displayName = "LandLayer";

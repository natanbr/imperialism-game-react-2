import React from "react";
import { useGameStore } from "@/store/rootStore";
import { selectCapitalSites, selectSuggestedSite } from "@/store/capitalSiteView";
import { TILE_PX } from "@/styles/theme";
import type { Tile } from "@/types/Tile";
import { starPoints } from "../HUD/miniMapView";
import styles from "./CapitalSiteLayer.module.css";

const INSET = 4;
const at = (tile: Tile) => ({ x: tile.x * TILE_PX + (tile.y % 2 === 1 ? TILE_PX / 2 : 0), y: tile.y * TILE_PX });

/** FR-1575: while the capital's site is open, a light frame on each tile it may stand on and a star on the suggested one. */
export const CapitalSiteLayer: React.FC<{ width: number; height: number }> = ({ width, height }) => {
  const sites = useGameStore(selectCapitalSites);
  const suggested = useGameStore(selectSuggestedSite);
  if (sites.length === 0) return null;
  const star = suggested && at(suggested);
  return (
    <svg width={width} height={height} className={styles.layer} aria-hidden="true" data-testid="capital-sites">
      {sites.map((tile) => {
        const { x, y } = at(tile);
        return <rect key={tile.id} x={x + INSET} y={y + INSET} width={TILE_PX - 2 * INSET} height={TILE_PX - 2 * INSET} rx={5} className={styles.site} data-testid="capital-site" data-site={tile.id} />;
      })}
      {star && <polygon points={starPoints(star.x + TILE_PX / 2, star.y + TILE_PX / 2, 12)} className={styles.suggested} data-testid="suggested-site" />}
    </svg>
  );
};

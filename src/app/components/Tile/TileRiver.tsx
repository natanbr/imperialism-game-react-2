import React, { useMemo } from 'react';
import type { GameMap } from '@/types/Map';
import type { Tile } from '@/types/Tile';
import { InkPicture } from '../art/ArtPicture';
import { MAP_TILES_ATLAS, RIVER_ART, mapTileFrame } from '../art/inkArt';
import { riverPieces, riverTransform } from '../map/riverCourse';
import { TILE_PX } from '@/styles/theme';
import styles from './Tile.module.css';

/** The tile's content box, which the pieces fill (the tile picture's, TileIcon). */
const BOX_PX = 40;

export interface TileRiverProps {
  map: GameMap;
  tile: Tile;
}

/**
 * FR-732: the river's course on a river tile, the pack's river pictures laid on its links to its river neighbours and
 * the water (`riverPieces`), so the pieces of two neighbours meet on their shared edge. Decorative: the tile's name and
 * Tile Info say "River". The pieces are frames of the map-tiles sheet (FR-739).
 */
const TileRiverInner: React.FC<TileRiverProps> = ({ map, tile }) => {
  const pieces = useMemo(() => riverPieces(map, tile), [map, tile]);
  if (pieces.length === 0) return null;
  return (
    <span className={styles.riverCourse} data-testid="river-course" aria-hidden="true">
      {pieces.map((p, i) => (
        <span key={i} className={styles.riverPiece} data-river-piece={p.piece} style={{ transform: riverTransform(p, BOX_PX, TILE_PX) }}>
          <InkPicture src={RIVER_ART[p.piece]} sheet={MAP_TILES_ATLAS} frame={mapTileFrame(RIVER_ART[p.piece])} alt="" size={BOX_PX} className={styles.riverPicture} />
        </span>
      ))}
    </span>
  );
};

export const TileRiver = React.memo(TileRiverInner);
TileRiver.displayName = 'TileRiver';

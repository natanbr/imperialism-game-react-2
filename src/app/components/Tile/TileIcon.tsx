import React from 'react';
import { InkPicture } from '../art/ArtPicture';
import { MAP_TILES_ATLAS, mapTileFrame } from '../art/inkArt';
import styles from './Tile.module.css';

/** The tile's 40 x 40 content box: the picture fills it, as the art pack's demo draws its map objects. */
const PICTURE_PX = 40;
/** A crowded capital's or town's picture: larger and lifted, so the civilians' button and the army chip leave it readable (FR-346, FR-1336). */
const CROWDED_PX = 56;

export interface TileIconProps {
  /** `townTileArt`: a capital's or town's picture; none on any other tile, whose land is LandLayer's (FR-1650). */
  src: string | undefined;
  /**
   * A capital or town on which civilians or a minor's name tag stand: their 24 px button and the army chip would cover
   * the middle of the whole-box picture, so it is drawn larger, lifted into the gap between the row above's pictures
   * (FR-346).
   */
  crowded?: boolean;
}

/**
 * The pack's picture of a capital or town, decorative: the tile's name says it (FR-095). It fills the tile below the
 * border and rail overlay, larger on a crowded one, the tiles a player looks for (FR-346).
 */
const TileIconInner: React.FC<TileIconProps> = ({ src, crowded = false }) => {
  if (!src) return null;
  return (
    <InkPicture
      src={src}
      sheet={MAP_TILES_ATLAS}
      frame={mapTileFrame(src)}
      alt=""
      size={crowded ? CROWDED_PX : PICTURE_PX}
      className={crowded ? `${styles.icon} ${styles.iconCrowded}` : styles.icon}
      testId="tile-icon"
    />
  );
};

export const TileIcon = React.memo(TileIconInner);
TileIcon.displayName = 'TileIcon';

import React from 'react';
import { InkPicture } from '../art/ArtPicture';
import { MAP_TILES_ATLAS, mapTileFrame } from '../art/inkArt';
import styles from './Tile.module.css';
import type { RiverStep } from '../map/riverCourse';

/** The tile's 40 x 40 content box: the picture fills it, as the art pack's demo draws its map objects. */
const PICTURE_PX = 40;
/** A crowded capital's or town's picture: larger and lifted, so the civilians' button and the army chip leave it readable (FR-346). */
const CROWDED_PX = 48;
/** FR-692: a mine standing at the foot of its hills or mountains (`ground`). */
const MINE_PX = 26;

export interface TileIconProps {
  /** `tileArt(tile)`; none on water, river and coast (the ground draws them). */
  src: string | undefined;
  /**
   * A capital or town on which civilians or a minor's name tag stand: their 24 px button and the army chip would cover
   * the middle of the whole-box picture, so it is drawn at 48 px, lifted into the gap between the row above's pictures
   * (FR-346).
   */
  crowded?: boolean;
  /**
   * FR-692: the land under a mine (`tileGroundArt`), hills or mountains. With it the land fills the box and the mine
   * stands smaller at its foot, so a mine in the hills and one in the mountains differ.
   */
  ground?: string;
  /** FR-1313: beside a river the picture (and its land) shrinks and steps off the water. */
  riverStep?: RiverStep;
}

/**
 * The pack's picture of what the tile holds (`tileArt`, FR-322), decorative: the tile's name says it (FR-095). It fills
 * the tile below the border and rail overlay and never shrinks or moves for the marks on it, except on a crowded capital
 * or town, the tiles a player looks for (FR-346).
 */
const TileIconInner: React.FC<TileIconProps> = ({ src, crowded = false, ground, riverStep }) => {
  if (!src) return null;
  const step = riverStep && !crowded ? (
    { transform: `translate(${riverStep.dx}px, ${riverStep.dy}px) scale(${riverStep.scale})` } as React.CSSProperties
  ) : undefined;
  // FR-739: one frame of the map-tiles sheet; a picture the sheet lacks falls back to its own file
  const frame = mapTileFrame(src);
  const picture = (
    <InkPicture
      src={src}
      sheet={frame && MAP_TILES_ATLAS}
      frame={frame}
      alt=""
      size={crowded ? CROWDED_PX : ground ? MINE_PX : PICTURE_PX}
      className={crowded ? `${styles.icon} ${styles.iconCrowded}` : ground ? `${styles.icon} ${styles.iconOnGround}` : styles.icon}
      testId="tile-icon"
    />
  );
  if (!ground || crowded) return step ? <span className={styles.riverStep} style={step} data-river-step="">{picture}</span> : picture;
  const groundFrame = mapTileFrame(ground);
  const pair = (
    <>
      <InkPicture src={ground} sheet={groundFrame && MAP_TILES_ATLAS} frame={groundFrame} alt="" size={PICTURE_PX}
        className={styles.icon} testId="tile-ground" />
      {picture}
    </>
  );
  return step ? <span className={styles.riverStep} style={step} data-river-step="">{pair}</span> : pair;
};

export const TileIcon = React.memo(TileIconInner);
TileIcon.displayName = 'TileIcon';

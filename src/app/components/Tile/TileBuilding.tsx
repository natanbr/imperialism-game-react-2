import React from 'react';
import { TILE_PX } from '@/styles/theme';
import { artFileOf } from '../art/inkArt';
import { LAND_UNIT, MAP_LAND_ATLAS, buildingSprite, landSprite, spriteBox } from '../map/landSprites';
import styles from './Tile.module.css';

/** The middle of the tile's 40 px content box, where `buildingFoot` measures from. */
const MIDDLE_PX = 20;

export interface TileBuildingProps {
  /** `improvementArt` of the tile's resource and level; none below level 1. */
  src: string | undefined;
  /** The middle of the buildings' foot from the tile's centre, in px (`buildingFoot`, or `buildingSteps` beside a river). */
  footX: number;
  footY: number;
}

/**
 * FR-1654: what was built on the tile, alone: the barns of a farm, the mouth of a mine, at the improvement's own level. It
 * lies over the land (LandLayer), which it neither changes nor hides more of than itself. Decorative: the tile's name says
 * the resource and its level (FR-095).
 */
const TileBuildingInner: React.FC<TileBuildingProps> = ({ src, footX, footY }) => {
  const file = src && artFileOf(src);
  const sprite = buildingSprite(file);
  if (!sprite) return null;
  const box = spriteBox(sprite, (landSprite(sprite).width * TILE_PX) / LAND_UNIT);
  return (
    <span
      className={styles.building}
      style={{ ...box, backgroundImage: `url(${MAP_LAND_ATLAS})`, left: MIDDLE_PX + footX - box.width / 2, top: MIDDLE_PX + footY - box.height }}
      aria-hidden="true"
      data-testid="tile-building"
      data-art={file}
    />
  );
};

export const TileBuilding = React.memo(TileBuildingInner);
TileBuilding.displayName = 'TileBuilding';

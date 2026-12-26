import React from 'react';
import { ResourceType } from '@/types/Resource';
import { Resource } from '@/types/Tile';
import { InkPicture } from '../art/ArtPicture';
import { COAL_FISH_ATLAS, resourceMarkArt } from '../art/inkArt';
import styles from './Tile.module.css';

export interface TileResourceProps {
  resource: Resource;
}

/**
 * The resource's level in words for assistive technology, nothing at level 0 (FR-085). FR-1412: no "L1" badge is drawn: the
 * farm, mine or well in the tile's picture grows with the level, as in the original, and Tile Info names it. And a known mineral's or oil's
 * goods picture as a 16 px mark at the bottom-left, since a mine or an oil well does not say which one it is (FR-323).
 */
const TileResourceInner: React.FC<TileResourceProps> = ({ resource }) => {
  const mark = resourceMarkArt({ resource });
  const coal = resource.type === ResourceType.Coal;
  return (
    <>
      {mark && (
        <InkPicture src={mark} sheet={coal ? COAL_FISH_ATLAS : undefined} alt="" size={16}
          className={coal ? `${styles.resourceMark} ${styles.leftFrame}` : styles.resourceMark} testId="resource-mark" />
      )}
      {resource.level > 0 && (
        <span className={styles.levelText} data-testid="level-badge" aria-label={`Development level ${resource.level}`}>
          L{resource.level}
        </span>
      )}
    </>
  );
};

export const TileResource = React.memo(TileResourceInner);
TileResource.displayName = 'TileResource';

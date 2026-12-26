import React from 'react';
import type { MarkerView } from '../army/armyView';
import { campArt, MARK_ART } from '../art/inkArt';
import { UiIcon } from '../art/ArtPicture';
import { selectIsChoosingCapital } from '@/store/capitalSiteView';
import { useGameStore } from '@/store/rootStore';
import styles from './Tile.module.css';

export interface TileArmyProps {
  /** The markers of this seat tile, the province's owner first. */
  markers: readonly MarkerView[];
  /** Opens the Army screen of the province (FR-211). */
  onOpen: (provinceId: string) => void;
  /** The seat carries a minor's name tag at its bottom (FR-153 d): the markers sit higher, clear of it. */
  high?: boolean;
  /** A crowded capital or town without a name tag (FR-346): the markers sit low, clear of its large picture. */
  low?: boolean;
}

/** The force size on the owner's colour (with the pack's camp, FR-677), then the militia (with its mark). */
const MarkerBody: React.FC<{ marker: MarkerView }> = ({ marker }) => (
  <>
    {marker.regiments > 0 && (
      <span className={styles.armyForce} data-testid="army-force" style={{ backgroundColor: marker.color }}>
        <UiIcon src={campArt(marker.regiments)} className={styles.armyArt} testId="army-camp" />
        {marker.forceSize}
      </span>
    )}
    {marker.militia > 0 && (
      <span className={styles.armyMilitia} data-testid="army-militia">
        <UiIcon src={MARK_ART.militia} className={styles.armyArt} testId="army-militia-art" />
        {marker.militia}
      </span>
    )}
  </>
);

/** FR-263: "−1" on the corner of our marker while regiments there have a disband order; the marker's name says it. */
const DisbandMark: React.FC<{ count: number }> = ({ count }) =>
  count > 0 ? (
    <span className={styles.armyDisband} data-testid="army-disband" aria-hidden="true">
      −{count}
    </span>
  ) : null;

/**
 * The army markers on a province's seat tile (FR-210; Imp1 encampment tents): one chip per country with regiments
 * there, in its colour, with its force size and its militia count. The player's own is a button that opens the Army
 * screen, marked "−1" while regiments there are to be disbanded (FR-263) and ringed while regiments there are selected
 * (FR-230); another country's is an image, and a click on it is a click on the tile.
 */
const TileArmyInner: React.FC<TileArmyProps> = ({ markers, onOpen, high = false, low = false }) => (
  <div className={`${styles.armies} ${high ? styles.armiesHigh : low ? styles.armiesLow : ''}`}>
    {markers.map((marker) => {
      const className = `${styles.armyMarker} ${marker.regiments > 0 && marker.militia > 0 ? '' : styles.armyMarkerSingle} ${marker.selected > 0 ? styles.armyMarkerSelected : ''}`;
      return marker.own ? (
        <span key={marker.ownerId} className={styles.armySlot}>
          <button
            type="button"
            data-testid="army-marker"
            data-owner-id={marker.ownerId}
            data-selected={marker.selected > 0 ? 'true' : undefined}
            className={className}
            style={{ borderColor: marker.color }}
            aria-label={marker.label}
            title={marker.label}
            onClick={(e) => {
              // FR-891: with a squadron selected, a click on our chip is a click on its tile (the coast it sails to)
              // FR-1576: nor does it hide a town we may build the capital on
              const state = useGameStore.getState();
              if (state.fleetSelection || selectIsChoosingCapital(state)) return;
              e.stopPropagation();
              onOpen(marker.provinceId);
            }}
          >
            <MarkerBody marker={marker} />
          </button>
          <DisbandMark count={marker.disbanding} />
        </span>
      ) : (
        <span
          key={marker.ownerId}
          role="img"
          data-testid="army-marker"
          data-owner-id={marker.ownerId}
          className={className}
          style={{ borderColor: marker.color }}
          aria-label={marker.label}
          title={marker.label}
        >
          <MarkerBody marker={marker} />
        </span>
      );
    })}
  </div>
);

export const TileArmy = React.memo(TileArmyInner);
TileArmy.displayName = 'TileArmy';

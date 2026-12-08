import React from 'react';
import { UiIcon } from '../art/ArtPicture';
import { PORT_LIGHT_ART } from '../art/inkArt';
import styles from './Tile.module.css';

export type LighthouseState = 'open' | 'blockaded';

/** FR-936: the lighthouse's box in px on a port (a coastal capital's is smaller, Tile.module.css). */
const LIGHTHOUSE_PX = 14;

/**
 * FR-821, FR-936: a port's lighthouse, the pack's picture from the map-marks sheet (no request of its own, FR-339): a lit
 * lamp over a green band while open, a dark lamp, a red band and a chain while blockaded, so the state shows by the lamp
 * as well as the colour (FR-093); the label says it in words ("Sea route blockaded by Valdoria").
 */
const TileLighthouseInner: React.FC<{ state: LighthouseState; label: string }> = ({ state, label }) => (
  <span className={styles.lighthouse} role="img" aria-label={label} title={label} data-port-state={state} data-testid="port-lighthouse">
    <UiIcon src={PORT_LIGHT_ART[state]} size={LIGHTHOUSE_PX} />
  </span>
);

export const TileLighthouse = React.memo(TileLighthouseInner);
TileLighthouse.displayName = 'TileLighthouse';

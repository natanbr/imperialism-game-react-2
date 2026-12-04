import React from 'react';
import styles from './Tile.module.css';

export type LighthouseState = 'open' | 'blockaded';

/**
 * FR-821: a port's lighthouse, drawn inline (the art pack has none: `docs/art/missing-art.md` section 7). Green with a lit
 * lamp while open, red with a dark lamp while blockaded, so the state shows by the lamp as well as the colour (FR-093);
 * the label says it in words ("Sea route blockaded by Valdoria").
 */
const TileLighthouseInner: React.FC<{ state: LighthouseState; label: string }> = ({ state, label }) => (
  <span className={styles.lighthouse} role="img" aria-label={label} title={label} data-port-state={state} data-testid="port-lighthouse">
    <svg viewBox="0 0 8 12" width="8" height="12" aria-hidden="true" focusable="false">
      <path d="M2 1.9 4 0.4 6 1.9Z" fill="var(--color-rail)" />
      <rect x="2.4" y="1.9" width="3.2" height="2.1" fill={state === 'open' ? 'var(--color-highlight)' : 'var(--color-rail)'}
        stroke="var(--color-rail)" strokeWidth="0.5" />
      <path d="M2.4 4 5.6 4 6.7 11.6 1.3 11.6Z" fill={state === 'open' ? 'var(--color-good)' : 'var(--color-bad)'}
        stroke="var(--color-rail)" strokeWidth="0.6" strokeLinejoin="round" />
      <path d="M2 7.6 6 7.6" stroke="var(--color-land)" strokeWidth="0.8" />
    </svg>
  </span>
);

export const TileLighthouse = React.memo(TileLighthouseInner);
TileLighthouse.displayName = 'TileLighthouse';

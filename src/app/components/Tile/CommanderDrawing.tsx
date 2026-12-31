import React from 'react';
import type { NationMark } from '../nationMark';
import { FlagDrawing } from '../NationFlag';
import { COMMANDER_SHEET } from '../art/inkArt';
import styles from './CommanderDrawing.module.css';
import shape from './commanderCloth.module.css';

/** The most size bars; `campFor` gives an army 1 (1 to 4 units) to 4 (more than 12). */
const MOST_BARS = 4;

/**
 * FR-1658 (owner 2026-12-29: "I like option C commander with banner"): an army on the map is one mounted commander under
 * his country's banner, his uniform in its colour, over one to four gold bars for the army's size. The figure never
 * changes with the size, so an army is found at a glance and the bars tell a small one from a large one; the numbers are
 * in the marker's name. The uniform is the cloth's shape filled with the colour, under the man with his cloth left
 * out (scripts/build-commander-sheet.mjs). FR-1660: defenders that only hold their province (`led` false) have no
 * commander: the banner over the bars.
 */
export const CommanderDrawing: React.FC<{ led: boolean; size: number; flag: NationMark; colour: string }> = ({ led, size, flag, colour }) => {
  const bars = Math.min(MOST_BARS, Math.max(1, size));
  return (
    <span className={led ? styles.army : `${styles.army} ${styles.defenders}`} data-testid="army-figure" data-size={bars} aria-hidden="true">
      <FlagDrawing mark={flag} className={styles.banner} style={{ color: colour }} data-testid="army-flag" />
      {led && (
        <>
          <span className={`${styles.cloth} ${shape.cloth}`} data-testid="army-uniform" style={{ backgroundColor: colour }} />
          <span className={styles.man} style={{ backgroundImage: `url("${COMMANDER_SHEET}")` }} />
        </>
      )}
      <span className={styles.bars}>
        {Array.from({ length: bars }, (_, i) => (
          <span key={i} className={styles.bar} data-testid="army-size-bar" />
        ))}
      </span>
    </span>
  );
};

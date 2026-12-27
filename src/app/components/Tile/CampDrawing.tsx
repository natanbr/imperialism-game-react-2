import React from 'react';
import type { NationMark } from '../nationMark';
import { FlagDrawing } from '../NationFlag';
import styles from './CampDrawing.module.css';

/** FR-1625: the camps by the army's size, 1 the smallest: the box in px each is drawn at, one unit of its drawing a px. */
export const CAMP_BOXES = [
  { width: 13, height: 16 },
  { width: 17, height: 16 },
  { width: 21, height: 17 },
  { width: 23, height: 18 },
] as const;

/** Where the camp's one flag stands: the foot of its pole is hidden behind the tent. */
const FLAG_AT = [
  { x: 4.6, y: 0 },
  { x: 5, y: 0 },
  { x: 9.4, y: 0 },
  { x: 10.4, y: 0 },
] as const;

/** A lone bell tent. */
const Outpost = (
  <>
    <path className={styles.canvas} d="M1 13.8L2.2 11.6 5.7 7.2 9.2 11.6 10.4 13.8Q5.7 15.6 1 13.8Z" />
    <path className={styles.shade} d="M5.7 7.2L9.2 11.6 10.4 13.8Q8.8 14.5 7.3 14.6Z" />
    <path className={styles.door} d="M5.7 9.6L7 14.6H4.4Z" />
  </>
);

/** A long ridge tent and a small one before it. */
const Bivouac = (
  <>
    <path className={styles.canvas} d="M4.6 7.4H11.4L14.4 13H7.8Z" />
    <path className={styles.shade} d="M1.2 13L4.6 7.4 7.8 13Z" />
    <path className={styles.door} d="M4.6 9.4L5.8 13H3.4Z" />
    <path className={styles.canvas} d="M9.4 15.2L12.6 10.2 15.9 15.2Z" />
    <path className={styles.door} d="M12.6 12.2L13.7 15.2H11.5Z" />
  </>
);

/** A round pavilion with a ridge tent on each side. */
const Encampment = (
  <>
    <path className={styles.canvas} d="M6 13.4V10.6L10.5 6.6 15 10.6V13.4Z" />
    <path className={styles.trim} d="M5.4 10.9Q10.5 12.7 15.6 10.9" />
    <path className={styles.door} d="M10.5 11.6L11.7 13.4H9.3Z" />
    <path className={styles.canvas} d="M1 16.2L4.2 11.2 7.6 16.2Z" />
    <path className={styles.door} d="M4.2 13.2L5.3 16.2H3.1Z" />
    <path className={styles.canvas} d="M13.4 16.2L16.8 11.2 20 16.2Z" />
    <path className={styles.door} d="M16.8 13.2L17.9 16.2H15.7Z" />
  </>
);

/** The army's great camp: a two-peaked marquee between tents, behind a palisade. */
const FortifiedCamp = (
  <>
    <path className={styles.canvas} d="M1 13.6L4 8.8 7 13.6Z" />
    <path className={styles.canvas} d="M16 13.6L19 8.8 22 13.6Z" />
    <path className={styles.canvas} d="M5.4 14V10.2L8.4 6.8 11.5 8.8 14.6 6.8 17.6 10.2V14Z" />
    <path className={styles.trim} d="M5 10.4Q8.2 11.8 11.5 10.4 14.8 11.8 18 10.4" />
    <path className={styles.stakes} d="M1.2 17.2V13.8L2.5 12.4 3.8 13.8V17.2ZM3.8 17.2V13.8L5.1 12.4 6.4 13.8V17.2ZM6.4 17.2V13.8L7.7 12.4 9 13.8V17.2ZM14 17.2V13.8L15.3 12.4 16.6 13.8V17.2ZM16.6 17.2V13.8L17.9 12.4 19.2 13.8V17.2ZM19.2 17.2V13.8L20.5 12.4 21.8 13.8V17.2Z" />
  </>
);

const CAMPS = [Outpost, Bivouac, Encampment, FortifiedCamp];

/**
 * FR-1625 (owner 2026-12-27: "generate dedicated artwork for each camp not reuse the same one"): an army's camp on the
 * map, a drawing of its own for each size, under the country's one flag as in the original. Drawn for its few pixels:
 * the pack's camps are 256 px paintings whose tents run together there.
 */
export const CampDrawing: React.FC<{ size: number; flag: NationMark; colour: string }> = ({ size, flag, colour }) => {
  const i = Math.min(CAMPS.length, Math.max(1, size)) - 1;
  const { width, height } = CAMP_BOXES[i];
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} className={styles.camp} data-testid="army-camp" data-camp={i + 1} aria-hidden="true" focusable="false">
      <FlagDrawing mark={flag} x={FLAG_AT[i].x} y={FLAG_AT[i].y} width={8.4} height={11} style={{ color: colour }} data-testid="army-flag" />
      {CAMPS[i]}
    </svg>
  );
};

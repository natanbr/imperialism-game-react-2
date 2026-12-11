"use client";
import React from "react";
import type { BallotMapView } from "./ballotMapView";
import styles from "./Council.module.css";

/**
 * FR-1161 (rules 11 §8.1): the vote screen's map: each province in its owner's colour, and on every province whose
 * governor voted a small flag in the nominee's colour at its city. Each province names its vote for a screen reader.
 */
export function BallotMap({ view }: { view: BallotMapView }) {
  const size = Math.max(10, view.tile * 0.9);
  return (
    <svg className={styles.ballotMap} viewBox={view.viewBox} role="group" aria-label="Ballot map" preserveAspectRatio="xMidYMid meet">
      {view.provinces.map((p) => (
        <path key={p.id} d={p.d} fill={p.fill} fillRule="evenodd" className={styles.ballotProvince} data-province={p.id} role="img" aria-label={p.label}>
          <title>{p.label}</title>
        </path>
      ))}
      <g aria-hidden="true">
        {view.provinces.filter((p) => p.forId).map((p) => (
          <g key={p.id} data-ballot-province={p.id} data-ballot-for={p.forId}>
            <line className={styles.ballotPole} x1={p.seat.x} x2={p.seat.x} y1={p.seat.y + size * 0.6} y2={p.seat.y - size} />
            <rect className={styles.ballotFlag} x={p.seat.x} y={p.seat.y - size} width={size} height={size * 0.65} fill={p.flag} />
          </g>
        ))}
      </g>
    </svg>
  );
}

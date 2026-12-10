"use client";
import React from "react";
import type { MilitaryMapView, MilitaryProvinceView } from "./militaryMapView";
import styles from "./DiplomacyScreen.module.css";

interface Props {
  view: MilitaryMapView;
  /** The country whose provinces stand out (FR-1101's subject); the others are dimmed when it is not ours. */
  subject?: string;
  selectedProvince?: string;
  select: (provinceId: string) => void;
}

/** The tallest column, in view units: about 45 px on screen at the map's usual 650 px. */
const COLUMN = 120;
const BAR = 18;

/** FR-1105: one province's two columns at its seat: ours on the left, the others' on the right (a range drawn open). */
function Columns({ p, top }: { p: MilitaryProvinceView; top: number }) {
  const h = (n: number) => (n <= 0 ? 0 : Math.max(6, (n / top) * COLUMN));
  const base = p.seat.y + 14;
  const ours = h(p.ours);
  const o = p.others;
  const solid = o.kind === "exact" ? h(o.count) : o.kind === "estimate" ? h(o.low) : 0;
  const range = o.kind === "estimate" ? h(o.high) : 0;
  return (
    <g data-columns-for={p.id} aria-hidden="true" className={styles.militaryOverlay}>
      {ours > 0 && (
        <g data-column="ours">
          <rect className={styles.columnOurs} x={p.seat.x - BAR - 1} y={base - ours} width={BAR} height={ours} />
          <text className={styles.columnCount} x={p.seat.x - BAR / 2 - 1} y={base - ours - 7} textAnchor="middle">
            {p.ours}
          </text>
        </g>
      )}
      {range > 0 && <rect className={styles.columnRange} data-column="range" x={p.seat.x + 1} y={base - range} width={BAR} height={range} />}
      {solid > 0 && <rect className={styles.columnOthers} data-column="others" x={p.seat.x + 1} y={base - solid} width={BAR} height={solid} />}
      {(solid > 0 || range > 0) && (
        <text className={styles.columnCount} x={p.seat.x + BAR / 2 + 1} y={base - Math.max(solid, range) - 7} textAnchor="middle">
          {o.kind === "exact" ? o.count : o.kind === "estimate" ? (o.low === o.high ? o.low : `${o.low}-${o.high}`) : ""}
        </text>
      )}
      {o.kind === "unknown" && (
        <text className={styles.columnUnknown} data-column="unknown" x={p.seat.x + BAR / 2 + 1} y={base - 4} textAnchor="middle">
          ?
        </text>
      )}
      <line className={styles.columnFoot} x1={p.seat.x - BAR - 4} x2={p.seat.x + BAR + 4} y1={base} y2={base} />
    </g>
  );
}

/**
 * FR-1104 (roadmap I4, owner 2026-12-10, after the original's province map): every province in its owner's colour with its
 * edge drawn and the countries' borders stronger; our regiments and the others' as two columns at each province's city
 * (FR-1105); every squadron on the water with its ship count, ours ringed in gold (FR-1106). A click on a province shows
 * it in the band; the band's list is the keyboard's way in.
 */
export function MilitaryMap({ view, subject, selectedProvince, select }: Props) {
  const selected = view.provinces.find((p) => p.id === selectedProvince);
  return (
    <svg className={`${styles.map} ${styles.militaryMap}`} viewBox={view.viewBox} role="group" aria-label="Military map" preserveAspectRatio="xMidYMid meet">
      <g>
        {view.provinces.map((p) => (
          <path
            key={p.id}
            d={p.d}
            fill={p.fill}
            fillRule="evenodd"
            className={`${styles.province} ${subject && p.ownerId !== subject ? styles.provinceDim : ""}`}
            data-province={p.id}
            role="img"
            aria-label={p.label}
            onClick={() => select(p.id)}
          >
            <title>{p.label}</title>
          </path>
        ))}
      </g>
      <g aria-hidden="true" className={styles.militaryOverlay}>
        {view.borders.map((b) => (
          <path key={b.id} d={b.d} fillRule="evenodd" className={styles.countryBorder} />
        ))}
      </g>
      {selected && <path aria-hidden="true" pointerEvents="none" d={selected.d} fillRule="evenodd" className={styles.provinceSelected} data-testid="province-selected" />}
      <g aria-hidden="true" className={styles.militaryOverlay}>
        {view.countries.map((c) => (
          <text key={c.id} className={styles.militaryName} x={c.centre.x} y={c.centre.y} textAnchor="middle" dy=".35em">
            {c.name}
          </text>
        ))}
      </g>
      <g aria-hidden="true" className={styles.militaryOverlay}>
        {view.provinces.map((p) => (
          <circle key={p.id} className={styles.provinceSeat} cx={p.seat.x} cy={p.seat.y + 14} r={3} />
        ))}
      </g>
      {view.provinces.map((p) => (
        <Columns key={p.id} p={p} top={view.top} />
      ))}
      <g>
        {view.ships.map((s) => (
          <g key={s.fleetId} data-ship={s.fleetId} data-own={s.own} transform={`translate(${s.x} ${s.y})`} role="img" aria-label={s.label}>
            <title>{s.label}</title>
            <circle r={20} className={s.own ? styles.shipOurs : styles.shipOthers} style={{ stroke: s.own ? undefined : s.colour }} />
            <image href={s.art} x={-16} y={-16} width={32} height={32} />
            <text className={styles.columnCount} y={34} textAnchor="middle">
              {s.ships}
            </text>
          </g>
        ))}
      </g>
    </svg>
  );
}

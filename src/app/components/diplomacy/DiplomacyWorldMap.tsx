"use client";
import React from "react";
import { POLICY_MAP_EDGE_CLEARANCE, type TradePolicyMap as MapGeometry } from "../market/tradePolicyMapView";
import type { WorldMapCountry } from "./worldMapView";
import styles from "./DiplomacyScreen.module.css";

interface Props {
  geometry: MapGeometry;
  countries: readonly WorldMapCountry[];
  /** "Information": the map is named "Information map". */
  screenName: string;
  selectedId?: string;
  select: (id: string) => void;
}

/**
 * The map's 1000 x 640 view is drawn about 650 px wide, so the lettering is 34 view units (about 22 px on screen, the
 * original's bold names) and a badge 48 apart. A name's width in view units, for keeping it inside the map: bold Georgia is
 * about 0.56 em a letter.
 */
const nameWidth = (name: string) => name.length * 19;
const BADGE = 48;

/**
 * FR-1068, FR-1069 (G12): the Diplomacy screen's world map as the original draws it: every country filled in its clear
 * flag colour (or, on Foreign grants, its relation swatch) with a painted grain, its name in white lettering with a dark
 * halo, the screen's small pictures under the name, and the selected country outlined. A click or Enter on a country (or
 * its name) selects it (FR-752); our own land is Home and selects nothing.
 */
export function DiplomacyWorldMap({ geometry, countries, screenName, selectedId, select }: Props) {
  const rawId = React.useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const grain = `${uid}-grain`;
  const shapes = countries.flatMap((country) => {
    const land = geometry.countries.find((c) => c.id === country.id);
    return land ? [{ ...country, land }] : [];
  });
  const selected = shapes.find((c) => c.id === selectedId);
  const keyDown = (id: string) => (event: React.KeyboardEvent) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    if (event.key === "Enter") select(id);
  };
  const keyUp = (id: string) => (event: React.KeyboardEvent) => {
    if (event.key !== " ") return;
    event.preventDefault();
    select(id);
  };
  return (
    <svg className={styles.map} viewBox={geometry.viewBox} role="group" aria-label={`${screenName} map`} preserveAspectRatio="xMidYMid meet">
      <defs>
        {/* The original's painted land: a faint grain over each flat colour, inside the land only */}
        <filter id={grain} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="7" result="noise" />
          <feColorMatrix in="noise" type="luminanceToAlpha" result="alpha" />
          <feFlood style={{ floodColor: "var(--color-flag-map-grain)" }} floodOpacity="0.2" result="ink" />
          <feComposite in="ink" in2="alpha" operator="in" result="spots" />
          <feComposite in="spots" in2="SourceGraphic" operator="in" result="grain" />
          <feMerge>
            <feMergeNode in="SourceGraphic" />
            <feMergeNode in="grain" />
          </feMerge>
        </filter>
      </defs>
      <g filter={`url(#${grain})`}>
        {shapes.map(({ id, land, fill, label, selectable }) => (
          <g
            key={id}
            id={`${uid}-${id}`}
            className={styles.country}
            data-country={id}
            role={selectable ? "button" : "img"}
            aria-label={label}
            aria-pressed={selectable ? selectedId === id : undefined}
            tabIndex={selectable ? 0 : undefined}
            onClick={selectable ? () => select(id) : undefined}
            onKeyDown={selectable ? keyDown(id) : undefined}
            onKeyUp={selectable ? keyUp(id) : undefined}
          >
            <title>{label}</title>
            <path className={styles.land} d={land.d} fill={fill} fillRule="evenodd" />
          </g>
        ))}
      </g>
      {selected && (
        <g aria-hidden="true" className={styles.selectedOutline}>
          <path d={selected.land.d} fill="none" className={styles.selectedUnder} />
          <path d={selected.land.d} fill="none" className={styles.selectedOver} data-testid="selected-outline" />
        </g>
      )}
      <g aria-hidden="true">
        {shapes.map(({ id, name, land, badges, selectable }) => {
          const half = nameWidth(name) / 2;
          const x = Math.min(Math.max(land.label.x, POLICY_MAP_EDGE_CLEARANCE + half), geometry.width - POLICY_MAP_EDGE_CLEARANCE - half);
          const row = badges.length * BADGE;
          return (
            <g
              key={id}
              data-annotation-for={id}
              className={selectable ? styles.annotationButton : styles.annotation}
              onClick={
                selectable
                  ? () => {
                      document.getElementById(`${uid}-${id}`)?.focus({ preventScroll: true });
                      select(id);
                    }
                  : undefined
              }
            >
              <text className={styles.name} x={x} y={land.label.y} textAnchor="middle" dy=".35em">
                {name}
              </text>
              {badges.map((badge, i) => (
                <g
                  key={badge.kind}
                  data-badge={badge.kind}
                  transform={`translate(${land.marker.x - row / 2 + BADGE / 2 + i * BADGE} ${land.marker.y})`}
                >
                  <title>{badge.title}</title>
                  <circle r="22" className={styles.badgeGround} />
                  <image href={badge.art} x="-18" y="-18" width="36" height="36" />
                  {badge.kind === "colonyBoycott" && <circle r="21" className={styles.badgeRing} />}
                  {badge.text && (
                    <text className={styles.badgeText} y="40" textAnchor="middle">
                      {badge.text}
                    </text>
                  )}
                </g>
              ))}
            </g>
          );
        })}
      </g>
    </svg>
  );
}

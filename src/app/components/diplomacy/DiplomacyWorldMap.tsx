"use client";
import React from "react";
import { POLICY_MAP_EDGE_CLEARANCE, type TradePolicyMap as MapGeometry } from "../market/tradePolicyMapView";
import type { WorldMapCountry } from "./worldMapView";
import styles from "./DiplomacyScreen.module.css";
import { PoliticalLookFilters } from "../map/politicalLook";

interface Props {
  geometry: MapGeometry;
  countries: readonly WorldMapCountry[];
  /** "Information": the map is named "Information map". */
  screenName: string;
  selectedId?: string;
  select: (id: string) => void;
  /** FR-1108: an action picked on our side: each country it cannot go to is dimmed and says why. */
  armed?: { name: string; reach: Readonly<Record<string, { refusal?: string; help?: string }>> };
}

/**
 * The map's 1000 x 640 view is drawn about 650 px wide, so the lettering is 34 view units (about 22 px on screen, the
 * original's bold names) and a badge 48 apart. A name's width in view units, for keeping it inside the map: bold Georgia is
 * about 0.56 em a letter.
 */
const NAME_SIZE = 34;
export const nameWidth = (name: string, size = NAME_SIZE) => (name.length * 19 * size) / NAME_SIZE;
/** FR-1152: the room kept between two names on one line, and the smallest lettering. */
const NAME_GAP = 8;
const MIN_NAME_SIZE = 12;

/**
 * FR-1152 (J3): each name's lettering: 34 units, or smaller where another name on its line (less than a letter's height
 * above or below) stands nearer than the name is wide, so each of the two keeps to its half of the distance. The original's
 * world (23 countries, minors 8 tiles wide on islands one column apart) needs it; on a world whose names do not crowd
 * (the continent's, a Random map's) every name keeps 34.
 */
export function nameSizes(labels: readonly { id: string; name: string; x: number; y: number }[]): Map<string, number> {
  return new Map(labels.map((a) => {
    let room = Infinity;
    for (const b of labels) {
      if (b !== a && Math.abs(b.y - a.y) < NAME_SIZE) room = Math.min(room, Math.abs(b.x - a.x) - NAME_GAP);
    }
    return [a.id, Math.max(MIN_NAME_SIZE, Math.min(NAME_SIZE, (room * NAME_SIZE) / nameWidth(a.name)))];
  }));
}
const BADGE = 48;

/**
 * FR-1099 (owner 2026-12-10, "we should also be using same item in the political map"): drawn in the mini map's look
 * (map/politicalLook.tsx): round coasts with an ink edge, the selection a smoothed band. The fills stay the clear flag and
 * relation colours that the map key and the country list show.
 *
 * FR-1068, FR-1069 (G12): the Diplomacy screen's world map as the original draws it: every country filled in its clear
 * flag colour (or, on Foreign grants, its relation swatch) with a painted grain, its name in white lettering with a dark
 * halo, the screen's small pictures under the name, and the selected country outlined. A click or Enter on a country (or
 * its name) selects it (FR-752); our own land is Home and selects nothing.
 */
export function DiplomacyWorldMap({ geometry, countries, screenName, selectedId, select, armed }: Props) {
  const rawId = React.useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const grain = `${uid}-grain`;
  const look = `${uid}-look`;
  const [, , viewWidth, viewHeight] = geometry.viewBox.split(" ").map(Number);
  const area = { x: -viewWidth / 4, y: -viewHeight / 4, width: viewWidth * 1.5, height: viewHeight * 1.5 };
  const shapes = countries.flatMap((country) => {
    const land = geometry.countries.find((c) => c.id === country.id);
    return land ? [{ ...country, land }] : [];
  });
  const selected = shapes.find((c) => c.id === selectedId);
  const sizes = nameSizes(shapes.map(({ id, name, land }) => ({ id, name, ...land.label })));
  // FR-1108, FR-1143: with an action picked, why it cannot go to a country (undefined where it can); a country with no
  // row to act on refuses too (review), rather than taking a click that does nothing
  const refusedOf = (id: string): string | undefined => (armed ? (armed.reach[id] ? armed.reach[id].refusal : "not possible there") : undefined);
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
        <PoliticalLookFilters id={look} tile={geometry.tile} area={area} />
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
      <g aria-hidden="true" filter={`url(#${look}-coast)`} className={styles.coast}>
        {shapes.map(({ id, land }) => (
          <path key={id} d={land.d} fillRule="evenodd" />
        ))}
      </g>
      <g filter={`url(#${grain})`}>
        {shapes.map(({ id, land, fill, label, selectable }) => {
          const there = armed && selectable ? armed.reach[id] : undefined;
          const refused = selectable ? refusedOf(id) : undefined;
          // FR-1108: why the picked action cannot go there, else what it does there (FR-395, FR-416)
          const says = there ? `${armed!.name}: ${refused ?? there.help ?? "click to apply"}` : undefined;
          const title = says ? `${label}. ${says}` : label;
          return (
          <g
            key={id}
            id={`${uid}-${id}`}
            className={`${styles.country} ${refused !== undefined ? styles.countryRefused : ""}`}
            data-country={id}
            data-armed={armed && selectable ? (refused === undefined ? "ok" : "refused") : undefined}
            role={selectable ? "button" : "img"}
            aria-label={label}
            aria-description={says}
            aria-pressed={selectable ? selectedId === id : undefined}
            aria-disabled={refused !== undefined ? true : undefined}
            tabIndex={selectable ? 0 : undefined}
            onClick={selectable ? () => select(id) : undefined}
            onKeyDown={selectable ? keyDown(id) : undefined}
            onKeyUp={selectable ? keyUp(id) : undefined}
          >
            <title>{title}</title>
            <path className={styles.land} d={land.d} fill={fill} fillRule="evenodd" filter={`url(#${look}-smooth)`} />
          </g>
          );
        })}
      </g>
      {selected && (
        <g aria-hidden="true" className={styles.selectedOutline}>
          <path d={selected.land.d} fillRule="evenodd" className={styles.selectedUnder} filter={`url(#${look}-ring-under)`} />
          <path d={selected.land.d} fillRule="evenodd" className={styles.selectedOver} filter={`url(#${look}-ring-over)`} data-testid="selected-outline" />
        </g>
      )}
      <g aria-hidden="true">
        {shapes.map(({ id, name, land, badges, selectable }) => {
          const size = sizes.get(id) ?? NAME_SIZE;
          const half = nameWidth(name, size) / 2;
          const x = Math.min(Math.max(land.label.x, POLICY_MAP_EDGE_CLEARANCE + half), geometry.width - POLICY_MAP_EDGE_CLEARANCE - half);
          const row = badges.length * BADGE;
          return (
            <g
              key={id}
              data-annotation-for={id}
              className={selectable ? `${styles.annotationButton} ${refusedOf(id) !== undefined ? styles.countryRefused : ""}` : undefined}
              data-armed={armed && selectable ? (refusedOf(id) === undefined ? "ok" : "refused") : undefined}
              onClick={
                selectable
                  ? () => {
                      document.getElementById(`${uid}-${id}`)?.focus({ preventScroll: true });
                      select(id);
                    }
                  : undefined
              }
            >
              <text className={styles.name} x={x} y={land.label.y} textAnchor="middle" dy=".35em"
                style={size < NAME_SIZE ? { fontSize: size, strokeWidth: (6 * size) / NAME_SIZE } : undefined}>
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

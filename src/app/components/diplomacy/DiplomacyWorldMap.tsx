"use client";
import React from "react";
import { POLICY_MAP_EDGE_CLEARANCE, type TradePolicyMap as MapGeometry } from "../market/tradePolicyMapView";
import { DiplomacyIcon } from "./DiplomacyIcons";
import type { MapBadge, WorldMapCountry } from "./worldMapView";
import styles from "./DiplomacyScreen.module.css";
import { placeNames } from "../map/mapNames";
import { PoliticalLookFilters, softFlag } from "../map/politicalLook";

interface Props {
  geometry: MapGeometry;
  countries: readonly WorldMapCountry[];
  /** "Information": the map is named "Information map". */
  screenName: string;
  selectedId?: string;
  select: (id: string) => void;
  /** FR-1760: the flag colours softened toward the parchment; the feelings of the Grants screen stay as their key shows them. */
  soft?: boolean;
  /** FR-1685: a click on an order of this turn takes it back; while an action is picked the badge is part of its country. */
  withdraw?: (order: NonNullable<MapBadge["withdraw"]>) => void;
  /** FR-1108: a grant picked: each country it cannot go to is dimmed and says why. */
  armed?: { name: string; reach: Readonly<Record<string, { refusal?: string; help?: string }>> };
}

/**
 * The map's 1000 x 640 view is drawn about 650 px wide, so the lettering is 31 view units (about 20 px on screen) and a badge 48 apart. FR-1416: crowded names move apart, then shrink (map/mapNames.ts).
 */
const NAME_SIZE = 31;
const BADGE = 48;

/** FR-1108, FR-1764: a land the picked grant cannot go to, or that does not trade the good picked: a breath of its colour on pale paper. */
export const paleLand = (fill: string): string => `color-mix(in srgb, ${fill} 22%, var(--color-map-pale-land))`;
/** A trader's units stand at its mark's corner, clear of the next country's name (FR-1689). */
const trades = (badge: MapBadge) => badge.kind === "sells" || badge.kind === "buys";

/**
 * FR-1099 (owner 2026-12-10, "we should also be using same item in the political map"): drawn in the mini map's look
 * (map/politicalLook.tsx): round coasts with an ink edge, the selection a smoothed band. The fills stay the clear flag and
 * relation colours that the map key and the country list show.
 *
 * FR-1068, FR-1069 (G12): the Diplomacy screen's world map as the original draws it: every country filled in its clear
 * flag colour (or, on Foreign grants, its relation swatch) with a painted grain, its name in white lettering with a dark
 * halo, the screen's small pictures under the name, and the selected country outlined. A click or Enter on a country (or
 * its name) selects it (FR-752), our own land too (FR-1761). FR-1760: the sea is the main map's.
 */
export function DiplomacyWorldMap({ geometry, countries, screenName, selectedId, select, armed, withdraw, soft }: Props) {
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
  const places = placeNames(shapes.map(({ id, name, land }) => ({ id, name, ...land.label })), NAME_SIZE, { width: viewWidth, height: viewHeight }, POLICY_MAP_EDGE_CLEARANCE);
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
        {shapes.map(({ id, land, fill, label, selectable, dim }) => {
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
            <path className={styles.land} d={land.d} fill={refused !== undefined || dim ? paleLand(fill) : soft ? softFlag(fill) : fill} fillRule="evenodd" filter={`url(#${look}-edged)`} />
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
      {/* The names, then every badge over them, so no country's name covers a neighbour's badge */}
      {(["name", "badges"] as const).map((layer) => (
      <g key={layer} aria-hidden={layer === "name" ? true : undefined}>
        {shapes.map(({ id, name, land, badges, selectable, dim }) => {
          if (layer === "badges" && badges.length === 0) return null;
          const { x, y, size } = places.get(id)!;
          const row = badges.length * BADGE;
          return (
            <g
              key={id}
              data-annotation-for={id}
              className={selectable ? `${styles.annotationButton} ${refusedOf(id) !== undefined ? styles.countryRefused : ""} ${dim ? styles.countryDim : ""}` : undefined}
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
              {layer === "name" && <text className={styles.name} x={x} y={y} textAnchor="middle" dy=".35em"
                style={size < NAME_SIZE ? { fontSize: size, strokeWidth: (6 * size) / NAME_SIZE } : undefined}>
                {name}
              </text>}
              {layer === "badges" && badges.map((badge, i) => {
                const back = armed ? undefined : badge.withdraw;
                // The badge leaves with its order, so the focus goes to its country
                const takeBack = back && withdraw
                  ? (event: React.SyntheticEvent) => {
                      event.stopPropagation();
                      event.preventDefault();
                      document.getElementById(`${uid}-${id}`)?.focus({ preventScroll: true });
                      withdraw(back);
                    }
                  : undefined;
                return (
                  <g
                    key={`${badge.kind}-${badge.ordered ? "ordered" : "standing"}-${i}`}
                    data-badge={badge.kind}
                    data-ordered={badge.ordered}
                    data-testid={badge.ordered ? "ordered" : undefined}
                    data-country={badge.ordered ? id : undefined}
                    className={takeBack ? styles.badgeButton : undefined}
                    role={takeBack ? "button" : badge.ordered ? "img" : undefined}
                    aria-label={takeBack ? back!.label : badge.ordered ? badge.title : undefined}
                    aria-hidden={badge.ordered ? undefined : true}
                    tabIndex={takeBack ? 0 : undefined}
                    onClick={takeBack}
                    onKeyDown={takeBack ? (event) => (event.key === "Enter" || event.key === " ") && takeBack(event) : undefined}
                    transform={`translate(${land.marker.x - row / 2 + BADGE / 2 + i * BADGE} ${land.marker.y})`}
                  >
                    <title>{badge.title}</title>
                    <g className={badge.barred ? styles.badgeBarred : undefined}>
                      <circle r="22" className={`${styles.badgeGround} ${badge.ordered ? styles.badgeOrdered : ""}`} />
                      <DiplomacyIcon name={badge.icon} good={badge.good} x={-17} y={-17} size={34} />
                    </g>
                    {badge.barred && (
                      <g transform="translate(17 -17)" data-barred={badge.barred}>
                        <circle r="13" className={styles.badgeGround} />
                        <DiplomacyIcon name={badge.barred} x={-11} y={-11} size={22} />
                      </g>
                    )}
                    {badge.text && (
                      <text className={styles.badgeText} {...(trades(badge) ? { x: 20, y: 24 } : { y: 40 })} textAnchor="middle">
                        {badge.text}
                      </text>
                    )}
                    {takeBack && (
                      <g className={styles.badgeBack} transform="translate(17 -17)">
                        <circle r="10" />
                        <path d="M-4 -4 L4 4 M4 -4 L-4 4" />
                      </g>
                    )}
                  </g>
                );
              })}
            </g>
          );
        })}
      </g>
      ))}
    </svg>
  );
}

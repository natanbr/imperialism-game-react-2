// FR-1098, FR-1099 (owner's pick 2026-12-10 "D. Cartouche", and "we should also be using same item in the political
// map"): the one political-map look shared by the HUD's mini map and the Diplomacy world map. Square tiles become round
// coasts (blur, then cut the alpha sharp again), the land gets an ink edge, and the flag colours are softened toward
// parchment. Every size is a share of one tile, so both maps look alike at their own scales.
import React from "react";

/** A flag colour (or any country fill) softened toward the parchment land. */
export const softFlag = (fill: string): string => `color-mix(in srgb, ${fill} 78%, var(--color-land))`;

/** The blur and the ink edge as shares of a tile (mini map: 9 and 4 map pixels on a 42 px tile). */
export const SMOOTH_PER_TILE = 9 / 42;
export const COAST_PER_TILE = 4 / 42;
const EDGE_PER_TILE = 3 / 42;

interface Props {
  /** Prefix of the filter ids: `${id}-smooth`, `${id}-edged`, `${id}-coast`, `${id}-ring-under`, `${id}-ring-over`. */
  id: string;
  /** One tile's width in the SVG's units. */
  tile: number;
  /** The area to filter in the SVG's units (the map with room for the blur). */
  area: { x: number; y: number; width: number; height: number };
}

const smooth = (tile: number) => (
  <>
    <feGaussianBlur stdDeviation={tile * SMOOTH_PER_TILE} result="blurred" />
    <feComponentTransfer in="blurred" result="smooth">
      <feFuncA type="linear" slope={14} intercept={-6} />
    </feComponentTransfer>
  </>
);

/** A band of the shape's own colour, `width` units wide, just outside its smoothed edge (the selection outline). */
const ring = (id: string, tile: number, width: number, area: Props["area"]) => (
  <filter id={id} filterUnits="userSpaceOnUse" {...area}>
    {smooth(tile)}
    <feMorphology in="smooth" operator="dilate" radius={width} result="grown" />
    <feComposite in="grown" in2="smooth" operator="out" />
  </filter>
);

/** FR-1760: the country smoothed, with a fine ink line just inside its edge, so lands of one colour stay apart. */
const edged = (id: string, tile: number, area: Props["area"]) => (
  <filter id={id} filterUnits="userSpaceOnUse" {...area}>
    {smooth(tile)}
    <feMorphology in="smooth" operator="erode" radius={tile * EDGE_PER_TILE} result="inner" />
    <feFlood style={{ floodColor: "var(--color-map-land-edge)" }} result="ink" />
    <feComposite in="ink" in2="smooth" operator="in" result="land" />
    <feMerge>
      <feMergeNode in="land" />
      <feMergeNode in="inner" />
    </feMerge>
  </filter>
);

/**
 * The look's filters. Draw the land twice: once filled with ink under `${id}-coast` (the edge), then the countries in
 * `softFlag` colours under `${id}-smooth`. A filter changes only the picture: clicks still land on the tiles' own shapes.
 */
export function PoliticalLookFilters({ id, tile, area }: Props) {
  const region = { filterUnits: "userSpaceOnUse" as const, ...area };
  return (
    <>
      <filter id={`${id}-smooth`} {...region}>
        {smooth(tile)}
      </filter>
      <filter id={`${id}-coast`} {...region}>
        {smooth(tile)}
        <feMorphology in="smooth" operator="dilate" radius={tile * COAST_PER_TILE} />
      </filter>
      {edged(`${id}-edged`, tile, area)}
      {ring(`${id}-ring-under`, tile, tile * 0.34, area)}
      {ring(`${id}-ring-over`, tile, tile * 0.2, area)}
    </>
  );
}

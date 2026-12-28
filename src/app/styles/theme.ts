// The palette and the map grid for TypeScript (FR-086, FR-088). The colour values live only in
// styles/tokens.css; this module names the variables, so inline styles and SVG attributes use the
// same colours as the CSS. tests/ui/palette.test.ts checks that every name here is defined there.

/** Tile size in px: equal to --tile-width in tokens.css. Odd rows are shifted half a tile. */
export const TILE_PX = 42;
/**
 * --hud-width in tokens.css: the HUD lies over the map's right edge. FR-1404: the original's side panel takes 19% of its
 * window; ours is 250 px (the 1030 px map of FR-088 needs no less at 1280 px) and 320 px from HUD_WIDE_BREAKPOINT px of
 * window width. Trap: the CSS query is `min-width: 1600px`; it and hudPx must agree (tests/ui/palette.test.ts checks both).
 */
export const HUD_PX = 250;
export const HUD_WIDE_PX = 320;
export const HUD_WIDE_BREAKPOINT = 1600;
export const hudPx = (innerWidth: number): number => (innerWidth >= HUD_WIDE_BREAKPOINT ? HUD_WIDE_PX : HUD_PX);
/**
 * --topbar-height in tokens.css (FR-465, FR-1405): one 40 px row at every width, now that it holds no buttons. At 1280x720
 * the 672 px map needs 40 + 672 <= 720, so it may never exceed 48 px.
 */
export const TOPBAR_PX = 40;

const v = (name: string) => `var(--${name})`;

export const THEME = {
  land: v("color-land"),
  sea: v("color-sea"),
  ink: v("color-ink"),
  inkMuted: v("color-ink-muted"),
  line: v("color-line"),
  surface: v("color-surface"),
  surfaceSunken: v("color-surface-sunken"),
  accent: v("color-accent"),
  accentStrong: v("color-accent-strong"),
  onAccent: v("color-on-accent"),
  good: v("color-good"),
  bad: v("color-bad"),
  warn: v("color-warn"),
  highlight: v("color-highlight"),
  rail: v("color-rail"),
  /** Minor nations' borders and name tags (FR-153, FR-154). */
  minor: v("color-minor"),
  /** The dotted line between two provinces of one owner (FR-153, FR-154). */
  provinceBorder: v("color-province-border"),
  /** Army orders on the map (FR-273): the art pack's red attack and green movement colours, each with its ink outline. */
  armyAttack: v("color-army-attack"),
  armyAttackInk: v("color-army-attack-ink"),
  armyMove: v("color-army-move"),
  armyMoveInk: v("color-army-move-ink"),
  /** The map's ground (FR-321, FR-329): the art pack's deep water, shallows, sand rim and grass, and its desert and tundra patches. */
  groundWater: v("color-ground-water"),
  groundShallows: v("color-ground-shallows"),
  groundSand: v("color-ground-sand"),
  groundGrass: v("color-ground-grass"),
  groundDesert: v("color-ground-desert"),
  groundTundra: v("color-ground-tundra"),
  /** FR-1650: the tint of the ground under mountains, bare hills and woods. */
  groundRock: v("color-ground-rock"),
  groundHills: v("color-ground-hills"),
  groundWood: v("color-ground-wood"),
  /** The pale halo under every border line (FR-327, FR-329): the pack's territory line's halo colour. */
  mapHalo: v("color-map-halo"),
  /** The field behind every goods picture in a list (FR-353). */
  artBacking: v("color-art-backing"),
  /** The light pattern on a nation's flag mark (FR-564). */
  flagPattern: v("color-flag-pattern"),
} as const;

/** One strong colour per palette slot (`Nation.colorSlot`, 1 first): the territory borders (FR-097) and flags (FR-564); slots 3 and 4 are FR-807, 5 to 7 FR-842. */
export const NATION_COLORS: readonly string[] = [1, 2, 3, 4, 5, 6, 7].map((n) => v(`color-nation-${n}`));

/** The colour of a palette slot; a slot past the last colour wraps round, a missing or bad one is slot 1. */
export const nationColor = (slot: number | undefined): string => {
  const index = typeof slot === "number" && Number.isInteger(slot) && slot >= 1 ? slot - 1 : 0;
  return NATION_COLORS[index % NATION_COLORS.length];
};

/** One colour per minor nation, by its place in `state.minorNations` (founding order, FR-564; 5 to 16 are FR-844); past the last it wraps round. */
export const MINOR_COLORS: readonly string[] = Array.from({ length: 16 }, (_, i) => v(`color-minor-${i + 1}`));

/** The nine relation swatches, level 0 (dark brown) to 8 (dark green): --color-relation-<level> (FR-179). */
export const RELATION_COLORS: readonly string[] = Array.from({ length: 9 }, (_, level) => v(`color-relation-${level}`));

/** The swatch of a relation level, clamped to 0..8. */
export const relationColor = (level: number): string => RELATION_COLORS[Math.min(8, Math.max(0, Math.floor(level)))];

/** The Information map's five Military words, Poor (0) to Awesome (4): --color-military-<step> (FR-651). */
export const MILITARY_COLORS: readonly string[] = Array.from({ length: 5 }, (_, step) => v(`color-military-${step}`));

/** FR-1068 (G12): each Great Power's clear flag colour on the Diplomacy world map, by palette slot (1 first). */
export const FLAG_MAP_COLORS: readonly string[] = [1, 2, 3, 4, 5, 6, 7].map((n) => v(`color-flag-map-${n}`));

/** FR-1068: one parchment for every free minor nation on the Diplomacy world map, and the land's edge ink. */
export const MAP_MINOR_LAND = v("color-map-minor-land");
export const MAP_LAND_EDGE = v("color-map-land-edge");

/** Every CSS variable this module names, without `var()`. */
export function themeVariables(): string[] {
  const all = [...Object.values(THEME), ...NATION_COLORS, ...MINOR_COLORS, ...RELATION_COLORS, ...MILITARY_COLORS, ...FLAG_MAP_COLORS, MAP_MINOR_LAND, MAP_LAND_EDGE];
  return all.map((value) => /^var\((--[\w-]+)\)$/.exec(value)![1]);
}

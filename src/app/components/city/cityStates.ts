// FR-1742 to FR-1744 (owner 2026-12-30: "the original artwork included different states for working and non working mills
// and workshops in the city revisit it"): what each industrial site of the City shows while it works and while it stands
// idle. The rule is the animated city's of 2026-12-07 (docs/art/handoff-2026-12-07/city-v3-CLAUDE-HANDOFF.md): working =
// goods in the yard, windows lit, metal glowing, smoke; idle = no goods, dark, no smoke. The pictures are made from the
// development set's patches by scripts/city-states/make.py. No React, no store.
import { BUILDINGS } from "@/definisions/industryBuildings";
import { planProduction, refinesOil } from "@/engine/industry/productionPlan";
import type { GameState } from "@/types/GameState";
import type { BuildingType } from "@/types/Industry";
import type { Nation } from "@/types/Nation";
import { CITY_LAYERS, type CityLayer, type CityLayerId, type CityPatch } from "./cityDevelopment";

/** Where the state pictures are served from. */
export const CITY_STATES_BASE = "/assets/city-states/";

/** One puff of chimney smoke. */
export const CITY_PUFF_ART = `${CITY_STATES_BASE}puff.webp`;

export type SiteState = "working" | "idle";

/**
 * The levels that have an idle picture (what is taken off the patch: finished goods, fire) and a lit one (what is added:
 * windows, lamps). Each covers its patch's whole box. The Power Plant and the farm keep their patch when idle (no goods
 * of theirs stand in the yard); the largest Clothing Factory's goods hang in its shed.
 */
export const STATE_ART: Partial<Record<CityLayerId, { idle: readonly number[]; lit: readonly number[] }>> = {
  "lumber-mill": { idle: [1, 2, 3, 4], lit: [1, 2, 3, 4] },
  "steel-mill": { idle: [1, 2, 3, 4], lit: [1, 2, 3, 4] },
  "textile-mill": { idle: [1, 2, 3, 4], lit: [1, 2, 3, 4] },
  refinery: { idle: [1, 2, 3, 4], lit: [1, 2, 3, 4] },
  "furniture-factory": { idle: [1, 2, 3, 4], lit: [1, 2, 3, 4] },
  "metal-works": { idle: [1, 2, 3, 4], lit: [1, 2, 3, 4] },
  "clothing-factory": { idle: [1, 2, 3], lit: [1, 2, 3, 4] },
  "power-plant": { idle: [], lit: [1, 2, 3, 4] },
  farm: { idle: [], lit: [4] },
};

/** The chimney mouths that smoke at each level, in the patch's own px; a level without a chimney is absent. */
export const CHIMNEYS: Partial<Record<CityLayerId, Readonly<Record<number, readonly (readonly [number, number])[]>>>> = {
  "steel-mill": { 1: [[175, 36]], 2: [[193, 14]], 3: [[212, 15]], 4: [[203, 15]] },
  "textile-mill": { 3: [[219, 47]], 4: [[193, 47]] },
  refinery: { 1: [[128, 52]], 2: [[105, 59]], 3: [[148, 13]], 4: [[132, 13]] },
  "metal-works": { 2: [[149, 13], [184, 25]], 3: [[158, 9], [235, 35]], 4: [[143, 8], [218, 35]] },
  "clothing-factory": { 2: [[129, 16]], 3: [[81, 17], [158, 11]], 4: [[60, 15], [138, 9]] },
  "power-plant": { 1: [[134, 48]], 2: [[157, 17]], 3: [[181, 11]], 4: [[166, 11]] },
};

/** Whether an industrial site makes anything this turn as things stand (its orders, stock and labour), or null for a site that never stops. */
export function siteStates(state: GameState, nation: Nation): (layer: CityLayer) => SiteState | null {
  const plan = planProduction(nation, { refinesOil: refinesOil(state) });
  return ({ id, plots: [plot] }) => {
    if (!STATE_ART[id] || plot === undefined) return null;
    const works = plot === "powerPlant" ? plan.fuelBurned > 0 : BUILDINGS[plot as BuildingType].outputs.some((output) => (plan.made[output] ?? 0) > 0);
    return works ? "working" : "idle";
  };
}

/** The picture a site's state lays over its patch, in the patch's box, or null where the patch itself shows it. */
export function stateArt(id: CityLayerId, level: number, state: SiteState | null): string | null {
  if (state === null) return null;
  const kind = state === "working" ? "lit" : "idle";
  return STATE_ART[id]?.[kind].includes(level) ? `${CITY_STATES_BASE}${id}-l${level}-${kind}.webp` : null;
}

/** The smoking chimneys of a working patch, on the canvas; none while idle. */
export const smokeOf = ({ layer, level }: CityPatch, state: SiteState | null): { x: number; y: number }[] =>
  state === "working" ? (CHIMNEYS[layer.id]?.[level] ?? []).map(([x, y]) => ({ x: layer.x + x, y: layer.y + y })) : [];

/** Every state picture, for the City's preload (FR-1052). */
export const allCityStateArt = (): string[] => [
  CITY_PUFF_ART,
  ...CITY_LAYERS.flatMap(({ id, maxLevel }) =>
    Array.from({ length: maxLevel }, (_, i) => i + 1).flatMap((level) => [stateArt(id, level, "idle"), stateArt(id, level, "working")].filter((src) => src !== null))
  ),
];

/** The pictures a City draws over its patches now, the puff with any smoke. */
export function drawnStateArt(patches: readonly CityPatch[], stateOf: (layer: CityLayer) => SiteState | null): string[] {
  const over = patches.flatMap((p) => stateArt(p.layer.id, p.level, stateOf(p.layer)) ?? []);
  return patches.some((p) => smokeOf(p, stateOf(p.layer)).length > 0) ? [...over, CITY_PUFF_ART] : over;
}

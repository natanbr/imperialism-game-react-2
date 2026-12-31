// FR-1668 (owner 2026-12-30: "I cant find other capital ports ... I should be able to move my ship to the enemy port to take
// some of the shipments"): the other Great Powers' capital ports, where a blockade catches their trade (FR-667, FR-825).
// Places and words for the map and the pane; the engine judges the blockade.
import { warActive } from "@/engine/diplomacy/queries";
import { approachTiles, homeApproach } from "@/engine/navy/approaches";
import { countryName } from "@/engine/world/countries";
import { provinceById } from "@/engine/world/provinces";
import type { GameState } from "@/types/GameState";
import { squadronMarks } from "./squadronView";

export interface Harbour {
  nationId: string;
  /** "Valdoria" and its capital province, "Valdoria Crownmere". */
  country: string;
  provinceId: string;
  province: string;
  /** The capital's own tile, and the water the harbour's mark stands on: the nearest to it with no squadron. */
  capitalTileId?: string;
  tileId: string;
  /** Whether we are at war with it: only then can it be blockaded. */
  war: boolean;
}

const cache = new WeakMap<GameState, { viewerId: string; harbours: Harbour[] }>();

/** Every other Great Power's capital port, those at war with us first. One reading per state. */
export function harboursOf(state: GameState, viewerId: string): Harbour[] {
  const cached = cache.get(state);
  if (cached?.viewerId === viewerId) return cached.harbours;
  const taken = new Set(squadronMarks(state, viewerId).map((m) => m.tileId));
  const cities = new Map(state.map.tiles.flat().flatMap((t) => (t.cityId ? [[t.cityId, t.id] as const] : [])));
  const harbours = state.nations.flatMap((nation): Harbour[] => {
    const approach = nation.id === viewerId ? undefined : homeApproach(state, nation.id);
    const water = approach ? approachTiles(state, approach) : [];
    const tile = water.find((t) => !taken.has(t.id)) ?? water.at(-1);
    if (!approach || !tile) return [];
    return [{ nationId: nation.id, country: countryName(state, nation.id) ?? nation.name, provinceId: approach.provinceId,
      province: provinceById(state, approach.provinceId)?.name ?? approach.provinceId, capitalTileId: cities.get(nation.cities[0]),
      tileId: tile.id, war: warActive(state, viewerId, nation.id) }];
  }).sort((a, b) => Number(b.war) - Number(a.war));
  cache.set(state, { viewerId, harbours });
  return harbours;
}

/** The harbour a tile stands for: its mark's water or the capital itself. */
export const harbourAt = (state: GameState, viewerId: string, tileId: string): Harbour | undefined =>
  harboursOf(state, viewerId).find((h) => h.tileId === tileId || h.capitalTileId === tileId);

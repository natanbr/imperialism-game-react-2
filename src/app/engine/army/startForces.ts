// The start forces of a new game with provinces (FR-203; Imp1: militia 4 per Great Power province and 3 per minor
// province, manual p37; start force size 4 and upkeep $100; every capital starts with a level-1 fort, v1.0 readme; the
// composition is remake, Q30). A world without provinces (two-islands) gets nothing, so every v1 baseline is unchanged.
import type { GameState } from "@/types/GameState";
import { ResourceType } from "@/types/Resource";
import { START_FORCES } from "@/definisions/regiments";
import { provinceOf, provincesOf } from "../world/provinces";
import { isOriginalWorld } from "../world/worlds";
import { ORIGINAL_START_KIT } from "../world/originalStartKit";
import { capitalProvinceOf, raiseRegiments } from "./armies";

/**
 * Each Great Power, in state order: its field army (2 Regulars, 1 Artillery) in its capital province, then 4 Minutemen
 * (3 with the original's kit, FR-1236) in each of its provinces (state order), a level-1 fort on its capital tile and 4 more horses; then each minor nation:
 * 3 Minutemen in each of its provinces, no fort. FR-1147: on the original's world a minor's capital province also gets 4
 * Regulars and 1 Artillery, after its Minutemen, and its capital tile a level-1 fort. Regiment ids follow that order.
 */
export function withStartForces(state: GameState): GameState {
  if (state.provinces.length === 0) return state;
  let s: GameState = { ...state, regimentsRaised: {} };
  // FR-1236: a game begun with the original's kit has 3 Minutemen a Great Power province
  const militia = state.originalStartKit ? ORIGINAL_START_KIT.militiaPerGreatPowerProvince : START_FORCES.militiaPerGreatPowerProvince;
  for (const nation of state.nations) {
    const capital = capitalProvinceOf(s, nation.id);
    if (!capital) continue;
    for (const [type, count] of START_FORCES.field) s = raiseRegiments(s, nation.id, capital.id, type, count);
    for (const province of provincesOf(s, nation.id)) s = raiseRegiments(s, nation.id, province.id, "minutemen", militia);
  }
  const fortified = isOriginalWorld(state);
  for (const minor of state.minorNations) {
    for (const province of provincesOf(s, minor.id)) s = raiseRegiments(s, minor.id, province.id, "minutemen", START_FORCES.militiaPerMinorProvince);
    const capital = fortified ? provinceOf(s, minor.capitalTileId) : undefined;
    if (capital) for (const [type, count] of START_FORCES.minorCapital) s = raiseRegiments(s, minor.id, capital.id, type, count);
  }

  const capitals = new Set(state.nations.map((n) => n.cities[0]));
  const minorCapitals = new Set(fortified ? state.minorNations.map((m) => m.capitalTileId) : []);
  const fortOf = (t: { cityId?: string; id: string }) =>
    t.cityId && capitals.has(t.cityId) ? START_FORCES.capitalFortLevel : minorCapitals.has(t.id) ? START_FORCES.minorCapitalFortLevel : undefined;
  const tiles = s.map.tiles.map((row) =>
    row.some((t) => fortOf(t) !== undefined) ? row.map((t) => { const fortLevel = fortOf(t); return fortLevel === undefined ? t : { ...t, fortLevel }; }) : row
  );
  const nations = s.nations.map((n) => ({
    ...n,
    warehouse: { ...n.warehouse, [ResourceType.Horses]: (n.warehouse[ResourceType.Horses] ?? 0) + START_FORCES.extraHorses },
  }));
  return { ...s, nations, map: { ...s.map, tiles } };
}

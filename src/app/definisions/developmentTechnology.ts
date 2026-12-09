import { ResourceType } from "@/types/Resource";
import { TerrainType, type Tile } from "@/types/Tile";

// Rules 02 §3, in order of target level. Enforced on every level in a game begun under the research rules (FR-997, D5);
// an older game keeps FR-523's parked checks.
type Levels = readonly [string | null, string, string];
const mine: Levels = [null, "squareSetTimbering", "dynamite"];
const levelsByResource: Partial<Record<ResourceType, Levels>> = {
  [ResourceType.Grain]: ["seedDrill", "steelAndIronPlows", "mechanicalReaper"],
  [ResourceType.Fruit]: ["seedDrill", "steelAndIronPlows", "commercialFertiliser"],
  [ResourceType.Cotton]: ["cottonGin", "spinningJenny", "powerLoom"],
  [ResourceType.Livestock]: ["feedGrasses", "barbedWire", "chemistry"],
  [ResourceType.Wool]: ["feedGrasses", "spinningJenny", "powerLoom"],
  [ResourceType.Timber]: ["ironRailroadBridge", "compoundSteamEngine", "dynamite"],
  [ResourceType.Coal]: mine,
  [ResourceType.IronOre]: mine,
  [ResourceType.Gold]: mine,
  [ResourceType.Gems]: mine,
  [ResourceType.Oil]: ["oilDrilling", "chemistry", "internalCombustion"],
};

/** The invention rules 02 §3 names for raising the tile's resource to `targetLevel`, whether or not it is enforced yet. */
export const rulesDevelopmentTechnology = (tile: Tile, targetLevel: number): string | null =>
  (tile.resource ? levelsByResource[tile.resource.type]?.[targetLevel - 1] : null) ?? null;

/**
 * The invention the engine requires for raising the tile's resource to `targetLevel`. With `everyLevel` (a game begun
 * under the research rules, `GameState.researchGates`, FR-997) every level of rules 02 section 3; without it the older
 * checks an old save replays under (FR-523 parked: mountains, wool and oil only).
 */
export function requiredDevelopmentTechnology(tile: Tile, targetLevel: number, everyLevel = false): string | null {
  const resource = tile.resource?.type;
  if (!resource) return null;
  if (everyLevel) return rulesDevelopmentTechnology(tile, targetLevel);
  if (tile.terrain !== TerrainType.Mountains && resource !== ResourceType.Wool && resource !== ResourceType.Oil)
    return null;
  return levelsByResource[resource]?.[targetLevel - 1] ?? null;
}

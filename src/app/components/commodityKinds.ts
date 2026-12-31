// What the Transport screen lists and where (FR-141, FR-1720).
import { GoodsType, MaterialType, ResourceType, type WarehouseCommodities } from "@/types/Resource";

/** Rules 04 section 5: made only in the capital or bought, never carried by the rail network (FR-141). */
export const NEVER_SHIPPED: ReadonlySet<WarehouseCommodities> = new Set([
  MaterialType.Paper,
  MaterialType.CannedFood,
  MaterialType.Fuel,
  GoodsType.Armaments,
]);

/**
 * FR-1720: the Transport screen's two pages, every commodity the network can carry in the original's own place (screen
 * `original/16`), a pair as one row (FR-1251). The original's Fuel is left out: ours is never shipped (FR-141).
 */
export const TRANSPORT_PAGES: readonly (readonly string[])[] = [
  [
    "livestock+fish", ResourceType.Fruit, ResourceType.Grain, ResourceType.Timber, MaterialType.Lumber, GoodsType.Furniture,
    ResourceType.Coal, ResourceType.IronOre, MaterialType.Steel, GoodsType.Hardware,
  ],
  [
    "cotton+wool", MaterialType.Fabric, GoodsType.Clothing, ResourceType.Oil, ResourceType.Horses, ResourceType.Gold,
    ResourceType.Gems,
  ],
];

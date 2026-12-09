import { GoodsType, MaterialType, ResourceType, type WarehouseCommodities } from "@/types/Resource";

/** One of the Warehouse's sections (FR-1065): a production chain, its resources, materials and finished goods. */
export interface WarehouseSection {
  name: string;
  resources: readonly WarehouseCommodities[];
  materials: readonly WarehouseCommodities[];
  goods: readonly WarehouseCommodities[];
}

/**
 * FR-1065: the Warehouse's sections in the original's order (feedback `07`): cloth, wood, metal, food, then oil and horses.
 * Every commodity that can enter the warehouse stands once (gold and gems never, FR-056).
 */
export const WAREHOUSE_SECTIONS: readonly WarehouseSection[] = [
  { name: "Cloth", resources: [ResourceType.Cotton, ResourceType.Wool], materials: [MaterialType.Fabric], goods: [GoodsType.Clothing] },
  { name: "Wood", resources: [ResourceType.Timber], materials: [MaterialType.Lumber, MaterialType.Paper], goods: [GoodsType.Furniture] },
  {
    name: "Metal",
    resources: [ResourceType.IronOre, ResourceType.Coal],
    materials: [MaterialType.Steel],
    goods: [GoodsType.Hardware, GoodsType.Armaments],
  },
  {
    name: "Food",
    resources: [ResourceType.Grain, ResourceType.Fruit, ResourceType.Fish, ResourceType.Livestock],
    materials: [MaterialType.CannedFood],
    goods: [],
  },
  { name: "Oil", resources: [ResourceType.Oil], materials: [MaterialType.Fuel], goods: [] },
  { name: "Horses", resources: [ResourceType.Horses], materials: [], goods: [] },
];

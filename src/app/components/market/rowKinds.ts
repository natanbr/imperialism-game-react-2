import { GoodsType, MaterialType } from "@/types/Resource";
import type { TradeCommodity } from "@/types/Market";

const GOODS: ReadonlySet<string> = new Set([...Object.values(GoodsType), MaterialType.CannedFood]);
const MATERIALS: ReadonlySet<string> = new Set(Object.values(MaterialType));

const kindOf = (commodity: TradeCommodity) => (GOODS.has(commodity) ? "goods" : MATERIALS.has(commodity) ? "materials" : "resources");

/** FR-1675: whether the row begins the Board's next kind (goods, materials, raw materials), which a stronger line sets apart. */
export const startsKind = (rows: readonly { commodity: TradeCommodity }[], i: number): boolean =>
  i > 0 && kindOf(rows[i].commodity) !== kindOf(rows[i - 1].commodity);

import { isWarship, shipCost, shipTechnology, SHIPS } from "@/definisions/ships";
import type { GameState } from "@/types/GameState";
import { GoodsType, MaterialType, ResourceType } from "@/types/Resource";
import { homeApproach } from "../navy/approaches";
import type { Nation } from "@/types/Nation";
import type { Order, ValidationResult } from "./Order";
import { nationById, owns } from "./queries";

type ShipyardOrder = Extract<Order, { kind: "setShipyard" }>;

const WRITE_ORDER = [MaterialType.Lumber, MaterialType.Fabric, GoodsType.Armaments, MaterialType.Steel, ResourceType.Coal] as const;

function pending(nation: Nation, ship: ShipyardOrder["ship"]) {
  return (isWarship(ship) ? nation.pendingWarships?.[ship] : nation.merchantMarine.pendingShips?.[ship]) ?? 0;
}

export function validateShipyard(state: GameState, { nationId, ship, count }: ShipyardOrder): ValidationResult {
  if (isWarship(ship)) {
    if (!homeApproach(state, nationId)) return { ok: false, reason: "invalid-site" };
  } else if (!Object.hasOwn(SHIPS, ship)) return { ok: false, reason: "invalid-target" };
  if (!Number.isSafeInteger(count) || count < 0) return { ok: false, reason: "invalid-amount" };
  const nation = nationById(state, nationId)!;
  const delta = count - pending(nation, ship);
  const technology = shipTechnology(ship);
  if (delta > 0 && technology && !owns(state, nationId, technology)) {
    return { ok: false, reason: "missing-technology", techId: technology };
  }
  // FR-1175: every material the ship needs, steel and coal included.
  const stock = nation.warehouse as Partial<Record<string, number>>;
  if (Object.entries(shipCost(ship)).some(([material, need]) => (stock[material] ?? 0) < delta * need)) {
    return { ok: false, reason: "insufficient-resources" };
  }
  return { ok: true };
}

export function applyShipyard(state: GameState, { nationId, ship, count }: ShipyardOrder): GameState {
  const nations = state.nations.map(nation => {
    if (nation.id !== nationId) return nation;
    const marine = nation.merchantMarine;
    const delta = count - pending(nation, ship);
    if (!delta) return nation;
    const pendingShips: Partial<Record<ShipyardOrder["ship"], number>> = {
      ...(isWarship(ship) ? nation.pendingWarships : marine.pendingShips), [ship]: count,
    };
    if (!count) delete pendingShips[ship];
    // FR-1175: only the materials the ship needs are written, so a Frigate adds no steel or coal entry; written in the
    // order the Shipyard always wrote them (lumber, fabric, armaments), so a save's warehouse keys keep their order.
    const cost = shipCost(ship);
    const warehouse = { ...nation.warehouse };
    for (const material of WRITE_ORDER) {
      const need = cost[material];
      if (need) warehouse[material] = (warehouse[material] ?? 0) - need * delta;
    }
    return {
      ...nation,
      warehouse,
      ...(isWarship(ship) ? { pendingWarships: pendingShips } : { merchantMarine: { ...marine, pendingShips } }),
    };
  });
  return { ...state, nations };
}

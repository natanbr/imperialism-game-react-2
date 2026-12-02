// FR-704, FR-705 (the Imp1 defender prompt, rules 08 section 7 and rules 11 section 5.3: "Our garrison in X is being
// attacked by the forces of Y. Do you wish me to deploy the troops for you?"). Battles here resolve inside End Turn
// with no tactical map, so the prompt comes before them: at the start of a turn it names a province the enemy can
// strike next, and "deploy for me" lets the Defense Minister send reserves there by rail. Read-only helpers: the UI
// submits the orders they build; nothing here changes the state it is given.
import { REGIMENTS, isMilitia } from "@/definisions/regiments";
import type { CountryId, NationId, ProvinceId } from "@/types/Common";
import type { GameState } from "@/types/GameState";
import type { Regiment } from "@/types/Army";
import { warActive } from "../diplomacy/queries";
import type { MoveArmyOrder, Order } from "../orders/Order";
import { tryApplyOrder } from "../orders/apply";
import { adjacentProvinces, provinceById, provincesOf } from "../world/provinces";
import { armyAt, pendingArmyIntent, strength, strengthIn } from "./armies";

export interface ProvinceThreat {
  provinceId: ProvinceId;
  /** The strongest enemy that threatens the province. */
  enemyId: CountryId;
  /** "border": its army in a bordering province is stronger than ours here (FR-213); "landing": its squadron holds a landing site off the coast. */
  kind: "border" | "landing";
  /** The enemy's strength (FR-204) in its bordering province; 0 for a landing. */
  enemyStrength: number;
}

const countries = (state: GameState): CountryId[] => [...state.nations.map((n) => n.id), ...state.minorNations.map((m) => m.id)];

/**
 * FR-704: the nation's provinces under threat, from public positions only (settled armies and squadrons): a country at
 * war with it has more strength (FR-204) in a bordering province than the nation has in this one (the FR-213 threat
 * the computer answers too), or an uncontested squadron of such a country holds a landing site off it. Border threats
 * first, by the enemy's lead over our strength (largest first), then landings, each by province id.
 */
export function threatenedProvinces(state: GameState, nationId: NationId): ProvinceThreat[] {
  if (state.provinces.length === 0) return [];
  const enemies = countries(state).filter((id) => id !== nationId && warActive(state, nationId, id));
  if (enemies.length === 0) return [];
  const border: (ProvinceThreat & { lead: number })[] = [];
  const landing: ProvinceThreat[] = [];
  for (const own of provincesOf(state, nationId)) {
    const ours = strengthIn(state, nationId, own.id);
    let best: (ProvinceThreat & { lead: number }) | undefined;
    for (const near of adjacentProvinces(state, own.id)) {
      for (const enemy of enemies) {
        const theirs = strengthIn(state, enemy, near.id);
        if (theirs > ours && (!best || theirs > best.enemyStrength)) {
          best = { provinceId: own.id, enemyId: enemy, kind: "border", enemyStrength: theirs, lead: theirs - ours };
        }
      }
    }
    if (best) {
      border.push(best);
      continue;
    }
    const site = state.fleets.find((f) => f.approach?.provinceId === own.id && f.siteSinceTurn !== undefined && !f.contested &&
      f.ships.length > 0 && enemies.includes(f.ownerNationId));
    if (site) landing.push({ provinceId: own.id, enemyId: site.ownerNationId, kind: "landing", enemyStrength: 0 });
  }
  border.sort((a, b) => b.lead - a.lead || a.provinceId.localeCompare(b.provinceId));
  landing.sort((a, b) => a.provinceId.localeCompare(b.provinceId));
  return [...border.map((t): ProvinceThreat => ({ provinceId: t.provinceId, enemyId: t.enemyId, kind: t.kind, enemyStrength: t.enemyStrength })), ...landing];
}

const firepower = (r: Regiment): number => REGIMENTS[r.type].stats.fpNormal * r.health;

/**
 * FR-705: the Defense Minister's deployment to the threatened province: rail moves (`moveArmy` via rail) of the
 * nation's free regiments (not militia, not on guard (FR-717), no order this turn) from its provinces that are not threatened themselves, in
 * province order, strongest regiment first (FPN x health, then id), while each order stays valid (same landmass, the
 * rail allowance left after this turn's rail bookings, FR-555). Each order is checked against the state with the
 * orders before it applied. Empty when nothing can go.
 */
export function defenceDeployment(state: GameState, nationId: NationId, provinceId: ProvinceId): Order[] {
  if (provinceById(state, provinceId)?.ownerId !== nationId) return [];
  const threatened = new Set(threatenedProvinces(state, nationId).map((t) => t.provinceId));
  let working = state;
  const orders: MoveArmyOrder[] = [];
  for (const source of provincesOf(state, nationId)) {
    if (source.id === provinceId || threatened.has(source.id)) continue;
    const free = (armyAt(state, nationId, source.id)?.regiments ?? [])
      .filter((r) => !isMilitia(r.type) && r.stance !== "defend" && !pendingArmyIntent(state, r.id))
      .sort((a, b) => firepower(b) - firepower(a) || a.id.localeCompare(b.id));
    const chosen: string[] = [];
    for (const regiment of free) {
      const candidate: MoveArmyOrder = { kind: "moveArmy", nationId, fromProvinceId: source.id, toProvinceId: provinceId,
        regimentIds: [...chosen, regiment.id], via: "rail" };
      if (tryApplyOrder(working, candidate).result.ok) chosen.push(regiment.id);
    }
    if (chosen.length === 0) continue;
    const order: MoveArmyOrder = { kind: "moveArmy", nationId, fromProvinceId: source.id, toProvinceId: provinceId, regimentIds: chosen, via: "rail" };
    const applied = tryApplyOrder(working, order);
    if (!applied.result.ok) continue;
    working = applied.state;
    orders.push(order);
  }
  return orders;
}

/** FR-705: the ARMS and the strength (FR-204) the deployment sends, for the prompt's answer. */
export function deploymentSize(state: GameState, orders: readonly Order[]): { regiments: number; strength: number } {
  const ids = new Set(orders.flatMap((o) => (o.kind === "moveArmy" ? o.regimentIds : [])));
  const regiments = state.armies.flatMap((a) => a.regiments.filter((r) => ids.has(r.id)));
  return { regiments: regiments.length, strength: strength(regiments) };
}

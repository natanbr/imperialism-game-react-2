// FR-1117, FR-1205 to FR-1208 (roadmap J16, owner 2026-12-11, playing the original together: "a similar tactical map in
// our version to move ships and forces"; the original's zoomed-out map takes fleet orders but crashes on them, v1.1).
// The tactical map is the Diplomacy screen's Military map (militaryMapView, MilitaryMap) with click-to-order: what each
// province's click does for the selected regiments or squadron, and the orders it sends. They are the main map's own:
// `moveChoice` for regiments (FR-773), `setFleetMission` "move" for a squadron (FR-1093). No React, no store; the engine's
// validateOrder judges every Order.
import { provinceById, validateOrder, type Order } from "@/engine";
import { pendingFleetMission } from "@/engine/navy/fleets";
import type { GameState } from "@/types/GameState";
import type { ArmySelection } from "@/store/controls/overlaySlice";
import type { CursorAction } from "@/hooks/tileCursor";
import { armyCursorTo } from "@/hooks/tileClickOrders";
import { activeGroupIds, attackArrows, marchArrows, selectedRegimentIds } from "../army/armyView";
import { attackPlanAt, type AttackPlanView } from "../army/attackView";
import { moveChoice, movedText } from "../army/moveChoice";
import type { MilitaryMapView } from "../diplomacy/militaryMapView";
import { coastalProvinceIds, fleetName, fleetOrderedText, fleetRefusalText } from "../navy/fleetOnMap";

/** The map's selection as the tactical map uses it: the regiments (FR-230's) or our squadron (FR-890's), at most one. */
export interface TacticalSelection {
  army: ArmySelection | null;
  fleetId: string | null;
}

/** FR-1207: a province with no coast, for a selected squadron. */
export const noCoastText = (provinceName: string): string => `Ships sail to a coast: ${provinceName} has none.`;

const count = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;
const nameOf = (state: GameState, id: string) => provinceById(state, id)?.name ?? id;

type SailOrder = Extract<Order, { kind: "setFleetMission" }>;
const sailOrder = (nationId: string, fleetId: string, provinceId: string): SailOrder => ({ kind: "setFleetMission", nationId, fleetId, mission: "move", provinceId });

/**
 * FR-1206, FR-1207: each province's cursor while a unit of ours is selected: for regiments the main map's (FR-776, FR-1141:
 * the way a click sends them, or "not allowed" with the reason; their own province none); for a squadron the sea way's mark
 * on a coast the engine would send it to, else "not allowed" with the reason (no coast, the engine's refusal). Empty with
 * nothing selected. `coastal`: the provinces with a coast (computed when not given).
 */
export function tacticalTargets(state: GameState, nationId: string, selection: TacticalSelection, coastal?: ReadonlySet<string>): ReadonlyMap<string, CursorAction> {
  const targets = new Map<string, CursorAction>();
  const fleet = selection.fleetId ? state.fleets.find((f) => f.id === selection.fleetId && f.ownerNationId === nationId) : undefined;
  if (fleet) {
    const coasts = coastal ?? coastalProvinceIds(state);
    for (const province of state.provinces) {
      if (!coasts.has(province.id)) {
        targets.set(province.id, { type: "blocked", reason: noCoastText(province.name) });
        continue;
      }
      const order = sailOrder(nationId, fleet.id, province.id);
      const result = validateOrder(state, order);
      targets.set(province.id, result.ok ? { type: "army", kind: "sea" } : { type: "blocked", reason: fleetRefusalText(state, fleet, order, result) });
    }
    return targets;
  }
  const army = selection.army;
  if (!army) return targets;
  const regimentIds = selectedRegimentIds(state, nationId, army);
  for (const province of state.provinces) {
    if (province.id === army.provinceId) continue;
    const cursor = armyCursorTo(state, nationId, army, regimentIds, province.id);
    if (cursor) targets.set(province.id, cursor);
  }
  return targets;
}

/** What a click on a province does (FR-1205 to FR-1207); the component carries it out with the store. */
export type TacticalClick =
  | { kind: "select-army"; provinceId: string; regimentIds: string[]; text: string }
  | { kind: "drop" }
  | { kind: "order"; order: Order; text: string; dropsSelection: true }
  | { kind: "attack"; plan: AttackPlanView }
  | { kind: "nothing"; text?: string };

/** FR-1205: the line once regiments are selected on the tactical map. */
export const armySelectedText = (provinceName: string, n: number): string =>
  `${provinceName}: ${count(n, "regiment")} selected. Click a province to send them there; click ${provinceName} again to drop them.`;

/** FR-1205: the line once our squadron is selected on the tactical map. */
export const fleetSelectedHere = (name: string): string =>
  `${name} selected. Click a coastal province to sail there and hold; once it is there, give its mission on the main map (patrol, blockade, landing site).`;

/** FR-1205: the line with nothing selected. */
export const TACTICAL_HELP =
  "Click our squadron or a province with regiments of ours to select them; then click where they go. Patrols, blockades and landing sites are given on the main map once the squadron is there.";

/** FR-1205: the tactical map's status line for the selection. */
export function tacticalStatusText(state: GameState, nationId: string, selection: TacticalSelection): string {
  const fleet = selection.fleetId ? state.fleets.find((f) => f.id === selection.fleetId) : undefined;
  if (fleet) return fleetSelectedHere(fleetName(state, fleet));
  if (selection.army) return armySelectedText(nameOf(state, selection.army.provinceId), selectedRegimentIds(state, nationId, selection.army).length);
  return TACTICAL_HELP;
}

/**
 * FR-1205 to FR-1207: what a click on `provinceId` does. A squadron selected: the "move" Order to that coast, or nothing
 * where it is "not allowed". Regiments selected: their own province drops them; an attack target opens the Attack screen
 * (FR-230); a move sends the main map's `moveArmy` Order; "not allowed" does nothing; any other province drops them and
 * is clicked as with nothing selected. Nothing selected: a province with free active regiments of ours (FR-718) selects
 * them, as Next unit does (FR-719); another says there are none.
 */
export function tacticalClick(state: GameState, nationId: string, selection: TacticalSelection, provinceId: string): TacticalClick {
  const fleet = selection.fleetId ? state.fleets.find((f) => f.id === selection.fleetId && f.ownerNationId === nationId) : undefined;
  if (fleet) {
    const target = tacticalTargets(state, nationId, selection).get(provinceId);
    if (target?.type === "blocked") return { kind: "nothing" };
    return { kind: "order", order: sailOrder(nationId, fleet.id, provinceId), text: fleetOrderedText(state, fleet, "move", provinceId), dropsSelection: true };
  }
  const army = selection.army;
  if (army) {
    if (provinceId === army.provinceId) return { kind: "drop" };
    const target = armyCursorTo(state, nationId, army, selectedRegimentIds(state, nationId, army), provinceId);
    if (target?.type === "blocked") return { kind: "nothing" };
    const plan = attackPlanAt(state, nationId, army, provinceId);
    if (plan) return { kind: "attack", plan };
    const move = moveChoice(state, nationId, army.provinceId, selectedRegimentIds(state, nationId, army), provinceId);
    if (move && move.kind !== "attack" && !move.control.refusal) {
      return { kind: "order", order: move.control.order, text: movedText(state, move.kind, move.control.order), dropsSelection: true };
    }
  }
  const regimentIds = activeGroupIds(state, nationId, provinceId);
  if (regimentIds.length > 0) return { kind: "select-army", provinceId, regimentIds, text: armySelectedText(nameOf(state, provinceId), regimentIds.length) };
  return army ? { kind: "drop" } : { kind: "nothing", text: `No regiments of ours free to move in ${nameOf(state, provinceId)}.` };
}

/** FR-1208: one of this turn's moves, from seat to seat (or our squadron's mark to the coast) in the map's view units. */
export interface TacticalLine {
  key: string;
  kind: "walk" | "rail" | "sea" | "attack" | "voyage";
  from: { x: number; y: number };
  to: { x: number; y: number };
  label: string;
}

/**
 * FR-1208: the marches, rail and sea moves and attacks ordered this turn (the main map's arrows, FR-263, FR-273, with
 * their words) between the provinces' seats, where the Military map's columns stand; then our squadron's pending order
 * or voyage, from where it is to its mark off the coast it goes to (FR-1624).
 */
export function tacticalLines(state: GameState, nationId: string, view: MilitaryMapView): TacticalLine[] {
  const seat = new Map(view.provinces.map((p) => [p.id, { x: p.seat.x, y: p.seat.y + 14 }]));
  const between = (fromId: string, toId: string) => {
    const from = seat.get(fromId);
    const to = seat.get(toId);
    return from && to ? { from, to } : undefined;
  };
  const lines: TacticalLine[] = [];
  for (const a of marchArrows(state, nationId)) {
    const at = between(a.fromProvinceId, a.toProvinceId);
    if (at) lines.push({ key: `${a.kind}:${a.fromProvinceId}>${a.toProvinceId}`, kind: a.kind as TacticalLine["kind"], ...at, label: a.label });
  }
  for (const a of attackArrows(state, nationId)) {
    const at = between(a.fromProvinceId, a.toProvinceId);
    if (at) lines.push({ key: `attack:${a.fromProvinceId}>${a.toProvinceId}`, kind: "attack", ...at, label: a.label });
  }
  const pending = pendingFleetMission(state, nationId);
  for (const fleet of state.fleets) {
    if (fleet.ownerNationId !== nationId || fleet.ships.length === 0) continue;
    const mark = view.ships.find((s) => s.fleetId === fleet.id);
    const own = pending?.fleetId === fleet.id ? pending : undefined;
    const toId = own?.provinceId ?? fleet.voyage?.to?.provinceId;
    const to = toId ? seat.get(toId) : undefined;
    if (!mark || !toId || !to || (own && own.mission === "return")) continue;
    const text = own ? fleetOrderedText(state, fleet, own.mission, toId).replace(/ at End Turn\..*$/, "") : `${fleetName(state, fleet)} at sea, bound for ${nameOf(state, toId)}`;
    lines.push({ key: `voyage:${fleet.id}`, kind: "voyage", from: mark.from ?? { x: mark.x, y: mark.y }, to: mark.from ? { x: mark.x, y: mark.y } : to, label: text });
  }
  return lines;
}

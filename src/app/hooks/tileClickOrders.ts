// Turns a tile click into the orders it asks for (FR-023). Plain functions, no React, so the
// click policy is tested without a browser; useTileClickHandler sends the orders. What the map's
// status line says about a click (FR-373, FR-374) and whether it asks before spending (FR-383) are worked out here too;
// submitAndSay and submitOrAsk are the functions that reach the store.
import {
  adjacentProvinces,
  attackStatus,
  attackTargets,
  countryName,
  countryOfTile,
  provinceById,
  validateOrder,
  type Order,
  type RejectReason,
  type ValidationResult,
} from "@/engine";
import { capitalSiteRefusal } from "@/engine/world/capitalSite";
import { areTilesAdjacent, isOcean } from "@/engine/map/mapHelpers";
import { DEVELOPMENT_WORKER_TYPES, findWorker, isRailNode, nextFortLevel, railOnMoveStart, railSectionStart, tileById } from "@/engine/orders/queries";
import { holderOf, minorLandOf, overseasEntryRefusal } from "@/engine/overseas/holdings";
import { REFUSAL_TEXT, refusalText } from "@/components/gameText";
import { refusalDetail, spendQuestion } from "@/components/tileSiteText";
import { useGameStore } from "@/store/rootStore";
import { goOnAfterCivilianOrder } from "./mapActions";
import type { PendingSpend } from "@/store/controls/controlsSlice";
import type { GameState } from "@/types/GameState";
import type { PossibleAction } from "@/types/actions";
import type { Tile } from "@/types/Tile";
import { WorkerType, type Worker } from "@/types/Workers";
import type { CursorAction } from "./tileCursor";
import { moveChoice } from "@/components/army/moveChoice";
import { attackPlanAt } from "@/components/army/attackView";
import { ARMY_REASON, selectedRegimentIds } from "@/components/army/armyView";
import { getPossibleAction } from "./useTileActions";
import { NO_COAST_TEXT, fleetClickOrder, fleetRefusalText, missionHint, sailHint } from '@/components/navy/fleetOnMap';

/**
 * The orders a plain move tries, best first. An engineer stepping onto a neighbour builds rail on
 * the way: by rail-on-move where the engine's railOnMoveStart finds the section it would build;
 * from a rail node onto a rail node not yet linked to it, the section between the two (FR-137),
 * else two networks that meet head on could never be joined by a click. Otherwise, and as the
 * fallback, it just moves: a step between two tiles the rail already joins (FR-446), or onto a
 * tile where rail-on-move would be refused (FR-461; the map's own canBuildRailAt said yes to the
 * capital and to a depot the rail already reaches, and the click said "Rail refused"). The capital
 * is no exception: rail-on-move onto it is offered where railOnMoveStart finds a section into it.
 */
export function moveOrders(state: GameState, nationId: string, workerId: string, toTileId: string): Order[] {
  const from = findWorker(state, workerId);
  const to = tileById(state, toTileId);
  if (!from || !to) return [];
  const move: Order = { kind: "moveWorker", nationId, workerId, toTileId };
  const engineerStep =
    from.worker.type === WorkerType.Engineer && areTilesAdjacent(state.map, from.tile.x, from.tile.y, to.x, to.y);
  if (!engineerStep) return [move];
  if (railOnMoveStart(state, nationId, from.tile, to)) return [{ kind: "moveAndBuildRail", nationId, workerId, toTileId }, move];
  if (isRailNode(to, nationId) && railSectionStart(state, nationId, to, from.tile)) {
    return [{ kind: "moveAndStartConstruction", nationId, workerId, toTileId, structure: "rail", fromTileId: from.tile.id }, move];
  }
  return [move];
}

/**
 * FR-631, FR-634, FR-639: Minor Nation land a click may send the civilian onto: the Developer anywhere there (the engine
 * checks the embassy and the sale), the Prospector where our embassy lets it in (FR-1568; elsewhere a click views the
 * land, FR-108), an improver only onto its nation's held tile. Other foreign land is only viewed.
 */
export function mayEnterOverseas(state: GameState, worker: Worker, tile: Tile): boolean {
  if (!minorLandOf(state, tile)) return false;
  if (worker.type === WorkerType.Prospector) return overseasEntryRefusal(state, worker, tile) === undefined;
  return worker.type === WorkerType.Developer || (DEVELOPMENT_WORKER_TYPES.includes(worker.type) && holderOf(state, tile.id) === worker.nationId);
}

/**
 * The orders a click on `tileId` tries for the selected worker, best first. A job on the worker's
 * own tile is a start; a job elsewhere is move-and-start, then the plain move, so a click still
 * moves the worker when only the job is refused (pre-M1 behaviour). The construction dialog on
 * the worker's own tile is UI only and asks for no order. All orders carry the active nation.
 */
export function tileClickOrders(
  state: GameState,
  nationId: string,
  workerId: string,
  tileId: string,
  action: PossibleAction
): Order[] {
  const at = findWorker(state, workerId);
  if (!at) return [];
  const sameTile = at.tile.id === tileId;
  const plainMove: Order = { kind: "moveWorker", nationId, workerId, toTileId: tileId };

  switch (action?.type) {
    case "prospect":
      return sameTile
        ? [{ kind: "startProspecting", nationId, workerId, tileId }]
        : [{ kind: "moveAndStartProspecting", nationId, workerId, toTileId: tileId }, plainMove];
    case "develop":
      return sameTile
        ? [{ kind: "startDevelopment", nationId, workerId, tileId }]
        : [{ kind: "moveAndStartDevelopment", nationId, workerId, toTileId: tileId }, plainMove];
    case "construct":
      return sameTile
        ? [{ kind: "startConstruction", nationId, workerId, tileId, structure: action.kind }]
        : [{ kind: "moveAndStartConstruction", nationId, workerId, toTileId: tileId, structure: action.kind }, plainMove];
    case "open-construct-modal":
      return sameTile ? [] : moveOrders(state, nationId, workerId, tileId);
    // FR-639: the purchase, then the plain move onto open Minor Nation land, as for a job (FR-631)
    case "buy-land":
      return sameTile ? [{ kind: "buyLand", nationId, workerId, tileId }] : [{ kind: "buyLand", nationId, workerId, tileId }, plainMove];
    default:
      return moveOrders(state, nationId, workerId, tileId);
  }
}

/** A refused order and why. */
export interface OrderRefusal {
  order: Order;
  reason: RejectReason;
}

/** What a click's orders came to (FR-374): the last order tried and its result, and the first order's refusal when a later one was tried. */
export interface SubmitOutcome {
  order: Order;
  last: ValidationResult;
  firstRefusal?: OrderRefusal;
}

/**
 * Submits the orders one by one until one is accepted. A refusal for lack of money stops the
 * list: an unaffordable job never turns into a plain move. Returns the last order and its result,
 * with the first order's refusal when the list went past it (FR-374); undefined for no orders.
 */
export function submitFirstAccepted(
  submit: (order: Order) => ValidationResult,
  orders: readonly Order[]
): SubmitOutcome | undefined {
  let outcome: SubmitOutcome | undefined;
  for (const order of orders) {
    const result = submit(order);
    const firstRefusal = outcome ? (outcome.firstRefusal ?? refusalOf(outcome)) : undefined;
    outcome = firstRefusal ? { order, last: result, firstRefusal } : { order, last: result };
    if (result.ok || result.reason === "insufficient-funds") break;
  }
  return outcome;
}

const refusalOf = ({ order, last }: SubmitOutcome): OrderRefusal | undefined => (last.ok ? undefined : { order, reason: last.reason });

/** A refusal for the map's status line (FR-373): the engine's refusal, then the tile's own reason where it has one (FR-381). */
function refusalLine(state: GameState, order: Order, reason: RejectReason): string {
  const detail = refusalDetail(state, order, reason);
  return detail ? `${refusalText({ order, reason })} ${detail}` : refusalText({ order, reason });
}

const isRailOrder = (order: Order): boolean =>
  order.kind === "moveAndBuildRail" || (order.kind === "moveAndStartConstruction" && order.structure === "rail");

/**
 * The map's status line for a click (FR-373, FR-374): the refusal that ended it; or, when its job was refused and the
 * plain move that followed was accepted, both ("Rail refused: another civilian is already working that tile. The
 * engineer moved there instead (Cancel brings it back)."); nothing for a click that did what it asked. `state` is the
 * game before the click.
 */
export function clickStatusText(state: GameState, outcome: SubmitOutcome | undefined): string | undefined {
  if (!outcome) return undefined;
  const { order, last, firstRefusal } = outcome;
  if (!last.ok) return refusalLine(state, order, last.reason);
  if (!firstRefusal || order.kind !== "moveWorker") return undefined;
  const detail = refusalDetail(state, firstRefusal.order, firstRefusal.reason);
  const refused = isRailOrder(firstRefusal.order)
    ? `Rail refused: ${REFUSAL_TEXT[firstRefusal.reason]}.${detail ? ` ${detail}` : ""}`
    : refusalLine(state, firstRefusal.order, firstRefusal.reason);
  const type = findWorker(state, order.workerId)?.worker.type ?? "civilian";
  return `${refused} The ${type} moved there instead (Cancel brings it back).`;
}

/**
 * With regiments selected, a click on another country's province they do not border (FR-373, ARMY-WAR-15): "Not next to
 * Valdoria South-East: the selected regiments are in Testland North-West."; undefined for a province they border, their
 * own, or one of the player's.
 */
export function notNextToText(
  state: GameState,
  nationId: string,
  selection: { provinceId: string },
  toProvinceId: string
): string | undefined {
  const to = provinceById(state, toProvinceId);
  const from = provinceById(state, selection.provinceId);
  if (!to || !from || to.ownerId === nationId || to.id === from.id) return undefined;
  if (adjacentProvinces(state, from.id).some((p) => p.id === to.id)) return undefined;
  return `Not next to ${to.name}: the selected regiments are in ${from.name}.`;
}

/**
 * FR-1627: with regiments selected, a bordering province of a country we are not at war with: "We are not at war with
 * Valdoria."; undefined for any other. No attack mark and no Attack screen there, only the "not allowed" cursor (FR-1140).
 */
export function notAtWarText(state: GameState, nationId: string, selection: { provinceId: string }, toProvinceId: string): string | undefined {
  if (!attackTargets(state, nationId, selection.provinceId).some((p) => p.id === toProvinceId)) return undefined;
  const status = attackStatus(state, nationId, toProvinceId);
  if (status === "war-starts-next-turn") return "The war starts next turn.";
  const ownerId = provinceById(state, toProvinceId)!.ownerId;
  return status === "not-at-war" ? `We are not at war with ${countryName(state, ownerId) ?? ownerId}.` : undefined;
}

/** The cursor of a click whose first accepted order is `order` (FR-379): its job's or construction's picture, or a move. */
function cursorOfOrder(order: Order, action: PossibleAction): CursorAction {
  switch (order.kind) {
    case "moveWorker":
      return { type: "move" };
    case "moveAndBuildRail":
      return { type: "construct", kind: "rail" };
    case "startProspecting":
    case "moveAndStartProspecting":
      return { type: "prospect" };
    case "startDevelopment":
    case "moveAndStartDevelopment":
      return action?.type === "develop" ? action : null;
    case "startConstruction":
    case "moveAndStartConstruction":
      return order.structure === "rail" || order.structure === "fort" ? { type: "construct", kind: order.structure } : { type: "open-construct-modal" };
    case "buyLand":
      return { type: "buy-land" };
    default:
      return null;
  }
}

const NO_CURSORS: ReadonlyMap<string, CursorAction> = new Map();

/**
 * Every tile's cursor while the player's civilian `workerId` is selected (FR-379, FR-380): what its click would do, the
 * same choice useTileClickHandler makes (the tile's action, Construction Options on the engineer's own tile, else
 * moveOrders), and of those orders the first the engine would accept, as submitFirstAccepted sends them: a job's or a
 * construction's picture (the rail piece where the click lays rail), `move` for a plain move. FR-1140: where the engine
 * would take no order of the click (the sea, a job without the money) the tile is `blocked`, with the refusal as its
 * reason, and its click does nothing. Another country's land keeps the plain cursor: its click views it (FR-108).
 * Empty with no civilian selected, or one about to disband (a click there only drops it).
 */
export function clickCursors(state: GameState, nationId: string, workerId: string | undefined): ReadonlyMap<string, CursorAction> {
  const at = workerId ? findWorker(state, workerId) : undefined;
  if (!at || at.worker.nationId !== nationId || at.worker.pendingDisband) return NO_CURSORS;
  const cursors = new Map<string, CursorAction>();
  for (const tile of state.map.tiles.flat()) {
    // Another country's tile is only viewed (FR-108, FR-155), save the Minor Nation land the civilian may enter (FR-639)
    const country = countryOfTile(state, tile);
    // (a click there selects it for viewing, so it keeps the plain cursor and is not blocked)
    if (country && country !== nationId && !mayEnterOverseas(state, at.worker, tile)) continue;
    const action = getPossibleAction(tile, at.worker, state.map, nextFortLevel(state, tile) !== undefined);
    if (action?.type === "open-construct-modal" && at.worker.assignedTileId === tile.id) {
      cursors.set(tile.id, action);
      continue;
    }
    const orders = action ? tileClickOrders(state, nationId, at.worker.id, tile.id, action) : moveOrders(state, nationId, at.worker.id, tile.id);
    let refused: { order: Order; reason: RejectReason } | undefined;
    let cursor: CursorAction = null;
    for (const order of orders) {
      const result = validateOrder(state, order);
      if (result.ok) {
        cursor = cursorOfOrder(order, action);
        break;
      }
      refused ??= { order, reason: result.reason };
      if (result.reason === "insufficient-funds") break;
    }
    if (cursor) cursors.set(tile.id, cursor);
    else if (refused) cursors.set(tile.id, { type: "blocked", reason: refusalLine(state, refused.order, refused.reason) });
  }
  return cursors;
}

/** FR-1575: while the capital's site is open: the capital's picture where it may stand, else "not allowed" with the reason. */
export function citySiteCursors(state: GameState, nationId: string): ReadonlyMap<string, CursorAction> {
  return new Map(state.map.tiles.flat().map((tile): [string, CursorAction] => {
    const refusal = capitalSiteRefusal(state, nationId, tile);
    return [tile.id, refusal ? { type: "blocked", reason: refusalLine(state, { kind: "chooseCapitalSite", nationId, tileId: tile.id }, refusal) } : { type: "city-site" }];
  }));
}

/**
 * Submits one order from Tile Info or Construction Options; a refusal is also said in the map's status line (FR-373),
 * where the player looks. Returns the engine's result.
 */
export function submitAndSay(order: Order): ValidationResult {
  const { game, submitOrder, showMapStatus } = useGameStore.getState();
  const result = submitOrder(order);
  if (!result.ok) showMapStatus(refusalLine(game, order, result.reason));
  return result;
}

/**
 * The spend question a click's orders need first (FR-383): when the first order, the one the click asks for, would be
 * accepted and costs $1,000 or more; undefined otherwise (a cheaper job, a plain move, or a refused job, whose refusal is
 * said instead). `selectTileId`: the tile the click selects once the player answers Spend.
 */
export function spendAskOf(state: GameState, orders: readonly Order[], selectTileId?: string): PendingSpend | undefined {
  const [order] = orders;
  if (!order || !validateOrder(state, order).ok) return undefined;
  const question = spendQuestion(state, order);
  return question ? { ...question, order, selectTileId } : undefined;
}

/**
 * Sends one order from Tile Info or Construction Options (submitAndSay), or, for one of $1,000 or more the engine would
 * accept, asks first: the ConfirmSpend dialog sends it on Spend (FR-383). `selectTileId`: Tile Info's tile, where an
 * accepted job (or Spend) ends the civilian selection, as after a job ordered by a click (FR-384, FR-449), and the next
 * waiting civilian is selected (FR-1414).
 */
export function submitOrAsk(order: Order, selectTileId?: string): void {
  const { game, askSpend } = useGameStore.getState();
  const ask = spendAskOf(game, [order], selectTileId);
  if (ask) askSpend(ask);
  else if (submitAndSay(order).ok) goOnAfterCivilianOrder(selectTileId);
}

/**
 * FR-776 (owner 2026-12-02: "with a 'choose on map' option show an 'attack' or 'March' or 'by rail' mouse icon"): while
 * regiments are selected, every tile of a province they may go to shows the way a click sends them (moveKindTo: on foot,
 * by rail, by sea, or an attack). FR-1141: a province they could go to but the game refuses now (none ticked, the rail
 * allowance spent, the engine's refusal) and another country's province they do not border are `blocked`, with the
 * reason; their own province and the rest keep the plain cursor (a click there drops the selection).
 */
export function armyCursors(state: GameState, nationId: string, selection: { provinceId: string; regimentIds: readonly string[] }): ReadonlyMap<string, CursorAction> {
  const byProvince = new Map<string, CursorAction>();
  const cursors = new Map<string, CursorAction>();
  const regimentIds = selectedRegimentIds(state, nationId, selection);
  for (const tile of state.map.tiles.flat()) {
    if (!tile.provinceId) continue;
    if (!byProvince.has(tile.provinceId)) byProvince.set(tile.provinceId, armyCursorTo(state, nationId, selection, regimentIds, tile.provinceId));
    const cursor = byProvince.get(tile.provinceId);
    if (cursor) cursors.set(tile.id, cursor);
  }
  return cursors;
}

/** FR-1141: the cursor of a click on `toProvinceId` for the selected regiments (also each province's on the tactical map, FR-1206). */
export function armyCursorTo(state: GameState, nationId: string, selection: { provinceId: string; regimentIds: readonly string[] }, regimentIds: readonly string[], toProvinceId: string): CursorAction {
  const choice = moveChoice(state, nationId, selection.provinceId, regimentIds, toProvinceId);
  if (choice) {
    // An attack opens the Attack screen only with regiments ticked (attackPlanAt)
    if (choice.kind === "attack") return attackPlanAt(state, nationId, selection, toProvinceId) ? { type: "army", kind: "attack" } : { type: "blocked", reason: choice.control.refusal ?? ARMY_REASON.tickToAttack };
    return choice.control.refusal ? { type: "blocked", reason: choice.control.refusal } : { type: "army", kind: choice.kind };
  }
  const reason = notNextToText(state, nationId, selection, toProvinceId) ?? notAtWarText(state, nationId, selection, toProvinceId);
  return reason ? { type: "blocked", reason } : null;
}

/**
 * FR-892, FR-1142: with our squadron `fleetId` selected, every tile whose click gives it an Order the engine takes shows
 * the sea way's mark (the ship), or (FR-1212) off the coast it holds the mission's own mark and name; water names the coast it sails to (FR-1611); every other tile is `blocked`: the land away from the coast (no coast
 * there), and a coast the engine refuses (other waters, out of reach, already bound there), each with its reason.
 */
export function fleetCursors(state: GameState, fleetId: string): ReadonlyMap<string, CursorAction> {
  const fleet = state.fleets.find((f) => f.id === fleetId);
  const cursors = new Map<string, CursorAction>();
  if (!fleet) return cursors;
  // One Order per coast and mission, on land or water: validated once, not per tile
  const judged = new Map<string, CursorAction>();
  const noCoast: CursorAction = { type: "blocked", reason: NO_COAST_TEXT };
  for (const tile of state.map.tiles.flat()) {
    const order = fleetClickOrder(state, fleet, tile);
    if (!order) {
      cursors.set(tile.id, noCoast);
      continue;
    }
    const water = isOcean(tile);
    const key = `${order.mission}:${order.provinceId}:${water}`;
    if (!judged.has(key)) {
      const result = validateOrder(state, order);
      // FR-1212: a mission its own mark and name; a move the sea way's mark (FR-892)
      const mission = order.mission === "patrol" || order.mission === "blockade" || order.mission === "station" ? order.mission : undefined;
      const ok: CursorAction = mission && order.provinceId ? { type: "fleet", mission, hint: missionHint(state, mission, order.provinceId) } : { type: "army", kind: "sea", ...(water && order.provinceId && { hint: sailHint(state, order.provinceId) }) };
      judged.set(key, result.ok ? ok : { type: "blocked", reason: fleetRefusalText(state, fleet, order, result) });
    }
    cursors.set(tile.id, judged.get(key)!);
  }
  return cursors;
}

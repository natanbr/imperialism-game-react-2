import { refinesOil } from "../industry/productionPlan";
// Army orders (FR-200, FR-205, FR-207, FR-216): recruiting is paid when ordered (like `setProduction`); a march, an
// attack or an older game's disband stores an army intent (FR-152) that the turn resolves (FR-206, FR-216, FR-207); a
// disband given `atOnce` takes effect as it is applied (FR-1662). A regiment has at
// most one army intent: a later march, attack or disband for it replaces the earlier one. Validation reads the state;
// apply returns a new one.
import type { GameState } from "@/types/GameState";
import { canAfford } from "../credit/account";
import type { Nation } from "@/types/Nation";
import type { NationId, ProvinceId, RegimentId } from "@/types/Common";
import type { ArmyIntent } from "@/types/Intent";
import { GoodsType, MaterialType, ResourceType } from "@/types/Resource";
import { isMilitia, isRegimentType, recruitableFor, REGIMENTS, upgradeOf } from "@/definisions/regiments";
import { capitalProvinceOf, findRegiment, freeWorkersOf, isArmyIntent, recruitingOf, reinforceable, removeRegiments, withRecruiting, withUpgrade } from "../army/armies";
import { warActive } from "../diplomacy/queries";
import { validateRailDeployment } from "../army/railDeployment";
import { validateSeaDeployment } from "../navy/seaArmy";
import { adjacentProvinces, provinceById } from "../world/provinces";
import { addIntent } from "../turn/intents";
import type {
  OrdinaryRejectReason,
  ArmyOrder,
  CancelArmyMoveOrder,
  CancelDisbandOrder,
  DisbandRegimentsOrder,
  MoveArmyOrder,
  SetRecruitmentOrder,
  SetUpgradeOrder,
  MoveGeneralOrder,
  SetStanceOrder,
  ValidationResult,
} from "./Order";

const OK: ValidationResult = { ok: true };
const reject = (reason: OrdinaryRejectReason): ValidationResult => ({ ok: false, reason });
const isWholeNumber = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n);
type Stock = Record<string, number>;

export function validateArmyOrder(state: GameState, nation: Nation, order: ArmyOrder): ValidationResult {
  switch (order.kind) {
    case "setRecruitment":
      return validateRecruitment(state, nation, order);
    case "setUpgrade":
      return validateUpgrade(state, nation, order);
    case "moveGeneral":
      return validateMoveGeneral(state, nation, order);
    case "setStance":
      return validateStance(state, order);
    case "moveArmy":
      return validateMove(state, order);
    case "cancelArmyMove":
      return validateCancel(state, order);
    case "disbandRegiments":
      return validateDisband(state, order);
    case "cancelDisband":
      return validateCancel(state, order);
  }
}

// --- recruiting (FR-200) -------------------------------------------------------------------

function validateRecruitment(state: GameState, nation: Nation, order: SetRecruitmentOrder): ValidationResult {
  if (state.provinces.length === 0) return reject("invalid-target");
  // FR-709: each category's best type the nation's technologies unlock
  if (!isRegimentType(order.regiment) || !recruitableFor(nation.technologies).includes(order.regiment)) return reject("invalid-target");
  // FR-200: recruits join in the capital province (FR-201), so none is ordered while another country holds it
  if (capitalProvinceOf(state, nation.id)?.ownerId !== nation.id) return reject("invalid-target");
  const { count } = order;
  if (!isWholeNumber(count) || count < 0) return reject("invalid-amount");
  const more = count - recruitingOf(nation, order.regiment);
  if (more <= 0) return OK; // lowering gives everything back
  const def = REGIMENTS[order.regiment];
  const funds = canAfford(nation, more * def.cash);
  if (!funds.ok) return funds;
  const stock = nation.warehouse as Stock;
  if (
    (stock[GoodsType.Armaments] ?? 0) < more * def.stats.armamentsCost ||
    (stock[ResourceType.Horses] ?? 0) < more * def.horses ||
    (stock[MaterialType.Fuel] ?? 0) < more * (def.fuel ?? 0) // FR-861
  ) {
    return reject("insufficient-resources");
  }
  return def.worker && freeWorkersOf(nation, def.worker, refinesOil(state)) >= more ? OK : reject("insufficient-labour");
}

/** Pays the difference to this turn's count now, or gives it back (FR-200). */
function applyRecruitment(state: GameState, order: SetRecruitmentOrder): GameState {
  return { ...state, nations: state.nations.map((nation) => (nation.id === order.nationId ? withRecruiting(nation, order.regiment, order.count) : nation)) };
}

// --- upgrades (FR-710) -----------------------------------------------------------------------

/**
 * The regiment is the nation's and not militia (militia upgrade free, FR-711). Ordering: its category has a newer type
 * the nation's technologies unlock, it is not ordered already, and the nation has the new type's cash and armaments.
 * Withdrawing: it is ordered.
 */
function validateUpgrade(state: GameState, nation: Nation, order: SetUpgradeOrder): ValidationResult {
  const found = findRegiment(state, order.regimentId);
  if (!found) return reject("invalid-target");
  if (found.army.ownerId !== nation.id) return reject("not-owner");
  if (isMilitia(found.regiment.type)) return reject("invalid-target");
  const ordered = nation.upgrading?.[order.regimentId] !== undefined;
  if (!order.upgrade) return ordered ? OK : reject("invalid-target");
  if (ordered) return reject("already-in-place");
  // a regiment ordered to disband pays for no upgrade
  if (state.intents.some((i) => isArmyIntent(i) && i.kind === "disband" && i.regimentIds.includes(order.regimentId))) return reject("invalid-target");
  const target = upgradeOf(found.regiment.type, nation.technologies);
  if (!target) return reject("not-available");
  const def = REGIMENTS[target];
  const funds = canAfford(nation, def.cash);
  if (!funds.ok) return funds;
  const stock = nation.warehouse as Stock;
  // FR-861: an era-3 type's Fuel too
  return (stock[GoodsType.Armaments] ?? 0) >= def.stats.armamentsCost && (stock[MaterialType.Fuel] ?? 0) >= (def.fuel ?? 0)
    ? OK
    : reject("insufficient-resources");
}

/** FR-715: one of our Generals, to another province we hold. */
function validateMoveGeneral(state: GameState, nation: Nation, order: MoveGeneralOrder): ValidationResult {
  const general = nation.generals?.find((g) => g.id === order.generalId);
  if (!general) return reject(state.nations.some((n) => n.generals?.some((g) => g.id === order.generalId)) ? "not-owner" : "invalid-target");
  if (provinceById(state, order.provinceId)?.ownerId !== nation.id) return reject("invalid-target");
  return general.provinceId === order.provinceId ? reject("already-in-place") : OK;
}

function applyUpgrade(state: GameState, order: SetUpgradeOrder): GameState {
  return {
    ...state,
    nations: state.nations.map((nation) => {
      if (nation.id !== order.nationId) return nation;
      const type = findRegiment(state, order.regimentId)!.regiment.type;
      return withUpgrade(nation, order.regimentId, order.upgrade ? upgradeOf(type, nation.technologies) : undefined);
    }),
  };
}

// --- marches and disbands (FR-205, FR-207) ------------------------------------------------------

/** At least one regiment, none named twice. */
function checkList(ids: unknown): ValidationResult {
  if (!Array.isArray(ids) || ids.length === 0) return reject("invalid-amount");
  return new Set(ids).size === ids.length ? OK : reject("invalid-amount");
}

/**
 * Each regiment is the nation's, in its army in the province, and not militia (Imp1: militia cannot move); for a march
 * or a disband, not on guard either (FR-717: it is made active first).
 */
function checkOwnRegiments(state: GameState, nationId: NationId, provinceId: ProvinceId, ids: readonly RegimentId[], guards = false): ValidationResult {
  if (!provinceById(state, provinceId)) return reject("invalid-target");
  for (const id of ids) {
    const found = findRegiment(state, id);
    if (!found) return reject("invalid-target");
    if (found.army.ownerId !== nationId) return reject("not-owner");
    if (found.army.provinceId !== provinceId || isMilitia(found.regiment.type)) return reject("invalid-target");
    if (!guards && found.regiment.stance === "defend") return reject("invalid-target");
  }
  return OK;
}

/** FR-717: our regiments (not militia) in the province; set to defend only while no march, attack or disband names them. */
function validateStance(state: GameState, order: SetStanceOrder): ValidationResult {
  if (order.stance !== "active" && order.stance !== "defend") return reject("invalid-target");
  const list = checkList(order.regimentIds);
  if (!list.ok) return list;
  const own = checkOwnRegiments(state, order.nationId, order.provinceId, order.regimentIds, true);
  if (!own.ok) return own;
  if (order.stance === "defend" && order.regimentIds.some((id) => state.intents.some((i) => isArmyIntent(i) && i.regimentIds.includes(id)))) {
    return reject("invalid-target");
  }
  return OK;
}

/** FR-717: the stance on each named regiment; "active" removes the field, so an active regiment is as before FR-717. */
function applyStance(state: GameState, order: SetStanceOrder): GameState {
  const ids = new Set(order.regimentIds);
  return {
    ...state,
    armies: state.armies.map((army) =>
      army.ownerId !== order.nationId || army.provinceId !== order.provinceId ? army : {
        ...army,
        regiments: army.regiments.map((r) => {
          if (!ids.has(r.id)) return r;
          if (order.stance === "defend") return { ...r, stance: "defend" as const };
          const { stance: _dropped, ...active } = r;
          void _dropped;
          return active;
        }),
      }),
  };
}

function validateMove(state: GameState, order: MoveArmyOrder): ValidationResult {
  const list = checkList(order.regimentIds);
  if (!list.ok) return list;
  const own = checkOwnRegiments(state, order.nationId, order.fromProvinceId, order.regimentIds);
  if (!own.ok) return own;
  const to = provinceById(state, order.toProvinceId);
  if (!to) return reject("invalid-target");
  if (order.via === "sea") return validateSeaDeployment(state, order);
  if (order.via === "rail") return validateRailDeployment(state, order);
  if (order.via !== undefined) return reject("invalid-target");
  if (!adjacentProvinces(state, order.fromProvinceId).some((p) => p.id === to.id)) return reject("not-adjacent");
  // FR-1192: into a province of our colony as into our own
  if (reinforceable(state, order.nationId, to.id)) return OK;
  // FR-205, FR-216: into another country's province only with a war active this turn (FR-167); that move is an attack
  return warActive(state, order.nationId, to.ownerId) ? OK : reject("not-at-war");
}

/** The intent kinds each cancel order takes back: a march or an attack (FR-205, FR-216), a disband (FR-207). */
const CANCELS: Record<"cancelArmyMove" | "cancelDisband", readonly ArmyIntent["kind"][]> = {
  cancelArmyMove: ["army-move", "attack"],
  cancelDisband: ["disband"],
};

/** `cancelArmyMove` (FR-205) and `cancelDisband` (FR-207): each regiment is the nation's and has an intent of that kind this turn. */
function validateCancel(state: GameState, order: CancelArmyMoveOrder | CancelDisbandOrder): ValidationResult {
  const list = checkList(order.regimentIds);
  if (!list.ok) return list;
  const kinds = CANCELS[order.kind];
  for (const id of order.regimentIds) {
    const found = findRegiment(state, id);
    if (!found) return reject("invalid-target");
    if (found.army.ownerId !== order.nationId) return reject("not-owner");
    if (!state.intents.some((i) => isArmyIntent(i) && kinds.includes(i.kind) && i.nationId === order.nationId && i.regimentIds.includes(id))) {
      return reject("invalid-target");
    }
  }
  return OK;
}

function validateDisband(state: GameState, order: DisbandRegimentsOrder): ValidationResult {
  const list = checkList(order.regimentIds);
  if (!list.ok) return list;
  return checkOwnRegiments(state, order.nationId, order.provinceId, order.regimentIds);
}

/**
 * This turn's army intents of the nation without these regiments (only the intents of `kinds` when given); an intent
 * left without regiments is dropped. The same state when none names them.
 */
function withoutRegiments(state: GameState, nationId: NationId, ids: readonly RegimentId[], kinds?: readonly ArmyIntent["kind"][]): GameState {
  const drop = new Set(ids);
  const touches = (i: GameState["intents"][number]): i is ArmyIntent =>
    isArmyIntent(i) && i.nationId === nationId && (kinds === undefined || kinds.includes(i.kind)) && i.regimentIds.some((id) => drop.has(id));
  if (!state.intents.some(touches)) return state;
  const intents = state.intents.flatMap((i) => {
    if (!touches(i)) return [i];
    const left = i.regimentIds.filter((id) => !drop.has(id));
    return left.length > 0 ? [{ ...i, regimentIds: left }] : [];
  });
  return { ...state, intents };
}

/** FR-1662: the regiments leave now, what an upgrade ordered for them took given back (FR-710, as for one lost in the turn). */
function disbandedNow(state: GameState, nationId: NationId, ids: readonly RegimentId[]): GameState {
  const nations = state.nations.map((n) =>
    n.id !== nationId || !ids.some((id) => n.upgrading?.[id]) ? n : ids.reduce((acc, id) => (acc.upgrading?.[id] ? withUpgrade(acc, id, undefined) : acc), n));
  return removeRegiments({ ...state, nations }, new Set(ids));
}

export function applyArmyOrder(state: GameState, order: ArmyOrder): GameState {
  switch (order.kind) {
    case "setRecruitment":
      return applyRecruitment(state, order);
    case "setUpgrade":
      return applyUpgrade(state, order);
    case "moveGeneral":
      return {
        ...state,
        nations: state.nations.map((n) => (n.id !== order.nationId ? n
          : { ...n, generals: n.generals!.map((g) => (g.id === order.generalId ? { ...g, provinceId: order.provinceId } : g)) })),
      };
    case "setStance":
      return applyStance(state, order);
    case "moveArmy": {
      const { nationId, fromProvinceId, toProvinceId, regimentIds } = order;
      const cleared = withoutRegiments(state, nationId, regimentIds);
      // FR-216: into another country's province (validated: at war with it) the move is an attack on its owner
      const owner = provinceById(state, toProvinceId)!.ownerId;
      // FR-1192: a march into our colony's province is a move, not an attack
      return reinforceable(state, nationId, toProvinceId)
        ? addIntent(cleared, { kind: "army-move", nationId, fromProvinceId, toProvinceId, regimentIds: [...regimentIds], ...(order.via && { via: order.via }) })
        : addIntent(cleared, { kind: "attack", nationId, targetId: owner, fromProvinceId, toProvinceId, regimentIds: [...regimentIds], ...(order.via === "sea" && { via: "sea" }) });
    }
    case "cancelArmyMove":
      return withoutRegiments(state, order.nationId, order.regimentIds, CANCELS.cancelArmyMove);
    case "disbandRegiments": {
      const { nationId, provinceId, regimentIds } = order;
      const cleared = withoutRegiments(state, nationId, regimentIds);
      if (order.atOnce) return disbandedNow(cleared, nationId, regimentIds);
      return addIntent(cleared, { kind: "disband", nationId, provinceId, regimentIds: [...regimentIds] });
    }
    case "cancelDisband":
      return withoutRegiments(state, order.nationId, order.regimentIds, CANCELS.cancelDisband);
  }
}

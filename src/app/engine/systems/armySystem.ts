// The army steps of End Turn outside the combat phase (M8): right after the trade phase the ordered disbands (FR-207)
// and then the upkeep (FR-202); after the combat phase the regiments recruited this turn join (FR-201). The marches and
// the healing are the combat phase's (combatSystem.ts). A world without armies (two-islands) passes unchanged.
import type { GameState } from "@/types/GameState";
import type { RegimentId } from "@/types/Common";
import type { DisbandIntent } from "@/types/Intent";
import { bestTypeOf, isMilitia, REGIMENT_TYPES, REGIMENTS, UPKEEP_PER_ARMS } from "@/definisions/regiments";
import type { RegimentType } from "@/types/Unit";
import {
  capitalProvinceOf,
  findRegiment,
  ordinal,
  raiseRegiments,
  recruitingOf,
  regimentsOf,
  removeRegiments,
  serialOf,
  upkeepOf,
  withRecruiting,
  withUpgrade,
} from "../army/armies";
import { byIntentOrder, intentOrder } from "../turn/intents";
import { hasOpenCredit } from "../credit/account";
import type { TurnContext, TurnSystem } from "../turn/context";

/**
 * FR-207: the regiments of this turn's disband intents leave, with no cash, armaments or worker back; one
 * `regiments-disbanded` (reason "order") per nation, nations in `intentOrder`. Checked again: a regiment no longer in the
 * nation's army in the province named is skipped.
 */
export const disbandSystem: TurnSystem = (state: GameState, ctx: TurnContext): GameState => {
  const disbands = byIntentOrder(state, ctx.turn, state.intents.filter((i): i is DisbandIntent => i.kind === "disband"));
  if (disbands.length === 0) return state;
  const gone = new Set<RegimentId>();
  const counts = new Map<string, number>();
  for (const intent of disbands) {
    for (const id of intent.regimentIds) {
      const found = findRegiment(state, id);
      if (!found || gone.has(id) || found.army.ownerId !== intent.nationId || found.army.provinceId !== intent.provinceId) continue;
      if (isMilitia(found.regiment.type)) continue;
      gone.add(id);
      counts.set(intent.nationId, (counts.get(intent.nationId) ?? 0) + 1);
    }
  }
  for (const nationId of intentOrder(state, ctx.turn)) {
    const count = counts.get(nationId) ?? 0;
    if (count > 0) ctx.emit({ type: "regiments-disbanded", nationId, reason: "order", count });
  }
  return removeRegiments(state, gone);
};

/**
 * FR-202: each Great Power pays $25 x the ARMS of its non-militia regiments and gets `army-upkeep` (none at $0). When
 * a cash-only nation cannot pay, its newest regiments (highest id) disband until it can. An authorized line pays in full.
 */
export const upkeepSystem: TurnSystem = (state: GameState, ctx: TurnContext): GameState => {
  let s = state;
  for (const nation of state.nations) {
    let amount = upkeepOf(s, nation.id);
    if (amount === 0) continue;
    if (nation.treasury < amount && !hasOpenCredit(nation)) {
      const newestFirst = regimentsOf(s, nation.id)
        .filter((r) => !isMilitia(r.type))
        .sort((a, b) => serialOf(b.id) - serialOf(a.id));
      const gone = new Set<RegimentId>();
      for (const regiment of newestFirst) {
        if (nation.treasury >= amount) break;
        gone.add(regiment.id);
        amount -= UPKEEP_PER_ARMS * REGIMENTS[regiment.type].stats.armamentsCost;
      }
      s = removeRegiments(s, gone);
      ctx.emit({ type: "regiments-disbanded", nationId: nation.id, reason: "no-pay", count: gone.size });
    }
    if (amount <= 0) continue;
    const paid = amount;
    s = { ...s, nations: s.nations.map((n) => (n.id === nation.id ? { ...n, treasury: n.treasury - paid } : n)) };
    ctx.emit({ type: "army-upkeep", nationId: nation.id, amount: paid });
  }
  return s;
};

/**
 * FR-201: after the combat phase each nation's recruits of this turn join its army in its capital province at health 100,
 * one `regiments-recruited` per type (types in the Imp1 table's order, nations in founding order, so the new ids do not
 * depend on the order of `state.nations`); the order is then cleared. The workers left the workforce when ordered and
 * never come back. A nation that no longer holds its capital province (M9: taken in this turn's combat) raises none: its
 * cash, armaments, horses and workers come back, with one `recruits-refunded` per type (review R4, E4).
 */
export const recruitSystem: TurnSystem = (state: GameState, ctx: TurnContext): GameState => {
  if (!state.nations.some((n) => n.recruiting !== undefined)) return state;
  let s = state;
  for (const nation of [...state.nations].sort((a, b) => a.colorSlot - b.colorSlot)) {
    const capital = capitalProvinceOf(s, nation.id);
    const home = capital?.ownerId === nation.id ? capital : undefined;
    for (const type of REGIMENT_TYPES) {
      const count = recruitingOf(nation, type);
      if (count <= 0) continue;
      if (home) {
        s = raiseRegiments(s, nation.id, home.id, type, count);
        ctx.emit({ type: "regiments-recruited", nationId: nation.id, regiment: type, count });
      } else {
        s = { ...s, nations: s.nations.map((n) => (n.id === nation.id ? withRecruiting(n, type, 0) : n)) };
        ctx.emit({ type: "recruits-refunded", nationId: nation.id, regiment: type, count });
      }
    }
  }
  return {
    ...s,
    nations: s.nations.map((n) => {
      if (n.recruiting === undefined) return n;
      const cleared = { ...n };
      delete cleared.recruiting;
      return cleared;
    }),
  };
};

/** FR-710, FR-711: the regiment as its new type, named with the owner's next ordinal of that type ("1st Rifle Infantry"). */
function renamed(state: GameState, ownerId: string, regimentId: RegimentId, to: RegimentType): GameState {
  const byOwner = state.regimentsRaised?.[ownerId] ?? {};
  const next = (byOwner[to] ?? 0) + 1;
  const regimentsRaised = { ...(state.regimentsRaised ?? {}), [ownerId]: { ...byOwner, [to]: next } };
  const armies = state.armies.map((army) => army.ownerId !== ownerId || !army.regiments.some((r) => r.id === regimentId) ? army : {
    ...army, regiments: army.regiments.map((r) => (r.id === regimentId ? { ...r, type: to, name: `${ordinal(next)} ${REGIMENTS[to].name}` } : r)),
  });
  return { ...state, armies, regimentsRaised };
}

/**
 * FR-710, FR-711 (rules 08 sections 1 and 2): after the new regiments join, each nation (founding order) gets its paid
 * upgrades, in regiment id order: a regiment still its own takes its new type (health and medals kept); one lost this
 * turn gives the cash and armaments back (`upgrade-refunded`). Then its militia of an older type than its technologies
 * unlock become the newer militia for free. One `regiments-upgraded` per old and new type.
 */
export const upgradeSystem: TurnSystem = (state: GameState, ctx: TurnContext): GameState => {
  const militiaFor = (techs: readonly string[] | undefined) => bestTypeOf(REGIMENTS.minutemen.category, techs ?? []);
  if (!state.nations.some((n) => n.upgrading !== undefined || militiaFor(n.technologies) !== "minutemen")) return state;
  let s = state;
  for (const nation of [...state.nations].sort((a, b) => a.colorSlot - b.colorSlot)) {
    const counts = new Map<string, number>();
    const count = (from: RegimentType, to: RegimentType) => counts.set(`${from}>${to}`, (counts.get(`${from}>${to}`) ?? 0) + 1);
    const ordered = Object.entries(nation.upgrading ?? {}).sort(([a], [b]) => serialOf(a) - serialOf(b));
    for (const [id, to] of ordered) {
      const found = findRegiment(s, id);
      if (found && found.army.ownerId === nation.id) {
        count(found.regiment.type, to);
        s = renamed(s, nation.id, id, to);
      } else {
        s = { ...s, nations: s.nations.map((n) => (n.id === nation.id ? withUpgrade(n, id, undefined) : n)) };
        ctx.emit({ type: "upgrade-refunded", nationId: nation.id, regiment: to });
      }
    }
    const militia = militiaFor(nation.technologies);
    for (const r of s.armies.filter((a) => a.ownerId === nation.id).flatMap((a) => a.regiments)) {
      if (!isMilitia(r.type) || r.type === militia || REGIMENTS[r.type].era >= REGIMENTS[militia].era) continue;
      count(r.type, militia);
      s = renamed(s, nation.id, r.id, militia);
    }
    for (const [key, n] of counts) {
      const [from, to] = key.split(">") as [RegimentType, RegimentType];
      ctx.emit({ type: "regiments-upgraded", nationId: nation.id, from, to, count: n });
    }
  }
  return {
    ...s,
    nations: s.nations.map((n) => {
      if (n.upgrading === undefined) return n;
      const cleared = { ...n };
      delete cleared.upgrading;
      return cleared;
    }),
  };
};

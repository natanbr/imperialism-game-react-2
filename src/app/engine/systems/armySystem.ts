// The army steps of End Turn outside the combat phase (M8): right after the trade phase the ordered disbands (FR-207)
// and then the upkeep (FR-202); after the combat phase the regiments recruited this turn join (FR-201). The marches and
// the healing are the combat phase's (combatSystem.ts). A world without armies (two-islands) passes unchanged.
import { settlementRevision, settlesUnder, type GameState } from "@/types/GameState";
import type { Nation } from "@/types/Nation";
import { GENERALS } from "@/definisions/combatRules";
import { provinceById } from "../world/provinces";
import type { RegimentId } from "@/types/Common";
import type { DisbandIntent } from "@/types/Intent";
import { bestTypeOf, isMilitia, REGIMENT_TYPES, REGIMENTS, START_FORCES, UPKEEP_PER_ARMS } from "@/definisions/regiments";
import type { RegimentType } from "@/types/Unit";
import {
  armiesOf,
  capitalProvinceOf,
  findRegiment,
  forceSize,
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
import { ORIGINAL_START_KIT } from "../world/originalStartKit";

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
  // A turn replayed under an older revision converted no militia (FR-641); none bought a paid upgrade either
  const free = settlesUnder(ctx.rulesRevision, "medals");
  const militiaFor = (techs: readonly string[] | undefined) => (free ? bestTypeOf(REGIMENTS.minutemen.category, techs ?? []) : "minutemen");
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

/**
 * FR-714 (rules 08 section 3): after the upgrades, each Great Power (founding order) keeps its Generals in provinces it
 * holds: one whose province fell goes to the capital province (`general-withdrawn`), or is lost without one. Then it
 * earns a General for each `GENERALS.armsThresholds` entry its Force Size (all armies, non-militia ARMS) first reaches,
 * placed in the capital province (`general-awarded`). Province maps only; a turn replayed under an older revision has
 * none (FR-641).
 */
export const generalSystem: TurnSystem = (state: GameState, ctx: TurnContext): GameState => {
  if (settlementRevision(state) === "m18d" || !settlesUnder(ctx.rulesRevision, "medals")) return state;
  const updated = new Map<string, Nation>();
  for (const nation of [...state.nations].sort((a, b) => a.colorSlot - b.colorSlot)) {
    const capital = capitalProvinceOf(state, nation.id);
    const holds = (provinceId: string) => provinceById(state, provinceId)?.ownerId === nation.id;
    let generals = nation.generals ?? [];
    let changed = false;
    if (generals.some((g) => !holds(g.provinceId))) {
      changed = true;
      generals = generals.flatMap((g) => {
        if (holds(g.provinceId)) return [g];
        const home = capital && holds(capital.id) ? capital.id : undefined;
        ctx.emit({ type: "general-withdrawn", nationId: nation.id, name: g.name, ...(home && { provinceId: home }) });
        return home ? [{ ...g, provinceId: home }] : [];
      });
    }
    let awarded = nation.generalsAwarded ?? 0;
    const arms = armiesOf(state, nation.id).reduce((sum, a) => sum + forceSize(a), 0);
    while (awarded < GENERALS.armsThresholds.length && arms >= GENERALS.armsThresholds[awarded] && capital && holds(capital.id)) {
      awarded += 1;
      changed = true;
      const general = { id: `general-${nation.id}-${awarded}`, name: `${ordinal(awarded)} General`, provinceId: capital.id };
      generals = [...generals, general];
      ctx.emit({ type: "general-awarded", nationId: nation.id, generalId: general.id, name: general.name, provinceId: capital.id });
    }
    if (!changed) continue;
    const next: Nation = { ...nation, generalsAwarded: awarded, generals };
    if (!generals.length) delete next.generals;
    if (!awarded) delete next.generalsAwarded;
    updated.set(nation.id, next);
  }
  return updated.size ? { ...state, nations: state.nations.map((n) => updated.get(n.id) ?? n) } : state;
};

/**
 * FR-1191 (rules 08 §2: militia "destroyed or after a conquest they regrow over years"; OC-16). The rate is not in the
 * rules: one regiment a province every `everyTurns` turns (two years) is inferred `[?]`, up to the owner's start quota
 * (FR-203: a Great Power's province 4, a minor's 3). T4 (FR-1290, BACKLOG T-058): in a game begun with the original's
 * start kit (`originalStartKit`) a Great Power's quota is the kit's 3 (`kitGreatPowerQuota`), the original's own.
 */
export const MILITIA_REGROWTH = {
  everyTurns: 8,
  greatPowerQuota: START_FORCES.militiaPerGreatPowerProvince,
  kitGreatPowerQuota: ORIGINAL_START_KIT.militiaPerGreatPowerProvince,
  minorQuota: START_FORCES.militiaPerMinorProvince,
} as const;

/**
 * FR-1191: on a turn divisible by `MILITIA_REGROWTH.everyTurns`, after the Generals step, each province whose owner has
 * fewer militia there than its quota gains one, of the owner's best militia type (FR-711; a minor's Minutemen), at full
 * health; one `militia-regrown` per owner, owners in the order their first province comes. Only in a game begun with
 * the marker `militiaRegrowth` (FR-1199; New game passes it since T1, FR-1270, BACKLOG T-058), on province maps from rules "j10"
 * (FR-1198), so a turn replayed under an older revision raises none.
 */
export const militiaSystem: TurnSystem = (state: GameState, ctx: TurnContext): GameState => {
  if (!state.militiaRegrowth || settlementRevision(state) === "m18d" || !settlesUnder(ctx.rulesRevision, "j10")) return state;
  if (ctx.turn % MILITIA_REGROWTH.everyTurns !== 0) return state;
  let s = state;
  const grown = new Map<string, string[]>();
  for (const province of state.provinces) {
    const owner = province.ownerId;
    const nation = state.nations.find((n) => n.id === owner);
    // FR-1290: a kit game's Great Power refills to the kit's 3; a game begun without the kit (every older save) to 4
    const quota = !nation ? MILITIA_REGROWTH.minorQuota : state.originalStartKit ? MILITIA_REGROWTH.kitGreatPowerQuota : MILITIA_REGROWTH.greatPowerQuota;
    const army = state.armies.find((a) => a.ownerId === owner && a.provinceId === province.id);
    const militia = army?.regiments.filter((r) => isMilitia(r.type)).length ?? 0;
    if (militia >= quota) continue;
    const type = bestTypeOf(REGIMENTS.minutemen.category, nation?.technologies ?? []);
    s = raiseRegiments(s, owner, province.id, type, 1);
    grown.set(owner, [...(grown.get(owner) ?? []), province.id]);
  }
  for (const [nationId, provinceIds] of grown) ctx.emit({ type: "militia-regrown", nationId, provinceIds, count: provinceIds.length });
  return s;
};

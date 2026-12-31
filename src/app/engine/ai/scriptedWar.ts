// The scripted war (M9; rules remake, decision card Q35). FR-228, at war: (a) the capital province keeps its 4 arms
// (FR-213), (b) the other regiments march one province a turn toward the nation's province that borders the strongest
// enemy force, (c) they attack a bordering enemy province when the estimate (FR-226) is 1.5 or more, a province lost in
// this war first, then the lowest id; (d) peace: FR-174's answers, FR-408's offers (diplomacy.ts). FR-274, at peace:
// from turn 10 it picks the bordering minor with the lowest defence, recruits until its field army is twice that
// defence, declares war (one war at a time) and marches. M13: from turn 20, with no minor left to take, the other Great
// Power (FR-488, card Q114 (b)), for one province and never its capital (FR-489, card Q115 (a)); its army gathers at the
// front first, in sight, and declares at more than twice the defence (FR-538). On a world without provinces it orders nothing.
import { canReachWar } from "../navy/seaArmy";
import type { CountryId, NationId, ProvinceId, RegimentId } from "@/types/Common";
import type { GameState } from "@/types/GameState";
import type { Nation } from "@/types/Nation";
import type { Province } from "@/types/Province";
import type { Regiment } from "@/types/Army";
import type { RegimentType } from "@/types/Unit";
import type { AttackIntent } from "@/types/Intent";
import { bestTypeOf, isMilitia, REGIMENTS } from "@/definisions/regiments";
import { SCRIPTED_WAR } from "@/definisions/combatRules";
import { computerSettings } from "./computerSettings";
import { armiesOf, armyAt, capitalProvinceOf, holds, strength, strengthIn, upkeepOf } from "../army/armies";
import { battleEstimate, defenceOf } from "../army/combat";
import { warActive, warBetween } from "../diplomacy/queries";
import { pairKey } from "../diplomacy/relations";
import { warAimHeld, warAimProvince, warOfChoice } from "../diplomacy/scriptedAnswers";
import { nationById } from "../orders/queries";
import { healthyWorkers } from "../industry/labour";
import { MaterialType, ResourceType } from "@/types/Resource";
import type { Order } from "../orders/Order";
import { adjacentProvinces, provincesOf } from "../world/provinces";

type Propose = (order: Order) => boolean;

const compareIds = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/**
 * FR-228 (a), FR-213: the regiments that stay in the capital province: its non-militia regiments, oldest first, until
 * their ARMS reach 4 (the start army: 1st and 2nd Regulars and 1st Artillery). Empty without the capital province.
 * FR-1019: those on guard there (`stance` "defend", FR-717) first, so a guard is never counted in the field army.
 */
export function capitalKeep(state: GameState, nationId: NationId): Set<RegimentId> {
  const keep = new Set<RegimentId>();
  const capital = capitalProvinceOf(state, nationId);
  if (!capital || capital.ownerId !== nationId) return keep;
  let arms = 0;
  const { capitalArms } = computerSettings(state, nationId).garrison;
  const regiments = (armyAt(state, nationId, capital.id)?.regiments ?? []).filter((r) => !isMilitia(r.type));
  for (const r of [...regiments.filter(onGuard), ...regiments.filter((r) => !onGuard(r))]) {
    if (arms >= capitalArms) break;
    keep.add(r.id);
    arms += REGIMENTS[r.type].stats.armamentsCost;
  }
  return keep;
}

/** FR-717: a regiment set to defend: on guard where it stands, it neither marches nor disbands. */
const onGuard = (r: Regiment): boolean => r.stance === "defend";

/**
 * FR-1019 (D4, T-016): on a level with `garrison.guardCapital`, the regiments of the capital keep (`capitalKeep`) not
 * yet on guard are set to defend (`setStance`, FR-717): a home guard. Its regiments were never in the field army, so
 * no march or attack changes; a keep regiment lost is replaced by the next oldest, set to defend in its turn.
 */
export function planGuard(view: () => GameState, nationId: NationId, propose: Propose): void {
  const state = view();
  if (!computerSettings(state, nationId).garrison.guardCapital) return;
  const capital = capitalProvinceOf(state, nationId);
  if (!capital) return;
  const keep = capitalKeep(state, nationId);
  const regimentIds = (armyAt(state, nationId, capital.id)?.regiments ?? []).filter((r) => keep.has(r.id) && !onGuard(r)).map((r) => r.id);
  if (regimentIds.length > 0) propose({ kind: "setStance", nationId, provinceId: capital.id, regimentIds, stance: "defend" });
}

interface FieldRegiment {
  regiment: Regiment;
  provinceId: ProvinceId;
}

/**
 * The regiments beyond the capital keep in the nation's own provinces, provinces in state order, regiments by id.
 * FR-1019 (T-016): never one on guard, whose march would make the whole `moveArmy` order invalid (FR-717).
 */
function fieldRegiments(state: GameState, nationId: NationId): FieldRegiment[] {
  const keep = capitalKeep(state, nationId);
  return armiesOf(state, nationId)
    .filter((a) => holds(state, nationId, a.provinceId))
    .flatMap((a) => a.regiments.filter((r) => !isMilitia(r.type) && !keep.has(r.id) && !onGuard(r)).map((regiment) => ({ regiment, provinceId: a.provinceId })));
}

/** FR-274: the strength (FR-204) of the regiments beyond the capital keep. */
export const fieldStrength = (state: GameState, nationId: NationId): number => strength(fieldRegiments(state, nationId).map((f) => f.regiment));

/** FR-275: the nation has regiments beyond its capital keep in its own provinces (a field army). */
export const hasFieldArmy = (state: GameState, nationId: NationId): boolean => fieldRegiments(state, nationId).length > 0;

const countriesOf = (state: GameState): CountryId[] => [...state.nations.map((n) => n.id), ...state.minorNations.map((m) => m.id)];

/** The countries at war with the nation (a war recorded, active or not yet). */
const enemiesOf = (state: GameState, nationId: NationId): CountryId[] =>
  countriesOf(state).filter((id) => id !== nationId && warBetween(state, nationId, id) !== undefined);

/** The countries the nation declares war on this turn (its own orders, before End Turn records them). */
const declaredOn = (state: GameState, nationId: NationId): CountryId[] =>
  state.intents.filter((i) => i.kind === "war" && i.nationId === nationId && i.targetId !== undefined).map((i) => i.targetId!);

const isMinorTarget = (state: GameState, id: CountryId): boolean => state.minorNations.some((m) => m.id === id && m.colonyOf === undefined);
const isGreatPower = (state: GameState, id: CountryId): boolean => state.nations.some((n) => n.id === id);

/**
 * The country's provinces that border one of the nation's: what its campaign measures and attacks. A Great Power's
 * capital province is left out (FR-489: the war on it is for one province, never the capital, whose fall ends its game).
 */
function borderProvinces(state: GameState, nationId: NationId, countryId: CountryId): Province[] {
  const capital = isGreatPower(state, countryId) ? capitalProvinceOf(state, countryId)?.id : undefined;
  return provincesOf(state, countryId).filter((p) => p.id !== capital && adjacentProvinces(state, p.id).some((q) => q.ownerId === nationId));
}

/** The defence (FR-226) of the weakest of the country's provinces that border the nation; Infinity with none. */
const targetDefence = (state: GameState, nationId: NationId, countryId: CountryId): number =>
  Math.min(...borderProvinces(state, nationId, countryId).map((p) => defenceOf(state, p.id)));

/** The bordering country with the lowest defence (ties: lowest id), among the candidates. */
function weakest(state: GameState, nationId: NationId, candidates: readonly CountryId[]): CountryId | undefined {
  return candidates
    .filter((id) => borderProvinces(state, nationId, id).length > 0)
    .map((id) => ({ id, defence: targetDefence(state, nationId, id) }))
    .sort((a, b) => a.defence - b.defence || compareIds(a.id, b.id))[0]?.id;
}

/**
 * FR-488 (card Q114 (b)): a Great Power the nation may start a campaign on: from the level's `war.greatPowerFromTurn`
 * (Normal 20, FR-920), with no alliance or pact between the two and no peace between them in the last
 * `war.greatPowerPeaceTurns` turns.
 */
function greatPowerCandidate(state: GameState, nationId: NationId, otherId: NationId): boolean {
  const { greatPowerFromTurn, greatPowerPeaceTurns } = computerSettings(state, nationId).war;
  if (otherId === nationId || state.turn < greatPowerFromTurn) return false;
  const pair = state.diplomacy[pairKey(nationId, otherId)];
  if (!pair || pair.alliance || pair.pact) return false;
  return pair.peaceTurn === undefined || state.turn - pair.peaceTurn >= greatPowerPeaceTurns;
}

/**
 * FR-274, FR-488: the country the nation's campaign is against. At war: the minor (not a colony) it is at war with, while
 * it is at war with minors only; or the Great Power it declared war on, alone, until it holds a province it took from it
 * (FR-489). At war with no one, from turn 10: the bordering minor (not a colony, no pact with it, FR-542) with the lowest defence (FR-226; ties:
 * lowest id); with none, from turn 20, the bordering Great Power it may go to war with (`greatPowerCandidate`) with the
 * lowest defence, its capital province left out. Undefined on a world without provinces, before turn 10 at peace, in any
 * other war, or with no such country.
 */
export function campaignTarget(state: GameState, nationId: NationId): CountryId | undefined {
  if (state.provinces.length === 0 || !nationById(state, nationId)) return undefined;
  const enemies = enemiesOf(state, nationId);
  if (enemies.length > 0) {
    if (enemies.every((id) => state.minorNations.some((m) => m.id === id))) return enemies.filter((id) => isMinorTarget(state, id)).sort(compareIds)[0];
    const [only] = enemies;
    return enemies.length === 1 && warOfChoice(state, nationId, only) && !warAimHeld(state, nationId, only) ? only : undefined;
  }
  // FR-920: the level's `war.fromTurn` (Normal 10)
  if (state.turn < computerSettings(state, nationId).war.fromTurn) return undefined;
  // FR-542: not a minor it holds a pact with (scriptedInfluence.ts courts none on its border, but borders move)
  const minor = weakest(state, nationId, state.minorNations.filter((m) => m.colonyOf === undefined && !state.diplomacy[pairKey(nationId, m.id)]?.pact).map((m) => m.id));
  if (minor !== undefined) return minor;
  return weakest(state, nationId, state.nations.filter((n) => greatPowerCandidate(state, nationId, n.id)).map((n) => n.id));
}

/**
 * FR-274: the field army twice the target's defence (the level's `war.strengthFactor`, never below 2: FR-922); against a
 * minor the level's `war.minorStrengthFactor` (FR-989).
 */
const campaignNeed = (state: GameState, nationId: NationId, targetId: CountryId): number => {
  const { strengthFactor, minorStrengthFactor } = computerSettings(state, nationId).war;
  return (isGreatPower(state, targetId) ? strengthFactor : minorStrengthFactor) * targetDefence(state, nationId, targetId);
};

/**
 * FR-274: the campaign has a target and its field strength is below twice the target's defence. FR-538: against a Great
 * Power, at most twice: its war waits for more than twice (`planWarDeclaration`), so the recruits go on until then.
 */
function campaignShort(state: GameState, nationId: NationId): boolean {
  const target = campaignTarget(state, nationId);
  if (target === undefined) return false;
  const field = fieldStrength(state, nationId);
  const need = campaignNeed(state, nationId, target);
  return isGreatPower(state, target) ? field <= need : field < need;
}

/**
 * FR-538 (M13 review ST-01): with a Great Power the campaign's target and the campaign no longer short, the nation's
 * province that borders the target's weakest province (`targetDefence`; ties: lowest id), lowest id first. The field
 * army gathers there at peace, in sight of the other nation: what the Defense Minister's warning (FR-495, more than twice
 * the defence) reads. Undefined with a minor or no target, and while short: an army that stood at the border while it
 * recruited raised the defence the other nation had to beat, so two scripted nations never declared and kept recruiting
 * until one could not pay its regiments (FR-247's seed 2). Not exported: `planWarMoves` and `planWarDeclaration` use it.
 */
function campaignFront(state: GameState, nationId: NationId): ProvinceId | undefined {
  const target = campaignTarget(state, nationId);
  if (target === undefined || !isGreatPower(state, target) || campaignShort(state, nationId)) return undefined;
  const [weakestProvince] = borderProvinces(state, nationId, target)
    .map((p) => ({ id: p.id, defence: defenceOf(state, p.id) }))
    .sort((a, b) => a.defence - b.defence || compareIds(a.id, b.id));
  if (!weakestProvince) return undefined;
  return adjacentProvinces(state, weakestProvince.id)
    .filter((p) => p.ownerId === nationId)
    .map((p) => p.id)
    .sort(compareIds)[0];
}

/**
 * FR-986: the workers the level keeps (`war.keepRecruits`) for a campaign on a Great Power still ahead (its border may
 * open only with a minor's land taken): the nation is not at war with it, has never made peace with it (so never fought
 * it) and holds no alliance or pact with it; else 0. Measured on the app's land: without it the training during the war
 * on a minor made every trained worker an expert, and with no worker for a Cuirassier the campaign on the Great Power
 * never gathered (idle seed 8).
 */
function keptForCampaignAhead(state: GameState, nationId: NationId): number {
  const keep = computerSettings(state, nationId).war.keepRecruits;
  if (keep <= 0 || state.provinces.length === 0) return 0;
  const ahead = state.nations.some((n) => {
    const pair = n.id === nationId ? undefined : state.diplomacy[pairKey(nationId, n.id)];
    return pair !== undefined && !pair.alliance && !pair.pact && pair.peaceTurn === undefined
      && warBetween(state, nationId, n.id) === undefined;
  });
  return ahead ? keep : 0;
}

/**
 * FR-458: the workers of `grade` training keeps for the campaign's recruits while it is short (`campaignShort`): one for
 * each regiment the horses in stock can raise, when the campaign list's first regiment (Cuirassiers, FR-482) draws a
 * worker of that grade (a trained one). Without it, cash beyond the reserve trained the last trained workers to experts
 * and no Cuirassiers could be raised (measured on the continent once depots gathered more: no war by turn 25 on seeds 1 to 4).
 */
export function workersKeptForCampaign(state: GameState, nationId: NationId, grade: "untrained" | "trained"): number {
  const nation = nationById(state, nationId);
  if (!nation) return 0;
  // FR-1018: the first regiment of the campaign's list as the nation recruits it (Cuirassiers, or Carbine Cavalry)
  const def = REGIMENTS[campaignRegimentsOf(nation)[0]];
  if (def.worker !== grade) return 0;
  const horses = (nation.warehouse as Record<string, number>)[ResourceType.Horses] ?? 0;
  const raised = def.horses > 0 ? Math.floor(horses / def.horses) : Infinity;
  // FR-986: a level that keeps recruits for the campaign on a Great Power ahead keeps up to its `war.keepRecruits`
  if (!campaignShort(state, nationId)) return Math.min(raised, keptForCampaignAhead(state, nationId));
  if (!computerSettings(state, nationId).war.keepNeededOnly) return raised;
  // FR-991: only the regiments still missing (on a Great Power the strength must pass the need, FR-538)
  const target = campaignTarget(state, nationId)!;
  const short = campaignNeed(state, nationId, target) - fieldStrength(state, nationId);
  const missing = isGreatPower(state, target) ? Math.floor(short / def.stats.fpNormal) + 1 : Math.ceil(short / def.stats.fpNormal);
  return Math.min(raised, Math.max(1, missing));
}

/**
 * FR-482: the nation has what one regiment of the type takes besides cash and armaments: a healthy worker of its grade
 * and its horses; FR-1018: and an era-3 type's Fuel (FR-861).
 */
export function hasRecruitFor(nation: Nation, regiment: RegimentType): boolean {
  const def = REGIMENTS[regiment];
  const stock = nation.warehouse as Record<string, number>;
  return def.worker !== undefined && healthyWorkers(nation.industry, def.worker) > 0 && (stock[ResourceType.Horses] ?? 0) >= def.horses
    && (stock[MaterialType.Fuel] ?? 0) >= (def.fuel ?? 0);
}

/**
 * FR-1018 (D4, T-007; FR-709, rules 08 section 1: each category holds the best type its technologies unlock, and the
 * older type can no longer be raised): the list with each regiment replaced by its category's best type for the
 * nation, in the list's order, a type named twice kept once. A nation with none of the era-2 or era-3 inventions keeps
 * the era-1 list as it is.
 */
export function bestRegiments(list: readonly RegimentType[], nation: Pick<Nation, "technologies">): RegimentType[] {
  return [...new Set(list.map((type) => bestTypeOf(REGIMENTS[type].category, nation.technologies ?? [])))];
}

/** FR-1018: the campaign's list (`SCRIPTED_WAR.campaignRegiments`) as the nation recruits it. */
export const campaignRegimentsOf = (nation: Pick<Nation, "technologies">): RegimentType[] => bestRegiments(SCRIPTED_WAR.campaignRegiments, nation);

/** FR-1018: the threat list (`SCRIPTED_WAR.threatRegiments`) as the nation recruits it. */
export const threatRegimentsOf = (nation: Pick<Nation, "technologies">): RegimentType[] => bestRegiments(SCRIPTED_WAR.threatRegiments, nation);

/**
 * FR-274, FR-482: the campaign wants one more regiment this turn: its field strength is below twice the target's
 * defence, and the nation has what one regiment of its list takes besides cash and armaments (`hasRecruitFor`), so its
 * run never makes armaments for a recruit it cannot raise. The recruit itself, its limits (FR-213) and its armaments are
 * the garrison's (scriptedArmy.ts, economy.ts).
 */
export function campaignRecruit(state: GameState, nationId: NationId): boolean {
  if (!campaignShort(state, nationId)) return false;
  const nation = nationById(state, nationId)!;
  return campaignRegimentsOf(nation).some((regiment) => hasRecruitFor(nation, regiment));
}

/**
 * FR-274: at war with no one, the declaration of war on the campaign's target once at least one regiment beyond the
 * keep makes a field strength of twice its defence. Planned first, so the economy and the trade of this turn see it.
 * FR-538 (M13 review ST-01): on a Great Power, only once the field regiments in the front province (`campaignFront`)
 * are more than twice that defence: the state it plans from is the one the other nation sees, so its Defense Minister
 * has warned (FR-495) before the war is recorded.
 */
export function planWarDeclaration(view: () => GameState, nationId: NationId, propose: Propose): void {
  const state = view();
  if (enemiesOf(state, nationId).length > 0 || declaredOn(state, nationId).length > 0) return;
  const target = campaignTarget(state, nationId);
  if (target === undefined) return;
  const field = fieldRegiments(state, nationId);
  if (field.length === 0 || strength(field.map((f) => f.regiment)) < campaignNeed(state, nationId, target)) return;
  if (isGreatPower(state, target)) {
    // FR-990: the level's `war.greatPowerDeclareFromTurn`; until then the army waits at the front
    if (state.turn < computerSettings(state, nationId).war.greatPowerDeclareFromTurn) return;
    const front = campaignFront(state, nationId);
    const atFront = field.filter((f) => f.provinceId === front).map((f) => f.regiment);
    if (front === undefined || strength(atFront) <= campaignNeed(state, nationId, target)) return;
  }
  // M13 T-15 (FR-497, FR-247): a war on a minor waits for the level's `war.minorWarUpkeepTurns` (4) of upkeep in the
  // treasury. A war on a Great Power keeps its own reserve instead (`upkeepReserve`, FR-488).
  const cash = nationById(state, nationId)?.treasury ?? 0;
  if (!isGreatPower(state, target) && cash < computerSettings(state, nationId).war.minorWarUpkeepTurns * upkeepOf(state, nationId)) return;
  // FR-1669: the computer still declares only a war its army can reach (FR-406, FR-550), a tuning choice (BACKLOG)
  if (canReachWar(state, nationId, target)) propose({ kind: "proposeOverture", nationId, overture: "war", targetId: target });
}

/** The province one step from `from` toward `to` through the nation's own provinces (lowest id on ties); undefined when cut off. */
function nextStep(state: GameState, nationId: NationId, from: ProvinceId, to: ProvinceId): ProvinceId | undefined {
  const own = (p: Province) => p.ownerId === nationId;
  const distance = new Map<ProvinceId, number>([[to, 0]]);
  const queue = [to];
  while (queue.length > 0) {
    const at = queue.shift()!;
    for (const next of adjacentProvinces(state, at).filter(own)) {
      if (distance.has(next.id)) continue;
      distance.set(next.id, distance.get(at)! + 1);
      queue.push(next.id);
    }
  }
  const here = distance.get(from);
  if (here === undefined || here === 0) return undefined;
  return adjacentProvinces(state, from)
    .filter((p) => own(p) && distance.get(p.id) === here - 1)
    .map((p) => p.id)
    .sort(compareIds)[0];
}

/**
 * FR-228 (b): the nation's province that borders the strongest enemy force: the highest strength (FR-204) of an enemy
 * in a bordering province (ties: lowest id); undefined when none of its provinces borders an enemy's.
 */
function stagingProvince(state: GameState, nationId: NationId, enemies: readonly CountryId[]): ProvinceId | undefined {
  const scored = provincesOf(state, nationId).flatMap((own) => {
    const facing = adjacentProvinces(state, own.id).filter((p) => enemies.includes(p.ownerId));
    if (facing.length === 0) return [];
    return [{ id: own.id, force: Math.max(...facing.map((p) => strengthIn(state, p.ownerId, p.id))) }];
  });
  scored.sort((a, b) => b.force - a.force || compareIds(a.id, b.id));
  return scored[0]?.id;
}

/** FR-228 (b), FR-538: the field regiments not `used`, in each of the nation's provinces but `to`, march one province toward `to`. */
function marchToward(state: GameState, nationId: NationId, field: readonly FieldRegiment[], used: ReadonlySet<RegimentId>, to: ProvinceId, propose: Propose): void {
  for (const province of provincesOf(state, nationId)) {
    if (province.id === to) continue;
    const ids = field.filter((f) => f.provinceId === province.id && !used.has(f.regiment.id)).map((f) => f.regiment.id);
    const next = ids.length > 0 ? nextStep(state, nationId, province.id, to) : undefined;
    if (next) propose({ kind: "moveArmy", nationId, fromProvinceId: province.id, regimentIds: ids, toProvinceId: next });
  }
}

/**
 * FR-228 (c) and (b), and FR-274's march: at war, or declaring war this turn, the attacks the estimate allows, then the
 * marches of the regiments left toward the staging province. Planned after the economy and the civilians. FR-489: in
 * its war of choice on a Great Power it attacks only that country's provinces bordering its own other than the capital
 * province (`borderProvinces`), and none once it holds one it took (`warAimHeld`); its own provinces lost in that war
 * it still retakes. FR-538: at peace with a Great Power the campaign's target, the field regiments march toward the front
 * (`campaignFront`); with a minor the target they wait for the war, as FR-274 had it.
 */
export function planWarMoves(view: () => GameState, nationId: NationId, propose: Propose): void {
  const state = view();
  if (state.provinces.length === 0) return;
  const enemies = [...new Set([...enemiesOf(state, nationId), ...declaredOn(state, nationId)])];
  const field = fieldRegiments(state, nationId);
  const used = new Set<RegimentId>();
  // FR-920: the level's `war.attackRatio` (Normal 1.5)
  const { attackRatio } = computerSettings(state, nationId).war;
  if (enemies.length === 0) {
    const front = campaignFront(state, nationId);
    if (front !== undefined) marchToward(state, nationId, field, used, front, propose);
    return;
  }

  // (c) a province lost in this war first, then the lowest id
  const captures = (p: Province) => warBetween(state, nationId, p.ownerId)?.captures ?? [];
  const lost = (p: Province) => captures(p).some((c) => c.provinceId === p.id && c.fromId === nationId && c.toId === p.ownerId);
  // FR-489: the first enemy province taken remains the aim even if it changes hands again.
  const aims = new Map<CountryId, Set<ProvinceId>>();
  for (const id of enemies.filter((e) => warOfChoice(state, nationId, e))) {
    const aim = warAimProvince(warBetween(state, nationId, id)!, nationId);
    aims.set(id, new Set(aim === undefined ? borderProvinces(state, nationId, id).map((p) => p.id) : [aim]));
  }
  const targets = state.provinces
    .filter((p) => enemies.includes(p.ownerId) && warActive(state, nationId, p.ownerId))
    .filter((p) => adjacentProvinces(state, p.id).some((q) => q.ownerId === nationId))
    .sort((a, b) => Number(lost(b)) - Number(lost(a)) || compareIds(a.id, b.id));
  for (const target of targets) {
    const openAims = aims.get(target.ownerId);
    const reclaimingHome = captures(target).find((c) => c.provinceId === target.id)?.fromId === nationId;
    if (openAims && !reclaimingHome && !openAims.has(target.id)) continue;
    const sources = adjacentProvinces(state, target.id).filter((p) => p.ownerId === nationId).map((p) => p.id);
    const force = field.filter((f) => !used.has(f.regiment.id) && sources.includes(f.provinceId));
    if (force.length === 0) continue;
    if (battleEstimate(view(), force.map((f) => f.regiment.id), target.id).ratio < attackRatio) continue;
    for (const from of sources) {
      const ids = force.filter((f) => f.provinceId === from).map((f) => f.regiment.id);
      if (ids.length > 0 && propose({ kind: "moveArmy", nationId, fromProvinceId: from, regimentIds: ids, toProvinceId: target.id })) {
        ids.forEach((id) => used.add(id));
        if (!reclaimingHome) openAims?.clear();
      }
    }
  }

  // (b) the others march one province toward the staging province
  const staging = stagingProvince(state, nationId, enemies);
  if (staging) marchToward(state, nationId, field, used, staging, propose);
}

/**
 * FR-1020 (D4, T-010; FR-714): on a level with `war.generalToFront`, the nation's first General (by id) goes where its
 * campaign fights: to the province most regiments of this turn's attacks leave from (lowest id on ties), else, at war,
 * the staging province (FR-228 (b)), at peace the front its army gathers at (FR-538). There he commands the regiments
 * attacking from it (one more medal each, FR-714). Planned after the attacks, with the human's `moveGeneral` order.
 */
export function planGeneral(view: () => GameState, nationId: NationId, propose: Propose): void {
  const state = view();
  if (!computerSettings(state, nationId).war.generalToFront) return;
  const general = [...(nationById(state, nationId)?.generals ?? [])].sort((a, b) => compareIds(a.id, b.id))[0];
  if (!general || state.provinces.length === 0) return;
  const leaving = new Map<ProvinceId, number>();
  for (const intent of state.intents.filter((i): i is AttackIntent => i.kind === "attack" && i.nationId === nationId)) {
    leaving.set(intent.fromProvinceId, (leaving.get(intent.fromProvinceId) ?? 0) + intent.regimentIds.length);
  }
  const [attackFrom] = [...leaving].sort((a, b) => b[1] - a[1] || compareIds(a[0], b[0]));
  const enemies = enemiesOf(state, nationId);
  const to = attackFrom?.[0] ?? (enemies.length > 0 ? stagingProvince(state, nationId, enemies) : campaignFront(state, nationId));
  if (to === undefined || to === general.provinceId) return;
  propose({ kind: "moveGeneral", nationId, generalId: general.id, provinceId: to });
}

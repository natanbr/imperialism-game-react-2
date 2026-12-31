// The diplomacy phase (FR-163 to FR-173, decision 5): the turn's diplomacy intents resolve together, by kind
// in this order: peace, the answers to defence demands and interventions (FR-742, FR-743), war (with the wars
// alliances and protections oblige), consulate, embassy, pact, Join the Empire (FR-740), alliance, grants (this turn's, then the locked
// repeats), trade policies; within a kind in `intentOrder`, so no nation always goes first. Every intent is
// checked again when it resolves; one that is no longer valid fails with its cost refunded. The phase
// works on its own copies (the diplomacy record entry by entry, the proposals, the intents, the
// treasuries) and never changes its input. It draws no random number.
import type { CountryId, NationId } from "@/types/Common";
import type { DiplomacyState, Overture, PairDiplomacy, Proposal, ProposalKind } from "@/types/Diplomacy";
import { settlementRevision, settlesUnder, type GameState } from "@/types/GameState";
import type { AnswerIntent, DiplomacyIntent, GrantIntent, GrantStopIntent, Intent, OvertureIntent, TradePolicyIntent } from "@/types/Intent";
import {
  EMPIRE_MIN_POINTS,
  GRANT_POINTS,
  PACT_POINTS,
  VICTIM_ENEMY_LEVELS,
  VICTIM_FRIEND_LEVELS,
  WAR_RELATION,
} from "@/definisions/diplomacyRules";
import type { RejectReason } from "../orders/Order";
import type { GameEvent, TurnContext, TurnSystem, WarCause } from "../turn/context";
import { byIntentOrder } from "../turn/intents";
import { levelOfPoints as levelOf, MAX_RELATION_POINTS, pairKey } from "../diplomacy/relations";
import { intentCost, isDiplomacyIntent, minorFamily, proposalsOf } from "../diplomacy/queries";
import { canReachWar, reportFailedLanding } from "../navy/seaArmy";
import { isAttackIntent } from "../army/armies";
import { acceptsAlliance, acceptsIntervention, acceptsPeace } from "../diplomacy/scriptedAnswers";
import { makeColony } from "../army/conquest";
import { endColonyBoycottedHoldings } from "../overseas/holdings";
import type { MinorNation } from "@/types/MinorNation";

const clampPoints = (points: number): number => Math.min(MAX_RELATION_POINTS, Math.max(0, points));
/** The list with the id added once, in id order (consulates, embassies, boycotts). */
const withId = (ids: readonly string[], id: string): string[] => (ids.includes(id) ? [...ids] : [...ids, id].sort());

/** The working copies of one diplomacy phase. */
interface Work {
  readonly state: GameState;
  readonly ctx: TurnContext;
  /** Proposals made before this turn: answered, refused or dropped in this phase. */
  readonly expiring: readonly Proposal[];
  readonly startProposals: readonly Proposal[];
  diplomacy: DiplomacyState;
  proposals: Proposal[];
  intents: Intent[];
  treasury: Map<NationId, number>;
  /** By pair key: the declarations of this phase that moved the pair's points (FR-239). */
  warCauses: Map<string, WarCause[]>;
  /** FR-740, FR-742: the minors, with the colonies made in this phase. */
  minorNations: MinorNation[];
}

/** A war declared in this phase: by an overture, or (FR-742, FR-743) one a Great Power owes, which has no intent. */
interface Declaration {
  nationId: NationId;
  targetId: CountryId;
  intent?: OvertureIntent;
}

const entry = (w: Work, a: CountryId, b: CountryId): PairDiplomacy => w.diplomacy[pairKey(a, b)];
const setEntry = (w: Work, a: CountryId, b: CountryId, next: PairDiplomacy): void => {
  w.diplomacy = { ...w.diplomacy, [pairKey(a, b)]: next };
};
const emit = (w: Work, event: GameEvent): void => w.ctx.emit(event);
const isGreatPower = (w: Work, id: CountryId): boolean => w.state.nations.some((n) => n.id === id);
const isMinor = (w: Work, id: CountryId): boolean => w.state.minorNations.some((m) => m.id === id);
const isHuman = (w: Work, id: CountryId): boolean => w.state.nations.find((n) => n.id === id)?.controller === "human";
/** The state as it stands in this phase, for the scripted answers. */
const view = (w: Work): GameState => ({ ...w.state, diplomacy: w.diplomacy, minorNations: w.minorNations });
const isColony = (w: Work, id: CountryId): boolean => w.minorNations.some((m) => m.id === id && m.colonyOf !== undefined);
const pay = (w: Work, nationId: NationId, amount: number): void => {
  w.treasury.set(nationId, (w.treasury.get(nationId) ?? 0) - amount);
};

/** The intent no longer holds when resolved (FR-173): its cost comes back and the nation hears why. */
function fail(w: Work, intent: OvertureIntent | GrantIntent | TradePolicyIntent, reason: RejectReason): void {
  const refund = intentCost(intent);
  if (refund > 0) pay(w, intent.nationId, -refund);
  emit(w, { type: "overture-failed", nationId: intent.nationId, overture: intent.kind, targetId: intent.targetId, reason, refund });
}

/** An alliance or a peace took effect: the proposer's news first, then the target's when it is a Great Power. */
function done(w: Work, overture: "alliance" | "peace", proposerId: NationId, targetId: CountryId): void {
  emit(w, { type: "overture-done", nationId: proposerId, overture, targetId });
  if (isGreatPower(w, targetId)) emit(w, { type: "overture-done", nationId: targetId, overture, targetId: proposerId });
}

const refuse = (w: Work, proposerId: NationId, overture: "alliance" | "peace", targetId: CountryId): void =>
  emit(w, { type: "overture-refused", nationId: proposerId, overture, targetId });

/** A proposal to a human Great Power, answered next turn (FR-166); "proposal-<turn>-<n>". */
function propose(w: Work, fromId: CountryId, toId: NationId, kind: ProposalKind, aggressorId?: NationId): void {
  const prefix = `proposal-${w.ctx.turn}-`;
  const id = `${prefix}${w.proposals.filter((p) => p.id.startsWith(prefix)).length + 1}`;
  const about = aggressorId === undefined ? {} : { aggressorId };
  w.proposals = [...w.proposals, { id, fromId, toId, kind, turn: w.ctx.turn, ...about }];
  emit(w, { type: "proposal-received", nationId: toId, fromId, proposalId: id, kind, ...about });
}

/** The proposal an answer intent answers, if it is one of the nation's that expire now. */
const answered = (w: Work, answer: AnswerIntent): Proposal | undefined =>
  w.expiring.find((p) => p.id === answer.proposalId && p.toId === answer.nationId);

/** The other side's own overture of the same kind toward the proposer this turn, not yet used: both agree. */
const mutualIntent = (list: readonly DiplomacyIntent[], used: Set<string>, kind: ProposalKind, proposerId: NationId, targetId: CountryId) =>
  list.find((j) => j.kind === kind && j.nationId === targetId && j.targetId === proposerId && !used.has(j.id));

/**
 * The expiring proposals of this kind leave the state; one that was not answered is refused (FR-166) unless
 * it no longer applies (the peace or the alliance came about another way this turn).
 */
function closeProposals(w: Work, kind: "alliance" | "peace", handled: Set<string>, stillOpen: (p: Proposal) => boolean): void {
  const closing = w.expiring.filter((p) => p.kind === kind);
  for (const p of closing) if (!handled.has(p.id) && stillOpen(p)) refuse(w, p.fromId, kind, p.toId);
  const ids = new Set(closing.map((p) => p.id));
  if (ids.size > 0) w.proposals = w.proposals.filter((p) => !ids.has(p.id));
}

// --- alliance duties, intervention, Join the Empire (FR-740 to FR-743) --------------------------

/** The Great Powers allied with the nation, in id order. */
const alliesOf = (w: Work, nationId: NationId): NationId[] =>
  w.state.nations.map((n) => n.id).filter((id) => id !== nationId && entry(w, id, nationId)?.alliance).sort();

/** FR-743: the alliance ends; each of the two hears who broke it and why. */
function breakAlliance(w: Work, a: NationId, b: NationId, refuserId: NationId, reason: "refused-defence" | "separate-peace"): void {
  setEntry(w, a, b, { ...entry(w, a, b), alliance: false });
  emit(w, { type: "alliance-broken", nationId: a, allyId: b, refuserId, reason });
  emit(w, { type: "alliance-broken", nationId: b, allyId: a, refuserId, reason });
}

/**
 * FR-743 (Imp1 manual p80, p84): a Great Power that does not defend its ally loses the alliance and `refusedDefence`
 * points with every other country.
 */
function refuseDefence(w: Work, nationId: NationId, allyId: NationId): void {
  breakAlliance(w, nationId, allyId, nationId, "refused-defence");
  for (const key of Object.keys(w.diplomacy).sort()) {
    const ids = key.split("|");
    if (!ids.includes(nationId)) continue;
    const e = w.diplomacy[key];
    w.diplomacy = { ...w.diplomacy, [key]: { ...e, points: clampPoints(e.points + WAR_RELATION.refusedDefence) } };
  }
}

/**
 * FR-740, FR-742: the minor becomes the nation's colony and keeps its land (`makeColony`); the owner's own subsidy and
 * locked grant toward it end too, as they do for every other Great Power.
 */
function colonyNow(w: Work, minorId: CountryId, ownerId: NationId, how: "joined" | "intervention"): void {
  const s = makeColony(view(w), minorId, ownerId, (e) => emit(w, e), how);
  w.diplomacy = s.diplomacy;
  w.minorNations = s.minorNations;
  const e = entry(w, ownerId, minorId);
  const amount = e.lockedGrants[ownerId];
  if (amount !== undefined) emit(w, { type: "grant-stopped", nationId: ownerId, targetId: minorId, amount, reason: "colony" });
  setEntry(w, ownerId, minorId, { ...e, subsidies: {}, lockedGrants: {} });
}

/** FR-742: the minor's plea still holds: not a colony, still at war with the aggressor, and the pact with the nation stands. */
const interventionOpen = (w: Work, nationId: NationId, minorId: CountryId, aggressorId: NationId): boolean =>
  !isColony(w, minorId) && entry(w, aggressorId, minorId)?.war !== undefined && entry(w, nationId, minorId)?.pact === true
  && entry(w, nationId, minorId)?.war === undefined;

/** FR-743: the demand still holds: the alliance stands, the ally is at war with the aggressor and the nation is not yet. */
const defenceOpen = (w: Work, nationId: NationId, allyId: NationId, aggressorId: NationId): boolean =>
  entry(w, nationId, allyId)?.alliance === true && entry(w, allyId, aggressorId)?.war !== undefined && entry(w, nationId, aggressorId)?.war === undefined;

/**
 * FR-742: the nation takes the minor under its protection: it becomes its colony at once and the nation declares war on the
 * aggressor (Imp1 manual p85: "you become the aggressor"), unless already at war with it.
 */
function intervene(w: Work, nationId: NationId, minorId: CountryId, aggressorId: NationId, owed: Declaration[]): void {
  colonyNow(w, minorId, nationId, "intervention");
  if (!entry(w, nationId, aggressorId)?.war) owed.push({ nationId, targetId: aggressorId });
}

/**
 * FR-742, FR-743: the duties the wars declared in this phase raise. A Great Power with a pact with an invaded minor is
 * offered the intervention (a human answers next turn; a computer by `acceptsIntervention`, and not while it already owes
 * a war from this round: an intervention it took or an ally's defence; the view does not hold those wars yet, FR-1027);
 * a Great Power allied with an
 * attacked Great Power must defend it (a human answers next turn; a computer always does). Wars between a Great Power and a
 * minor ask no ally (v1.0 readme [07:W3]).
 */
function dutiesOf(w: Work, declared: readonly Declaration[], owed: Declaration[]): void {
  for (const { nationId: aggressorId, targetId } of declared) {
    if (!isGreatPower(w, aggressorId)) continue;
    for (const other of w.state.nations.map((n) => n.id).filter((id) => id !== aggressorId && id !== targetId)) {
      if (isMinor(w, targetId)) {
        if (!interventionOpen(w, other, targetId, aggressorId) || declared.some((d) => d.nationId === other && d.targetId === targetId)) continue;
        if (isHuman(w, other)) propose(w, targetId, other, "intervention", aggressorId);
        else if (!owed.some((d) => d.nationId === other) && acceptsIntervention(view(w), other, targetId, aggressorId)) intervene(w, other, targetId, aggressorId, owed);
      } else if (isGreatPower(w, targetId) && defenceOpen(w, other, targetId, aggressorId)) {
        if (isHuman(w, other)) propose(w, targetId, other, "defence", aggressorId);
        else owed.push({ nationId: other, targetId: aggressorId });
      }
    }
  }
}

/** FR-742, FR-743: this turn's answers to last turn's demands and pleas; one not answered is refused. */
function resolveDuties(w: Work, answers: readonly AnswerIntent[], owed: Declaration[]): void {
  // Interventions first: a war one of them owes on the aggressor also keeps a defence demand against it (review of PR 83)
  const closing = [
    ...w.expiring.filter((p) => p.kind === "intervention"),
    ...w.expiring.filter((p) => p.kind === "defence"),
  ];
  for (const p of closing) {
    const aggressorId = p.aggressorId;
    if (aggressorId === undefined) continue;
    const accept = answers.find((a) => a.proposalId === p.id && a.nationId === p.toId)?.accept === true;
    if (p.kind === "intervention") {
      if (accept && interventionOpen(w, p.toId, p.fromId, aggressorId)) intervene(w, p.toId, p.fromId, aggressorId, owed);
    } else if (defenceOpen(w, p.toId, p.fromId, aggressorId)) {
      const owedAlready = owed.some((d) => d.nationId === p.toId && d.targetId === aggressorId);
      if (owedAlready) continue;
      if (accept) owed.push({ nationId: p.toId, targetId: aggressorId });
      else refuseDefence(w, p.toId, p.fromId);
    }
  }
  const ids = new Set(closing.map((p) => p.id));
  if (ids.size > 0) w.proposals = w.proposals.filter((p) => !ids.has(p.id));
}

/** FR-740: Join the Empire, checked again: at peace, still a free minor, our embassy, dark green. */
function resolveEmpire(w: Work, list: readonly OvertureIntent[]): void {
  for (const i of list) {
    const e = entry(w, i.nationId, i.targetId);
    const reason: RejectReason | undefined = e.war
      ? "at-war"
      : isColony(w, i.targetId)
        ? "colony"
        : !e.embassies.includes(i.nationId)
          ? "needs-embassy"
          : e.points < EMPIRE_MIN_POINTS
            ? "relations-too-low"
            : undefined;
    if (reason) {
      fail(w, i, reason);
      continue;
    }
    emit(w, { type: "overture-done", nationId: i.nationId, overture: "empire", targetId: i.targetId });
    colonyNow(w, i.targetId, i.nationId, "joined");
  }
}

// --- peace (FR-169) ------------------------------------------------------------------------------

/**
 * The war ends; relations stay, nothing is restored; the attacks between the two this turn are dropped. The pair keeps
 * the turn of the peace (FR-488).
 */
function makePeace(w: Work, proposerId: NationId, targetId: CountryId): void {
  const rest = { ...entry(w, proposerId, targetId), peaceTurn: w.ctx.turn };
  delete rest.war;
  setEntry(w, proposerId, targetId, rest);
  done(w, "peace", proposerId, targetId);
  // FR-742: peace with a Great Power ends its wars with the other's colonies too (a protected minor's war goes on until then)
  for (const [a, b] of [[proposerId, targetId], [targetId, proposerId]]) {
    for (const colony of w.minorNations.filter((m) => m.colonyOf === b)) {
      const e = entry(w, a, colony.id);
      if (!e?.war) continue;
      const calm = { ...e, peaceTurn: w.ctx.turn };
      delete calm.war;
      setEntry(w, a, colony.id, calm);
    }
  }
  // FR-743 (v1.0 readme [07:W3]): a separate peace with an enemy an ally still fights ends that alliance
  for (const [maker, enemy] of [[proposerId, targetId], [targetId, proposerId]]) {
    if (!isGreatPower(w, maker)) continue;
    for (const ally of alliesOf(w, maker)) if (entry(w, ally, enemy)?.war) breakAlliance(w, maker, ally, maker, "separate-peace");
  }
  const between = (i: Intent) =>
    i.kind === "attack" && ((i.nationId === proposerId && i.targetId === targetId) || (i.nationId === targetId && i.targetId === proposerId));
  const dropped = w.intents.filter(between);
  if (dropped.length === 0) return;
  w.intents = w.intents.filter((i) => !between(i));
  for (const i of dropped) {
    if (isAttackIntent(i) && i.via === "sea") reportFailedLanding(w.ctx, i, "not-at-war");
  }
  for (const [nationId, otherId] of [[proposerId, targetId], [targetId, proposerId]]) {
    const count = dropped.filter((i) => i.nationId === nationId).length;
    if (count > 0) emit(w, { type: "attacks-cancelled", nationId, targetId: otherId, count });
  }
}

/** FR-174: the war remembers when each side last proposed peace, so a scripted side waits 3 turns. */
function noteOffer(w: Work, nationId: NationId, targetId: CountryId): void {
  const e = entry(w, nationId, targetId);
  if (!e.war) return;
  setEntry(w, nationId, targetId, { ...e, war: { ...e.war, lastPeaceOffer: { ...e.war.lastPeaceOffer, [nationId]: w.ctx.turn } } });
}

function resolvePeace(w: Work, list: readonly DiplomacyIntent[]): void {
  const handled = new Set<string>();
  const used = new Set<string>();
  for (const i of list) {
    if (used.has(i.id)) continue;
    if (i.kind === "answer") {
      const p = answered(w, i);
      if (!p) continue;
      handled.add(p.id);
      if (!entry(w, p.fromId, p.toId).war) continue;
      if (i.accept) makePeace(w, p.fromId, p.toId);
      else refuse(w, p.fromId, "peace", p.toId);
      continue;
    }
    if (i.kind !== "peace") continue;
    const { nationId, targetId } = i;
    if (!entry(w, nationId, targetId).war) {
      fail(w, i, "not-at-war");
      continue;
    }
    noteOffer(w, nationId, targetId);
    const mutual = mutualIntent(list, used, "peace", nationId, targetId);
    if (mutual) used.add(mutual.id);
    // Imp1 manual p77-78: a minor always accepts peace; a Great Power answers by its rule or its player.
    if (mutual || isMinor(w, targetId)) makePeace(w, nationId, targetId);
    else if (isHuman(w, targetId)) propose(w, nationId, targetId, "peace");
    else if (acceptsPeace(view(w), targetId, nationId, w.ctx.turn)) makePeace(w, nationId, targetId);
    else refuse(w, nationId, "peace", targetId);
  }
  closeProposals(w, "peace", handled, (p) => entry(w, p.fromId, p.toId).war !== undefined);
}

// --- war (FR-167, FR-168) ------------------------------------------------------------------------

/**
 * The declarations of this step; returns those that took effect. A war a Great Power owes (FR-742, FR-743) has no intent:
 * it needs no land route (an alliance or a protection is kept whatever the map) and one already in place is dropped.
 */
function resolveWars(w: Work, list: readonly Declaration[]): Declaration[] {
  if (list.length === 0) return [];
  // Relation effects are measured on the levels at the start of this step and summed per pair, then
  // clamped once, so the order of the declarations changes nothing (FR-173).
  const start = w.diplomacy;
  const groups = new Map<string, { a: CountryId; b: CountryId; declarers: NationId[] }>();
  const declared: Declaration[] = [];
  for (const i of list) {
    const key = pairKey(i.nationId, i.targetId);
    if (start[key].war || groups.get(key)?.declarers.includes(i.nationId)) {
      if (i.intent) fail(w, i.intent, "already-in-place");
      continue;
    }
    // FR-406: checked again like every intent, in turns settled before FR-1669 let a war be declared on any country
    if (i.intent && !settlesUnder(w.ctx.rulesRevision, "sqn") && !canReachWar({ ...view(w), intents: w.intents }, i.nationId, i.targetId)) {
      fail(w, i.intent, "no-land-route");
      continue;
    }
    declared.push(i);
    const group = groups.get(key) ?? { a: i.nationId, b: i.targetId, declarers: [] };
    group.declarers.push(i.nationId);
    groups.set(key, group);
    emit(w, { type: "war-declared", nationId: i.nationId, targetId: i.targetId, startsTurn: w.ctx.turn + 1 });
  }

  const countries = [...w.state.nations.map((n) => n.id), ...w.state.minorNations.map((m) => m.id)];
  const levelAtStart = (a: CountryId, b: CountryId): number | undefined => {
    const e = a === b ? undefined : start[pairKey(a, b)];
    return e ? levelOf(e.points) : undefined;
  };
  const deltas = new Map<string, number>();
  const add = (a: CountryId, b: CountryId, delta: number, cause: WarCause) => {
    const key = pairKey(a, b);
    if (a === b || !start[key]) return;
    if (delta !== 0) deltas.set(key, (deltas.get(key) ?? 0) + delta);
    const causes = w.warCauses.get(key) ?? [];
    if (!causes.some((c) => c.aggressorId === cause.aggressorId && c.targetId === cause.targetId)) w.warCauses.set(key, [...causes, cause]);
  };

  for (const [key, { a, b, declarers }] of groups) {
    const before = start[key];
    // The pair's own loss is counted once per war; each declaration of it is named (FR-239)
    declarers.forEach((aggressor, i) => add(a, b, i === 0 ? WAR_RELATION.pair : 0, { aggressorId: aggressor, targetId: aggressor === a ? b : a }));
    for (const aggressor of declarers) {
      const target = aggressor === a ? b : a;
      const cause: WarCause = { aggressorId: aggressor, targetId: target };
      const others = countries.filter((x) => x !== aggressor && x !== target);
      if (before.pact || before.alliance) for (const x of others) add(aggressor, x, WAR_RELATION.brokenTreaty, cause);
      if (isMinor(w, target)) {
        // FR-1163: from rules "j11" only the victim's family (MINOR_FAMILY) takes offence; a world without provinces ("m18d") never
        const family = settlementRevision(w.state) !== "m18d" && settlesUnder(w.ctx.rulesRevision, "j11") ? minorFamily(w.state, target) : undefined;
        for (const x of others.filter((id) => isMinor(w, id) && (!family || family.includes(id)))) add(aggressor, x, WAR_RELATION.minorSolidarity, cause);
      }
      for (const x of others) {
        const level = levelAtStart(x, target);
        if (level === undefined) continue;
        if (VICTIM_FRIEND_LEVELS.includes(level)) add(x, aggressor, WAR_RELATION.victimFriend, cause);
        else if (VICTIM_ENEMY_LEVELS.includes(level)) add(x, aggressor, WAR_RELATION.victimEnemy, cause);
      }
    }
    // The war ends the pair's treaties, subsidies and locked grants (Imp1 manual p80).
    for (const granter of Object.keys(before.lockedGrants).sort()) {
      const amount = before.lockedGrants[granter]!;
      emit(w, { type: "grant-stopped", nationId: granter, targetId: granter === a ? b : a, amount, reason: "war" });
    }
    // ... and with them the mark of the start treaties (FR-240)
    const rest = { ...entry(w, a, b) };
    delete rest.startTreaties;
    setEntry(w, a, b, {
      ...rest,
      consulates: [],
      embassies: [],
      pact: false,
      alliance: false,
      subsidies: {},
      lockedGrants: {},
      war: { aggressors: [...new Set(declarers)].sort(), since: w.ctx.turn + 1 },
    });
  }
  for (const [key, delta] of deltas) {
    const e = w.diplomacy[key];
    w.diplomacy = { ...w.diplomacy, [key]: { ...e, points: clampPoints(e.points + delta) } };
  }
  return declared;
}

/** FR-167 with FR-742, FR-743: the declared wars, then the wars they oblige others to, until none is owed. */
function resolveAllWars(w: Work, intents: readonly OvertureIntent[], owedBefore: readonly Declaration[]): void {
  let pending: Declaration[] = [...intents.map((intent) => ({ nationId: intent.nationId, targetId: intent.targetId, intent })), ...owedBefore];
  // Every round puts at least one more pair at war, so the rounds are bounded by the number of pairs
  while (pending.length > 0) {
    const declared = resolveWars(w, pending);
    pending = [];
    dutiesOf(w, declared, pending);
  }
}

// --- consulate, embassy, pact (FR-163 to FR-165) -------------------------------------------------

function resolveEstablished(w: Work, list: readonly OvertureIntent[]): void {
  for (const i of list) {
    const { nationId, targetId, kind } = i;
    const e = entry(w, nationId, targetId);
    const reason: RejectReason | undefined = e.war
      ? "at-war"
      : (kind === "consulate" && e.consulates.includes(nationId)) || (kind === "embassy" && e.embassies.includes(nationId)) || (kind === "pact" && e.pact)
        ? "already-in-place"
        : kind === "embassy" && !e.consulates.includes(nationId)
          ? "needs-consulate"
          : kind === "pact" && !e.embassies.includes(nationId)
            ? "needs-embassy"
            : undefined;
    if (reason) {
      fail(w, i, reason);
      continue;
    }
    if (kind === "consulate") setEntry(w, nationId, targetId, { ...e, consulates: withId(e.consulates, nationId) });
    else if (kind === "embassy") setEntry(w, nationId, targetId, { ...e, embassies: withId(e.embassies, nationId) });
    else setEntry(w, nationId, targetId, { ...e, pact: true, points: clampPoints(e.points + PACT_POINTS) });
    emit(w, { type: "overture-done", nationId, overture: kind as "consulate" | "embassy" | "pact", targetId });
  }
}

// --- alliance (FR-166) ---------------------------------------------------------------------------

function makeAlliance(w: Work, proposerId: NationId, targetId: NationId): void {
  setEntry(w, proposerId, targetId, { ...entry(w, proposerId, targetId), alliance: true });
  done(w, "alliance", proposerId, targetId);
}

function resolveAlliances(w: Work, list: readonly DiplomacyIntent[]): void {
  const handled = new Set<string>();
  const used = new Set<string>();
  for (const i of list) {
    if (used.has(i.id)) continue;
    if (i.kind === "answer") {
      const p = answered(w, i);
      if (!p) continue;
      handled.add(p.id);
      const e = entry(w, p.fromId, p.toId);
      if (e.alliance) continue;
      if (!i.accept) refuse(w, p.fromId, "alliance", p.toId);
      else if (e.war) emit(w, { type: "overture-failed", nationId: p.fromId, overture: "alliance", targetId: p.toId, reason: "at-war", refund: 0 });
      else makeAlliance(w, p.fromId, p.toId);
      continue;
    }
    if (i.kind !== "alliance") continue;
    const { nationId, targetId } = i;
    const e = entry(w, nationId, targetId);
    if (e.war) {
      fail(w, i, "at-war");
      continue;
    }
    if (e.alliance) {
      fail(w, i, "already-in-place");
      continue;
    }
    const mutual = mutualIntent(list, used, "alliance", nationId, targetId);
    if (mutual) used.add(mutual.id);
    if (mutual) makeAlliance(w, nationId, targetId);
    else if (isHuman(w, targetId)) propose(w, nationId, targetId, "alliance");
    else if (acceptsAlliance(view(w), targetId, nationId)) makeAlliance(w, nationId, targetId);
    else refuse(w, nationId, "alliance", targetId);
  }
  closeProposals(w, "alliance", handled, (p) => !entry(w, p.fromId, p.toId).alliance);
}

// --- grants (FR-170) -----------------------------------------------------------------------------

function resolveGrants(w: Work, stops: readonly GrantStopIntent[], grants: readonly GrantIntent[]): void {
  for (const i of stops) {
    const e = entry(w, i.nationId, i.targetId);
    const amount = e.lockedGrants[i.nationId];
    if (amount === undefined) continue;
    const lockedGrants = { ...e.lockedGrants };
    delete lockedGrants[i.nationId];
    setEntry(w, i.nationId, i.targetId, { ...e, lockedGrants });
    emit(w, { type: "grant-stopped", nationId: i.nationId, targetId: i.targetId, amount, reason: "withdrawn" });
  }

  // This turn's grants, paid when ordered; a locked one becomes (or replaces) the standing grant.
  const paidNow = new Set<string>();
  for (const i of grants) {
    const e = entry(w, i.nationId, i.targetId);
    // FR-740, FR-742: a minor that became a colony earlier in this phase takes no grant (FR-224, checked again).
    if (isColony(w, i.targetId)) {
      fail(w, i, "colony");
      continue;
    }
    if (e.war) {
      fail(w, i, "at-war");
      continue;
    }
    if (!e.embassies.includes(i.nationId)) {
      fail(w, i, "needs-embassy");
      continue;
    }
    const lockedGrants = i.locked ? { ...e.lockedGrants, [i.nationId]: i.amount } : e.lockedGrants;
    if (i.locked) paidNow.add(`${pairKey(i.nationId, i.targetId)}#${i.nationId}`);
    setEntry(w, i.nationId, i.targetId, { ...e, lockedGrants, points: clampPoints(e.points + GRANT_POINTS[i.amount]) });
    emit(w, { type: "grant-paid", nationId: i.nationId, targetId: i.targetId, amount: i.amount });
  }

  // The standing locked grants repeat while the treasury holds the amount (pairs and granters in id order).
  for (const key of Object.keys(w.diplomacy).sort()) {
    const [a, b] = key.split("|");
    for (const granter of Object.keys(w.diplomacy[key].lockedGrants).sort()) {
      if (paidNow.has(`${key}#${granter}`)) continue;
      const e = w.diplomacy[key];
      const amount = e.lockedGrants[granter]!;
      const targetId = granter === a ? b : a;
      if ((w.treasury.get(granter) ?? 0) >= amount) {
        pay(w, granter, amount);
        w.diplomacy = { ...w.diplomacy, [key]: { ...e, points: clampPoints(e.points + GRANT_POINTS[amount]) } };
        emit(w, { type: "grant-paid", nationId: granter, targetId, amount });
      } else {
        const lockedGrants = { ...e.lockedGrants };
        delete lockedGrants[granter];
        w.diplomacy = { ...w.diplomacy, [key]: { ...e, lockedGrants } };
        emit(w, { type: "grant-stopped", nationId: granter, targetId, amount, reason: "insufficient-funds" });
      }
    }
  }
}

// --- trade policies (FR-171) ---------------------------------------------------------------------

function resolveTradePolicies(w: Work, list: readonly TradePolicyIntent[]): void {
  for (const i of list) {
    const e = entry(w, i.nationId, i.targetId);
    // FR-740, FR-742: no policy toward a minor that became a colony earlier in this phase (FR-224, checked again).
    if (isColony(w, i.targetId)) {
      fail(w, i, "colony");
      continue;
    }
    if (i.subsidyPercent > 0 && e.war) {
      fail(w, i, "at-war");
      continue;
    }
    if (i.subsidyPercent > 0 && !e.consulates.includes(i.nationId)) {
      fail(w, i, "needs-consulate");
      continue;
    }
    const subsidies = { ...e.subsidies };
    if (i.subsidyPercent === 0) delete subsidies[i.nationId];
    else subsidies[i.nationId] = i.subsidyPercent;
    const boycotts = i.boycott ? withId(e.boycotts, i.nationId) : e.boycotts.filter((id) => id !== i.nationId);
    const next: PairDiplomacy = { ...e, subsidies, boycotts };
    if (i.colonyBoycott !== undefined) {
      // FR-750: the colony boycott stands until lifted; the key is dropped when no side holds one
      const held = e.colonyBoycotts ?? [];
      const colonyBoycotts = i.colonyBoycott ? withId(held, i.nationId) : held.filter((id) => id !== i.nationId);
      if (colonyBoycotts.length > 0) next.colonyBoycotts = colonyBoycotts;
      else delete next.colonyBoycotts;
    }
    setEntry(w, i.nationId, i.targetId, next);
  }
}

/**
 * FR-750, FR-637: after the phase, each standing colony boycott ends the boycotted rival's holdings in the owner's
 * colonies (a colony that joined or was protected keeps its land, FR-740, FR-742). Owners in id order, then rivals.
 * Returns its input when no pair holds a colony boycott or nobody holds land abroad.
 */
function enforceColonyBoycotts(state: GameState, emit: (event: GameEvent) => void): GameState {
  if (!state.overseasLand) return state;
  let next = state;
  for (const key of Object.keys(state.diplomacy).sort()) {
    const owners = state.diplomacy[key].colonyBoycotts;
    if (!owners) continue;
    const [a, b] = key.split("|");
    for (const ownerId of owners) next = endColonyBoycottedHoldings(next, ownerId, ownerId === a ? b : a, emit);
  }
  return next;
}

// --- the phase -----------------------------------------------------------------------------------

/** FR-172: one event per Great Power of each pair whose level differs from the phase's start. */
function emitRelationChanges(w: Work, before: DiplomacyState): void {
  for (const key of Object.keys(w.diplomacy).sort()) {
    if (!before[key]) continue;
    const from = levelOf(before[key].points);
    const to = levelOf(w.diplomacy[key].points);
    if (from === to) continue;
    const [a, b] = key.split("|");
    const wars = w.warCauses.get(key);
    for (const nationId of [a, b].filter((id) => isGreatPower(w, id))) {
      emit(w, { type: "relation-changed", nationId, otherId: nationId === a ? b : a, from, to, ...(wars ? { wars: [...wars] } : {}) });
    }
  }
}

function finish(w: Work): GameState {
  const { state } = w;
  const moved = state.nations.some((n) => w.treasury.get(n.id) !== (n.treasury ?? 0));
  const nations = moved
    ? state.nations.map((n) => (w.treasury.get(n.id) === (n.treasury ?? 0) ? n : { ...n, treasury: w.treasury.get(n.id)! }))
    : state.nations;
  // A hand-built state without `proposals` keeps none unless the phase made one.
  const proposalsChanged = w.proposals !== w.startProposals && (state.proposals !== undefined || w.proposals.length > 0);
  return {
    ...state,
    nations,
    diplomacy: w.diplomacy,
    intents: w.intents,
    ...(w.minorNations !== state.minorNations ? { minorNations: w.minorNations } : {}),
    ...(proposalsChanged ? { proposals: w.proposals } : {}),
  };
}

const diplomacyPhase: TurnSystem = (state: GameState, ctx: TurnContext): GameState => {
  const intents = byIntentOrder(
    state,
    ctx.turn,
    state.intents.filter((i): i is DiplomacyIntent => i.turn === ctx.turn && isDiplomacyIntent(i))
  );
  const proposals = proposalsOf(state);
  const expiring = proposals.filter((p) => p.turn < ctx.turn);
  const locked = Object.values(state.diplomacy).some((e) => Object.keys(e.lockedGrants).length > 0);
  if (intents.length === 0 && expiring.length === 0 && !locked) return state;

  const w: Work = {
    state,
    ctx,
    expiring,
    startProposals: proposals,
    diplomacy: state.diplomacy,
    proposals,
    intents: state.intents,
    treasury: new Map(state.nations.map((n) => [n.id, n.treasury ?? 0])),
    warCauses: new Map(),
    minorNations: state.minorNations,
  };
  const before = state.diplomacy;
  const proposalKind = (i: AnswerIntent) => expiring.find((p) => p.id === i.proposalId)?.kind;
  const overtures = (kind: Overture) => intents.filter((i): i is OvertureIntent => i.kind === kind);
  const withAnswers = (kind: ProposalKind) => intents.filter((i) => i.kind === kind || (i.kind === "answer" && proposalKind(i) === kind));

  resolvePeace(w, withAnswers("peace"));
  const owed: Declaration[] = [];
  resolveDuties(w, intents.filter((i): i is AnswerIntent => i.kind === "answer"), owed);
  resolveAllWars(w, overtures("war"), owed);
  resolveEstablished(w, overtures("consulate"));
  resolveEstablished(w, overtures("embassy"));
  resolveEstablished(w, overtures("pact"));
  resolveEmpire(w, overtures("empire"));
  resolveAlliances(w, withAnswers("alliance"));
  resolveGrants(
    w,
    intents.filter((i): i is GrantStopIntent => i.kind === "grant-stop"),
    intents.filter((i): i is GrantIntent => i.kind === "grant")
  );
  resolveTradePolicies(w, intents.filter((i): i is TradePolicyIntent => i.kind === "trade-policy"));
  emitRelationChanges(w, before);
  return finish(w);
};

/** The diplomacy phase, then the standing colony boycotts (FR-750). */
export const diplomacySystem: TurnSystem = (state: GameState, ctx: TurnContext): GameState =>
  enforceColonyBoycotts(diplomacyPhase(state, ctx), ctx.emit);

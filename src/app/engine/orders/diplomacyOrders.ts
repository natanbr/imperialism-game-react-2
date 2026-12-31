// Diplomacy orders (FR-161, FR-162). Validation reads the state; apply returns a new one that holds the
// order as an intent (FR-152) and has paid its cost; nothing of the target changes until the diplomacy
// phase resolves the turn's intents together (engine/systems/diplomacySystem.ts).
import type { CountryId, NationId } from "@/types/Common";
import type { GameState } from "@/types/GameState";
import { canAfford } from "../credit/account";
import type { Nation } from "@/types/Nation";
import type { PairDiplomacy } from "@/types/Diplomacy";
import type { AnswerIntent, DiplomacyIntent, GrantIntent, GrantStopIntent, OvertureIntent, TradePolicyIntent } from "@/types/Intent";
import { GRANT_AMOUNTS, OVERTURE_COST, SUBSIDY_PERCENTS } from "@/definisions/diplomacyRules";
import { addIntent, removeIntent } from "../turn/intents";
import { relationOf } from "../diplomacy/relations";
import { intentCost, isAnswerable, isDiplomacyIntent, isOverture, proposalsOf } from "../diplomacy/queries";
import { isGreatPower, isMinorNation } from "../world/countries";
import type {
  OrdinaryRejectReason,
  AnswerProposalOrder,
  DiplomacyOrder,
  GiveGrantOrder,
  ProposeOvertureOrder,
  SetTradePolicyOrder,
  ValidationResult,
  WithdrawOvertureOrder,
} from "./Order";

const OK: ValidationResult = { ok: true };
const reject = (reason: OrdinaryRejectReason): ValidationResult => ({ ok: false, reason });

/** The other country's diplomacy entry with the nation; undefined for an unknown id or the nation itself. */
function pairWith(state: GameState, nationId: NationId, targetId: unknown): PairDiplomacy | undefined {
  if (typeof targetId !== "string" || targetId === nationId) return undefined;
  if (!isGreatPower(state, targetId) && !isMinorNation(state, targetId)) return undefined;
  return relationOf(state, nationId, targetId);
}

type KindOf<K extends DiplomacyIntent["kind"]> = Extract<DiplomacyIntent, { kind: K }>;

/** This turn's intent of the nation of that kind toward the target (all intents in the state are this turn's). */
function intentOf<K extends Exclude<DiplomacyIntent["kind"], "answer">>(state: GameState, nationId: NationId, kind: K, targetId: CountryId): KindOf<K> | undefined {
  return state.intents.find((i): i is KindOf<K> => isDiplomacyIntent(i) && i.kind === kind && i.nationId === nationId && i.targetId === targetId);
}

/** FR-224 (M9 review F2): a minor that became a colony; its owner rules it, so no overture, grant or policy reaches it. */
const isColony = (state: GameState, countryId: CountryId): boolean => state.minorNations.some((m) => m.id === countryId && m.colonyOf !== undefined);

export function validateDiplomacyOrder(state: GameState, nation: Nation, order: DiplomacyOrder): ValidationResult {
  switch (order.kind) {
    case "proposeOverture":
      return validateOverture(state, nation, order);
    case "giveGrant":
      return validateGrant(state, nation, order);
    case "setTradePolicy":
      return validateTradePolicy(state, nation, order);
    case "withdrawOverture":
      return validateWithdraw(state, nation, order);
    case "answerProposal":
      return validateAnswer(state, nation, order);
  }
}

/** Already held: a consulate or embassy of the nation, the pair's pact or alliance (war and peace are checked apart). */
function held(pair: PairDiplomacy, overture: ProposeOvertureOrder["overture"], nationId: NationId): boolean {
  switch (overture) {
    case "consulate":
      return pair.consulates.includes(nationId);
    case "embassy":
      return pair.embassies.includes(nationId);
    case "pact":
      return pair.pact;
    case "alliance":
      return pair.alliance;
    default:
      return false;
  }
}

/**
 * FR-162: an unknown target, the nation itself, a pact with a Great Power or an alliance with a minor ->
 * invalid-target; war while at war or declared this turn -> already-in-place; peace while not at war ->
 * not-at-war; any other overture while at war -> at-war; held or ordered this turn -> already-in-place;
 * an embassy without a consulate -> needs-consulate; a pact or Join the Empire without an embassy -> needs-embassy; Join the
 * Empire to a Great Power -> invalid-target (below dark green it is placed and refused at End Turn, FR-1164); the cost
 * above available funds -> insufficient-funds (embassies require cash). A consulate or embassy "established before this turn" is one
 * in the state: the diplomacy phase is the only place that adds them. Any overture to a colony -> colony (FR-224).
 */
function validateOverture(state: GameState, nation: Nation, { overture, targetId }: ProposeOvertureOrder): ValidationResult {
  const pair = pairWith(state, nation.id, targetId);
  if (!pair || !isOverture(overture)) return reject("invalid-target");
  // FR-742: a minor taken under protection while at war stays at war; peace with it is still possible
  if (isColony(state, targetId) && !(overture === "peace" && pair.war)) return reject("colony");
  if ((overture === "pact" || overture === "empire") && !isMinorNation(state, targetId)) return reject("invalid-target");
  if (overture === "alliance" && !isGreatPower(state, targetId)) return reject("invalid-target");
  const ordered = intentOf(state, nation.id, overture, targetId) !== undefined;
  if (overture === "war") {
    if (pair.war || ordered) return reject("already-in-place");
    // FR-1669 (rules 07 [M p77]): on any country, reachable or not; a world without provinces has no war to fight
    return state.provinces?.length ? OK : reject("no-land-route");
  }
  if (overture === "peace") {
    if (!pair.war) return reject("not-at-war");
    return ordered ? reject("already-in-place") : OK;
  }
  if (pair.war) return reject("at-war");
  if (ordered || held(pair, overture, nation.id)) return reject("already-in-place");
  if (overture === "embassy" && !pair.consulates.includes(nation.id)) return reject("needs-consulate");
  if ((overture === "pact" || overture === "empire") && !pair.embassies.includes(nation.id)) return reject("needs-embassy");
  // FR-1164 (OC-45): placed at any relation; below dark green the minor refuses it at End Turn (FR-740's check there)
  return canAfford(nation, OVERTURE_COST[overture], overture === "embassy");
}

/**
 * FR-162: one of the four sizes, not at war, an embassy held, and available funds (a grant replaced this turn gives its amount
 * back first); never to a colony (FR-224).
 */
function validateGrant(state: GameState, nation: Nation, { targetId, amount, locked }: GiveGrantOrder): ValidationResult {
  const pair = pairWith(state, nation.id, targetId);
  if (!pair) return reject("invalid-target");
  if (isColony(state, targetId)) return reject("colony");
  if (!GRANT_AMOUNTS.includes(amount) || typeof locked !== "boolean") return reject("invalid-amount");
  if (pair.war) return reject("at-war");
  if (!pair.embassies.includes(nation.id)) return reject("needs-embassy");
  const refund = intentOf(state, nation.id, "grant", targetId)?.cost ?? 0;
  return canAfford(nation, amount - refund);
}

/**
 * FR-162, FR-171: a subsidy step (0 removes it); a subsidy above 0 needs peace and a consulate, a boycott needs nothing;
 * no policy toward a colony (FR-224: it trades with its owner alone).
 */
function validateTradePolicy(state: GameState, nation: Nation, { targetId, subsidyPercent, boycott, colonyBoycott }: SetTradePolicyOrder): ValidationResult {
  const pair = pairWith(state, nation.id, targetId);
  if (!pair) return reject("invalid-target");
  if (isColony(state, targetId)) return reject("colony");
  if (!SUBSIDY_PERCENTS.includes(subsidyPercent) || typeof boycott !== "boolean") return reject("invalid-amount");
  if (colonyBoycott !== undefined) {
    // FR-750: a colony boycott is a policy toward another Great Power (rules 07)
    if (typeof colonyBoycott !== "boolean") return reject("invalid-amount");
    if (!state.nations.some((n) => n.id === targetId)) return reject("invalid-target");
  }
  if (subsidyPercent > 0) {
    if (pair.war) return reject("at-war");
    if (!pair.consulates.includes(nation.id)) return reject("needs-consulate");
  }
  return OK;
}

/** FR-161, FR-162: something of this turn to take back, or for "grant" a standing locked grant not yet stopped. */
function validateWithdraw(state: GameState, nation: Nation, { overture, targetId }: WithdrawOvertureOrder): ValidationResult {
  const pair = pairWith(state, nation.id, targetId);
  if (!pair) return reject("invalid-target");
  if (overture === "grant") {
    if (intentOf(state, nation.id, "grant", targetId)) return OK;
    const standing = pair.lockedGrants[nation.id] !== undefined;
    return standing && !intentOf(state, nation.id, "grant-stop", targetId) ? OK : reject("invalid-target");
  }
  if (overture === "trade-policy") return intentOf(state, nation.id, "trade-policy", targetId) ? OK : reject("invalid-target");
  if (!isOverture(overture)) return reject("invalid-target");
  return intentOf(state, nation.id, overture, targetId) ? OK : reject("invalid-target");
}

/** FR-162: a proposal made to the nation on the turn before this one. */
function validateAnswer(state: GameState, nation: Nation, { proposalId }: AnswerProposalOrder): ValidationResult {
  const proposal = proposalsOf(state).find((p) => p.id === proposalId);
  return proposal && isAnswerable(state, proposal, nation.id) ? OK : reject("invalid-target");
}

// --- apply (the order is valid) ------------------------------------------------------------------

function charge(state: GameState, nationId: NationId, amount: number): GameState {
  if (amount === 0) return state;
  return { ...state, nations: state.nations.map((n) => (n.id === nationId ? { ...n, treasury: (n.treasury ?? 0) - amount } : n)) };
}

/** Removes the intent and gives its cost back. */
function takeBack(state: GameState, intent: DiplomacyIntent | undefined): GameState {
  if (!intent) return state;
  return charge(removeIntent(state, intent.id), intent.nationId, -intentCost(intent));
}

export function applyDiplomacyOrder(state: GameState, order: DiplomacyOrder): GameState {
  const { nationId } = order;
  switch (order.kind) {
    case "proposeOverture": {
      const cost = OVERTURE_COST[order.overture];
      const intent: Omit<OvertureIntent, "id" | "turn"> = { kind: order.overture, nationId, targetId: order.targetId, cost };
      return addIntent(charge(state, nationId, cost), intent);
    }
    case "giveGrant": {
      const replaced = takeBack(state, intentOf(state, nationId, "grant", order.targetId));
      const intent: Omit<GrantIntent, "id" | "turn"> = {
        kind: "grant",
        nationId,
        targetId: order.targetId,
        amount: order.amount,
        locked: order.locked,
        cost: order.amount,
      };
      return addIntent(charge(replaced, nationId, order.amount), intent);
    }
    case "setTradePolicy": {
      const previous = intentOf(state, nationId, "trade-policy", order.targetId);
      const replaced = takeBack(state, previous);
      // FR-750: an order without the field keeps the colony boycott ordered earlier this turn, as it keeps the standing one
      const colonyBoycott = order.colonyBoycott ?? previous?.colonyBoycott;
      const intent: Omit<TradePolicyIntent, "id" | "turn"> = {
        kind: "trade-policy",
        nationId,
        targetId: order.targetId,
        subsidyPercent: order.subsidyPercent,
        boycott: order.boycott,
        ...(colonyBoycott === undefined ? {} : { colonyBoycott }),
      };
      return addIntent(replaced, intent);
    }
    case "withdrawOverture": {
      const kind = order.overture;
      const thisTurn = kind === "grant" || kind === "trade-policy" || isOverture(kind) ? intentOf(state, nationId, kind, order.targetId) : undefined;
      if (thisTurn) return takeBack(state, thisTurn);
      // Only "grant" means more than "take back": with no grant this turn, the standing locked grant ends at End
      // Turn, no refund (FR-161). Any other withdrawal with nothing to take back changes nothing (validate refuses it).
      if (kind !== "grant") return state;
      const stop: Omit<GrantStopIntent, "id" | "turn"> = { kind: "grant-stop", nationId, targetId: order.targetId };
      return addIntent(state, stop);
    }
    case "answerProposal": {
      const previous = state.intents.find((i) => i.kind === "answer" && i.nationId === nationId && (i as AnswerIntent).proposalId === order.proposalId);
      const answer: Omit<AnswerIntent, "id" | "turn"> = { kind: "answer", nationId, proposalId: order.proposalId, accept: order.accept === true };
      return addIntent(previous ? removeIntent(state, previous.id) : state, answer);
    }
  }
}

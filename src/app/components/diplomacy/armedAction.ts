// FR-1107 to FR-1109 (owner's answer to card Q-24, 2026-12-11, "C": "map and flag switches view; to apply an action first
// click on the action to select (current map already selected our empire), change the icon of the mouse to the selected
// action, second click on map to apply the action"). A read of the views only: the action picked on our side, and what it
// would do to each country the map offers. The order itself is the same one the band's controls built before (FR-178,
// FR-422, FR-1073), so every rule and refusal stays the engine's.
import type { Order } from "@/engine";
import type { GameState } from "@/types/GameState";
import { DIPLOMACY_ART } from "../art/inkArt";
import { grantAsk, grantButtons, grantHelp, policyButtons, type ControlView, type CountryRowView, type GrantAsk } from "./diplomacyView";
import type { DiplomacyScreen } from "./worldMapView";

/** An action picked on our side: its screen and its control's label there ("Pact ($1,000)", "Give $1,000 once", "Subsidy 25%"). */
export interface ArmedAction {
  screen: DiplomacyScreen;
  label: string;
  /** Short, for the hint and the cursor's words: "Pact", "Give $1,000 once", "Subsidy 25%", "Boycott". */
  name: string;
  art: string;
  /** FR-416: what it costs and does, where that does not hang on the country (the map says it per country). */
  help?: string;
}

/** What the picked action does to one country. */
export interface ArmedTarget {
  control?: ControlView;
  /** Why it cannot be applied there; absent when it can. */
  refusal?: string;
  /** Declare war: FR-178's question comes first. */
  war?: boolean;
  /** FR-422: a grant that asks first. */
  ask?: GrantAsk;
  /** A subsidy step already in force there: nothing to order. */
  inForce?: boolean;
  /** A boycott toggle in force there: the click lifts it. */
  lifts?: boolean;
}

const overtureArt = (order: Order) => (order.kind === "proposeOverture" ? DIPLOMACY_ART[order.overture] : DIPLOMACY_ART.pact);

/** The controls the screen's palette offers, in the band's order, built for the first country that has the most. */
export function paletteOf(state: GameState, nationId: string, rows: readonly CountryRowView[], screen: DiplomacyScreen): ArmedAction[] {
  if (screen === "overtures") {
    const seen = new Map<string, ArmedAction>();
    for (const row of rows)
      for (const c of row.overtures) if (!seen.has(c.name)) seen.set(c.name, { screen, label: c.name, name: c.name, art: overtureArt(c.order), help: c.help });
    // The ladder of ties first, then the ends of a war, war last
    const order = ["Consulate", "Embassy", "Pact", "Alliance", "Join the Empire", "Propose peace", "Declare war"];
    const rank = (a: ArmedAction) => (order.indexOf(a.label) + order.length + 1) % (order.length + 1);
    return [...seen.values()].sort((a, b) => rank(a) - rank(b));
  }
  if (screen === "grants") {
    const row = rows[0];
    if (!row) return [];
    const give = grantButtons(state, nationId, row.id).map((b) => ({ screen, label: b.label, name: b.label, art: DIPLOMACY_ART.grant, help: grantHelp(b.amount, b.locked) }));
    return [...give, { screen, label: "Stop grant", name: "Stop grant", art: DIPLOMACY_ART.grant, help: "Stop grant: ends the grant we pay each turn." }];
  }
  if (screen === "policies") {
    const out: ArmedAction[] = [];
    const add = (label: string, art: string, help?: string) => {
      if (!out.some((a) => a.label === label)) out.push({ screen, label, name: label, art, help });
    };
    for (const row of rows) {
      const b = policyButtons(state, nationId, row);
      for (const s of b.steps)
        add(s.label, DIPLOMACY_ART.subsidy, s.value === 0 ? s.help : `${s.label}: we pay ${s.value}% of what we buy from the country; the map gives each country's cost.`);
      for (const t of [b.boycott, b.colonyBoycott, b.totalBoycott]) if (t) add(t.label, DIPLOMACY_ART.boycott);
    }
    return out;
  }
  return [];
}

/** What the picked action does to `row`'s country: its control there, or why there is none. */
export function armedTarget(state: GameState, nationId: string, row: CountryRowView, action: ArmedAction): ArmedTarget {
  const none = (refusal: string): ArmedTarget => ({ refusal });
  if (action.screen === "overtures") {
    const control = row.overtures.find((c) => c.name === action.label);
    if (!control) return none(`not offered to ${row.name}`);
    if (control.refusal) return { control, refusal: control.refusal };
    return { control, war: control.order.kind === "proposeOverture" && control.order.overture === "war" };
  }
  if (action.screen === "grants") {
    if (action.label === "Stop grant") {
      if (!row.stopGrant) return none(`we pay ${row.name} no standing grant`);
      return { control: row.stopGrant, refusal: row.stopGrant.refusal };
    }
    const button = grantButtons(state, nationId, row.id).find((b) => b.label === action.label);
    if (!button) return none(`not offered to ${row.name}`);
    if (button.refusal) return { control: button, refusal: button.refusal };
    return { control: button, ask: grantAsk(state, nationId, row.id, button.amount, button.locked) };
  }
  if (action.screen === "policies") {
    const b = policyButtons(state, nationId, row);
    const step = b.steps.find((s) => s.label === action.label);
    if (step) {
      if (step.refusal) return { control: step, refusal: step.refusal };
      return { control: step, inForce: step.pressed };
    }
    const toggle = [b.boycott, b.colonyBoycott, b.totalBoycott].find((t) => t?.label === action.label);
    if (!toggle) return none(`not possible toward ${row.name}`);
    return { control: toggle, refusal: toggle.refusal, lifts: toggle.pressed };
  }
  return none("no order on this screen");
}

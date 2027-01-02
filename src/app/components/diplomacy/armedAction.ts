// FR-1107 to FR-1109 (owner's answer to card Q-24, 2026-12-11), FR-1764 (owner 2027-01-02: "similar to original game after
// picking grant the mouse icon change to that grant and I can assign it to any country"). A read of the views only: the grant
// picked on the Grants screen, and what it would do to each country the map offers. Every rule and refusal is the engine's.
import type { GameState } from "@/types/GameState";
import type { GrantIntent } from "@/types/Intent";
import { money } from "../gameText";
import { grantAsk, grantButtons, grantHelp, type ControlView, type CountryRowView, type GrantAsk } from "./diplomacyView";
import type { DiplomacyIconName } from "./iconNames";

/** The grant picked: its control's label ("Give $1,000 once", "Stop grant"), which is also its name in the hints. */
export interface ArmedAction {
  label: string;
  icon: DiplomacyIconName;
  /** "$1,000", beside the picture on the pointer; none on Stop grant. */
  amount?: string;
  /** FR-416: what it costs and does. */
  help: string;
}

/** What the picked grant does to one country. */
export interface ArmedTarget {
  control?: ControlView;
  /** Why it cannot be given there; absent when it can. */
  refusal?: string;
  /** FR-422: a grant that asks first. */
  ask?: GrantAsk;
  /** The same grant was ordered there this turn: the click takes it back. */
  lifts?: boolean;
}

/** The Grants screen's eight grants and "Stop grant", in the original's order. */
export function grantPalette(state: GameState, nationId: string, rows: readonly CountryRowView[]): ArmedAction[] {
  const row = rows[0];
  if (!row) return [];
  return [
    ...grantButtons(state, nationId, row.id).map((b): ArmedAction => ({ label: b.label, icon: b.locked ? "grantLocked" : "grant", amount: money(b.amount), help: grantHelp(b.amount, b.locked) })),
    { label: "Stop grant", icon: "grantStop", help: "Stop grant: ends the grant we pay each turn." },
  ];
}

/** What the picked grant does to `row`'s country: its control there, or why there is none. */
export function armedTarget(state: GameState, nationId: string, row: CountryRowView, action: ArmedAction): ArmedTarget {
  if (action.label === "Stop grant") {
    if (!row.stopGrant) return { refusal: `we pay ${row.name} no standing grant` };
    return { control: row.stopGrant, refusal: row.stopGrant.refusal };
  }
  const button = grantButtons(state, nationId, row.id).find((b) => b.label === action.label);
  if (!button) return { refusal: `not offered to ${row.name}` };
  const now = state.intents.find((i) => i.nationId === nationId && i.kind === "grant" && (i as GrantIntent).targetId === row.id) as GrantIntent | undefined;
  if (now && now.amount === button.amount && now.locked === button.locked)
    return { control: { label: "Take back", name: button.label, order: { kind: "withdrawOverture", nationId, overture: "grant", targetId: row.id } }, lifts: true };
  if (button.refusal) return { control: button, refusal: button.refusal };
  return { control: button, ask: grantAsk(state, nationId, row.id, button.amount, button.locked) };
}

/**
 * FR-1683 (owner 2026-12-11: never offer a disallowed action): the grants that no country can take now, each with the reason
 * closest to being met (money), else the one most countries give.
 */
export function blockedGrants(state: GameState, nationId: string, rows: readonly CountryRowView[], palette: readonly ArmedAction[]): Record<string, string> {
  const CLOSEST = ["not enough money", "withdraw this turn's grant first"];
  return Object.fromEntries(
    palette.flatMap((action): [string, string][] => {
      const said = new Map<string, number>();
      for (const row of rows) {
        const { refusal } = armedTarget(state, nationId, row, action);
        if (refusal === undefined) return [];
        said.set(refusal, (said.get(refusal) ?? 0) + 1);
      }
      if (action.label === "Stop grant") return [[action.label, CLOSEST.find((r) => said.has(r)) ?? "we pay no standing grant"]];
      return [[action.label, CLOSEST.find((r) => said.has(r)) ?? [...said].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "no country can take it now"]];
    })
  );
}

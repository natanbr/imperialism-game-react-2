// FR-736: what the Sea Battle report shows of one naval engagement, from its event alone (a view; no engine call).
import { isWarship, WARSHIPS, type WarshipType } from "@/definisions/ships";
import { eventText, navalOutcomeText, type NavalEngagementEvent } from "../gameText";

/** A ship's fate in the battle: its mark in the report (FR-737). */
export type ShipFate = "sunk" | "damaged" | "unharmed";

export interface SeaBattleShipView {
  id: string;
  /** "Frigate", "Ship-of-the-Line"; the type id for a ship the remake does not build. */
  name: string;
  /** Its picture's key, for a ship the Shipyard builds. */
  warship?: WarshipType;
  hullBefore: number;
  hullAfter: number;
  /** The full hull of its type (WARSHIPS), so the bar shows wear from earlier battles too. */
  hull: number;
  fate: ShipFate;
  /** "Sunk", "4 damage, 31 of 35 hull left", "Unharmed, 35 of 35 hull". */
  text: string;
}

export interface SeaBattleSideView {
  nationId: string;
  name: string;
  /** Firepower still afloat at the end. */
  firepower: number;
  /** Undefined for a report saved before the ship list (FR-552). */
  ships?: SeaBattleShipView[];
  /** "2 ships sunk, 1 damaged", "No losses". */
  losses?: string;
}

export interface SeaBattleView {
  /** "Sea Battle off Pellis". */
  title: string;
  /** "Pellis, North Sea, 3 rounds": where, and how long when the record says. */
  place: string;
  /** From the player's side: "Victory at Sea!", "Defeat at Sea!", "Drawn Battle"; an observer reads who won. */
  resultText: string;
  tone: "won" | "lost" | "even";
  /** Who holds the approach, the loser's retreat and the landing (FR-556's words). */
  outcome: string;
  /** The player's side first when the player fought; else as the engine lists them. */
  sides: SeaBattleSideView[];
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function shipView(ship: NonNullable<NavalEngagementEvent["sides"][number]["ships"]>[number]): SeaBattleShipView {
  const warship = isWarship(ship.type) ? ship.type : undefined;
  const hull = warship ? Math.max(WARSHIPS[warship].hull, ship.hullBefore) : ship.hullBefore;
  const fate: ShipFate = ship.hullAfter <= 0 ? "sunk" : ship.hullAfter < ship.hullBefore ? "damaged" : "unharmed";
  const text =
    fate === "sunk" ? "Sunk"
    : fate === "damaged" ? `${ship.hullBefore - ship.hullAfter} damage, ${ship.hullAfter} of ${hull} hull left`
    : `Unharmed, ${ship.hullAfter} of ${hull} hull`;
  return { id: ship.id, name: warship ? WARSHIPS[warship].name : ship.type, warship, hullBefore: ship.hullBefore, hullAfter: Math.max(0, ship.hullAfter), hull, fate, text };
}

function lossesText(ships: SeaBattleShipView[]): string {
  const sunk = ships.filter((s) => s.fate === "sunk").length;
  const damaged = ships.filter((s) => s.fate === "damaged").length;
  if (!sunk && !damaged) return "No losses";
  return [sunk && `${plural(sunk, "ship")} sunk`, damaged && `${sunk ? damaged : plural(damaged, "ship")} damaged`].filter(Boolean).join(", ");
}

export function seaBattleView(event: NavalEngagementEvent, playerId: string, nameOf: (id: string) => string, seaName?: string): SeaBattleView {
  const fought = event.sides.some((side) => side.nationId === playerId);
  const ordered = fought ? [...event.sides].sort((a, b) => Number(b.nationId === playerId) - Number(a.nationId === playerId)) : [...event.sides];
  const sides = ordered.map((side): SeaBattleSideView => {
    const ships = side.ships?.map(shipView);
    return { nationId: side.nationId, name: nameOf(side.nationId), firepower: side.firepower, ships, losses: ships && lossesText(ships) };
  });
  const winner = event.winnerId;
  const resultText = !winner ? "Drawn Battle" : !fought ? `${nameOf(winner)} Won` : winner === playerId ? "Victory at Sea!" : "Defeat at Sea!";
  const tone = !winner || !fought ? "even" : winner === playerId ? "won" : "lost";
  // A report saved before rounds were recorded keeps its News line's own words
  const outcome = event.rounds === undefined ? eventText(event, nameOf) ?? "" : navalOutcomeText(event, nameOf);
  const province = nameOf(event.provinceId);
  const place = [province, seaName, event.rounds !== undefined && plural(event.rounds, "round")].filter(Boolean).join(", ");
  return { title: `Sea Battle off ${province}`, place, resultText, tone, outcome, sides };
}

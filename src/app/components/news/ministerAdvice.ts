import { adjacentProvinces, armiesIn, capitalProvinceOf, countryName, defenceOf, militaryStrength, strength, warActive, type GameEvent } from "@/engine";
import type { GameState } from "@/types/GameState";

/** The ministers who speak in the game (the advice and the reward cards); each has a portrait (MINISTER_ART, FR-932). */
export type Minister = "Foreign Minister" | "Defense Minister";

/** One card of advice in the Imperial Times (rules 11 section 9: "card over the Imperial Times: minister portrait ... text"). */
export interface MinisterAdvice {
  minister: Minister;
  title: string;
  text: string;
}

/**
 * FR-658 to FR-660: the ministers' advice to `viewerId` at the start of its turn, read from the resolved turn's events
 * and the settled state. Every input is public (NR-043): a declaration of war, the FR-204 strength of every Great Power
 * (all regiments are visible, Q32) and the armies standing next to our capital. In this order:
 * - FR-658 "Prepare for Battle" (rules 07): a power declared war on us last turn, one card per declaration.
 * - FR-659 "Strengthen the Army" (rules 08): a Great Power's army is more than twice ours; one card, naming the strongest.
 * - FR-660 "Capitol in Danger!" (rules 08): the regiments of countries at war with us in the provinces bordering our
 *   capital province are stronger (FR-204) than its garrison's FR-226 defence, fort included.
 */
export function ministerAdvice(game: GameState, viewerId: string, events: readonly GameEvent[]): MinisterAdvice[] {
  const name = (id: string) => countryName(game, id) ?? game.provinces.find((p) => p.id === id)?.name ?? id;
  const advice: MinisterAdvice[] = [];
  for (const e of events) {
    if (e.type === "war-declared" && e.targetId === viewerId && e.nationId !== viewerId) {
      advice.push({ minister: "Foreign Minister", title: "Prepare for Battle", text: `Diplomacy has failed: ${name(e.nationId)} has declared war on us.` });
    }
  }

  const ours = militaryStrength(game, viewerId);
  const rivals = game.nations
    .filter((n) => n.id !== viewerId && militaryStrength(game, n.id) > 2 * ours)
    .sort((a, b) => militaryStrength(game, b.id) - militaryStrength(game, a.id));
  if (rivals.length > 0) {
    advice.push({ minister: "Defense Minister", title: "Strengthen the Army", text: `${rivals[0].name}'s army is more than twice the size of ours.` });
  }

  const capital = capitalProvinceOf(game, viewerId);
  if (capital) {
    const hostile = adjacentProvinces(game, capital.id).flatMap((p) =>
      armiesIn(game, p.id).filter((a) => a.ownerId !== viewerId && warActive(game, viewerId, a.ownerId)).map((a) => ({ province: p, army: a }))
    );
    const threat = strength(hostile.flatMap((h) => h.army.regiments));
    if (threat > 0 && threat > defenceOf(game, capital.id)) {
      const places = [...new Set(hostile.map((h) => h.province.name))].join(" and ");
      advice.push({ minister: "Defense Minister", title: "Capitol in Danger!", text: `Hostile forces in ${places} outnumber our garrison in ${capital.name}.` });
    }
  }
  return advice;
}

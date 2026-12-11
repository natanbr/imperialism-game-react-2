// FR-1101, FR-1103 (roadmap I1, I3; owner 2026-12-10 "when I click on the other countries, it should show the views from
// that country point of view"): the read-only band of another country's side, by screen. Standing facts only: a country's
// orders of this turn are its own, and grants paid to it by others are not shown (owner: "don't show what other
// countries grants do"). No React, no store.
import { countryName, minorDemand, minorOffers, relationOf, type CountryId } from "@/engine";
import type { GameState } from "@/types/GameState";
import type { TradeCommodity } from "@/types/Market";
import { money } from "../gameText";
import { relationText } from "./diplomacyView";
import { MAJOR_EXPORTS, type DiplomacyScreen } from "./worldMapView";
import { industryWordOf, militaryWordOf, type MilitaryWord } from "../market/diplomaticMapView";

/** One line of a part of the band: a country and what holds between it and the subject. */
export interface SubjectLine {
  id: CountryId;
  name: string;
  text: string;
  /** The relation level (0 to 8) for Relationships' swatch. */
  level?: number;
}

/** A titled part of the band ("At war with", "Allies", ...); empty parts are left out. */
export interface SubjectPart {
  title: string;
  lines: SubjectLine[];
}

export interface SubjectBandView {
  id: CountryId;
  name: string;
  kind: "Great Power" | "Minor nation";
  /** Information: its strength against ours (FR-908's word) and its provinces; absent on the other screens. */
  facts: { term: string; value: string }[];
  parts: SubjectPart[];
  /** Trade, a minor nation: what it sells (largest first) and what it wants to buy. */
  exports: TradeCommodity[];
  imports: TradeCommodity[];
}

const byName = (a: SubjectLine, b: SubjectLine) => a.name.localeCompare(b.name);
const largest = (amounts: Partial<Record<TradeCommodity, number>>): TradeCommodity[] =>
  (Object.entries(amounts) as [TradeCommodity, number | undefined][])
    .filter(([, units]) => (units ?? 0) > 0)
    .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0) || a[0].localeCompare(b[0]))
    .slice(0, MAJOR_EXPORTS)
    .map(([good]) => good);

/** Every other country, Great Powers first, each with its pair (undefined where the two have no relations). */
function others(game: GameState, subject: CountryId) {
  return [...game.nations.map((n) => n.id), ...game.minorNations.map((m) => m.id)]
    .filter((id) => id !== subject)
    .map((id) => ({ id, name: countryName(game, id) ?? id, pair: relationOf(game, subject, id) }));
}

function diplomaticParts(game: GameState, subject: CountryId): SubjectPart[] {
  const all = others(game, subject);
  const line = (id: CountryId, name: string, text: string): SubjectLine => ({ id, name, text });
  const ruler = game.minorNations.find((m) => m.id === subject)?.colonyOf;
  const parts: SubjectPart[] = [
    { title: "At war with", lines: all.filter((o) => o.pair?.war).map((o) => line(o.id, o.name, `since turn ${o.pair!.war!.since}`)) },
    { title: "Allies", lines: all.filter((o) => o.pair?.alliance).map((o) => line(o.id, o.name, "alliance")) },
    { title: "Pacts", lines: all.filter((o) => o.pair?.pact).map((o) => line(o.id, o.name, "non-aggression pact")) },
    { title: "Colonies", lines: game.minorNations.filter((m) => m.colonyOf === subject).map((m) => line(m.id, m.name, "joined the empire")) },
    { title: "Colony of", lines: ruler ? [line(ruler, countryName(game, ruler) ?? ruler, "its ruler")] : [] },
    { title: "Embassies", lines: all.filter((o) => o.pair?.embassies.includes(subject)).map((o) => line(o.id, o.name, "embassy")) },
    {
      title: "Consulates",
      lines: all.filter((o) => o.pair?.consulates.includes(subject) && !o.pair.embassies.includes(subject)).map((o) => line(o.id, o.name, "consulate")),
    },
  ];
  return parts.map((p) => ({ ...p, lines: [...p.lines].sort(byName) })).filter((p) => p.lines.length > 0);
}

function relationshipParts(game: GameState, subject: CountryId): SubjectPart[] {
  const all = others(game, subject).filter((o) => o.pair);
  const levelOf = (points: number) => Math.floor(points / 10);
  const relations = all
    .map((o) => ({ id: o.id, name: o.name, level: levelOf(o.pair!.points), text: relationText(levelOf(o.pair!.points)) }))
    .sort((a, b) => b.level - a.level || a.name.localeCompare(b.name));
  const grants = all
    .filter((o) => o.pair!.lockedGrants[subject])
    .map((o) => ({ id: o.id, name: o.name, text: `${money(o.pair!.lockedGrants[subject]!)} each turn` }))
    .sort(byName);
  return [
    { title: "Grants it pays", lines: grants },
    { title: "Relations", lines: relations },
  ].filter((p) => p.lines.length > 0);
}

function tradeParts(game: GameState, subject: CountryId): SubjectPart[] {
  const all = others(game, subject).filter((o) => o.pair);
  const subsidies = all
    .filter((o) => (o.pair!.subsidies[subject] ?? 0) > 0)
    .map((o) => ({ id: o.id, name: o.name, text: `subsidy ${o.pair!.subsidies[subject]}%` }));
  const boycotts = all
    .filter((o) => o.pair!.boycotts.includes(subject) || o.pair!.colonyBoycotts?.includes(subject))
    .map((o) => {
      const own = o.pair!.boycotts.includes(subject);
      const colonies = o.pair!.colonyBoycotts?.includes(subject) ?? false;
      return { id: o.id, name: o.name, text: own && colonies ? "total boycott" : own ? "boycott" : "colony boycott" };
    });
  const boycottedBy = all.filter((o) => o.pair!.boycotts.includes(o.id)).map((o) => ({ id: o.id, name: o.name, text: "boycotts it" }));
  return [
    { title: "Subsidies it gives", lines: subsidies.sort(byName) },
    { title: "Its boycotts", lines: boycotts.sort(byName) },
    { title: "Boycotted by", lines: boycottedBy.sort(byName) },
  ].filter((p) => p.lines.length > 0);
}

/** FR-1103: the read-only band for `subject` on `screen`, seen by `viewer` (whose strength the Military word compares). */
export function subjectBand(game: GameState, viewer: CountryId, subject: CountryId, screen: DiplomacyScreen): SubjectBandView {
  const minor = game.minorNations.find((m) => m.id === subject);
  const kind = minor ? "Minor nation" : "Great Power";
  const name = countryName(game, subject) ?? subject;
  const facts: SubjectBandView["facts"] = [];
  if (screen === "info") {
    facts.push({ term: "Provinces", value: String(game.provinces.filter((p) => p.ownerId === subject).length) });
    if (!minor?.colonyOf) {
      const word: MilitaryWord = militaryWordOf(game, subject, viewer);
      facts.push({ term: "Military", value: word });
    }
    // FR-1167: a Great Power's Industry word against the viewer's (a minor has no industry)
    if (!minor) facts.push({ term: "Industry", value: industryWordOf(game, subject, viewer) });
  }
  const parts = screen === "overtures" ? diplomaticParts(game, subject) : screen === "grants" ? relationshipParts(game, subject) : screen === "policies" ? tradeParts(game, subject) : [];
  const trade = (screen === "policies" || screen === "info") && minor && !minor.colonyOf;
  return {
    id: subject,
    name,
    kind,
    facts,
    parts,
    exports: trade ? largest(minorOffers(game, subject)) : [],
    imports: trade && screen === "policies" ? largest(minorDemand(game, subject)) : [],
  };
}

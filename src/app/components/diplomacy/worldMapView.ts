// FR-1067 to FR-1069 (G12): what the Diplomacy screen's world map draws on each of its four screens, derived from the game.
// No React, no store: the map renders these countries. Only settled facts and this turn's own orders (the policy and
// grant the player ordered) enter it, as on the Board of Trade's maps (FR-651).
import { type Order, type Overture, countryName, favouritePartner, firstOpenPartner, marketModeOf, relationOf } from "@/engine";
import type { TradeCommodity } from "@/types/Market";
import { FLAG_MAP_COLORS, MAP_MINOR_LAND, relationColor } from "@/styles/theme";
import type { GameState } from "@/types/GameState";
import { money } from "../gameText";
import { militaryWordOf, POLITICAL_FILLS, UNKNOWN_FILL, type MilitaryWord } from "../market/diplomaticMapView";
import type { CountryRowView } from "./diplomacyView";
import { subsidyIcon, type DiplomacyIconName } from "./iconNames";

/** The screens of the Diplomacy screen (FR-1067), in the original's order. */
export type DiplomacyScreen = "info" | "overtures" | "grants" | "policies" | "military";

/**
 * FR-1760 (owner's picks 2027-01-02; before, FR-1100): Information, Treaties, Grants and Trade, and Military, which the
 * original's Diplomacy does not have.
 */
export const DIPLOMACY_SCREENS: readonly { id: DiplomacyScreen; label: string }[] = [
  { id: "info", label: "Information" },
  { id: "overtures", label: "Treaties" },
  { id: "grants", label: "Grants" },
  { id: "policies", label: "Trade" },
  // FR-1104 (roadmap I4, owner 2026-12-10): not in the original; provinces, regiments and squadrons
  { id: "military", label: "Military" },
];

export const screenLabel = (screen: DiplomacyScreen): string => DIPLOMACY_SCREENS.find((s) => s.id === screen)!.label;

/** A small picture at a country on the map (FR-1069): its words are its tooltip; `text` is drawn beside it ("25%"). */
export interface MapBadge {
  kind: "consulate" | "embassy" | "war" | "alliance" | "pact" | "peace" | "empire" | "grant" | "subsidy" | "boycott" | "colonyBoycott" | "theyBoycott" | "sells" | "buys" | "offer";
  icon: DiplomacyIconName;
  title: string;
  /** FR-1766: a seller's badge shows the good itself in place of the icon. */
  good?: TradeCommodity;
  text?: string;
  /** FR-1685: ordered this turn, not in force yet: drawn in a broken ring. */
  ordered?: true;
  /** FR-1689: we cannot trade with this trader: faint, with the picture of what stands in the way. */
  barred?: DiplomacyIconName;
  /** The order that takes it back, sent by a click on the badge; absent where it cannot be. */
  withdraw?: { label: string; what: string; order: Order };
}

export interface WorldMapCountry {
  id: string;
  name: string;
  fill: string;
  home: boolean;
  /** A click shows the country's page (FR-1761), our own too; only the country whose view is shown takes none. */
  selectable: boolean;
  /** The land's accessible name: the name and the screen's words (FR-1068, FR-1069). */
  label: string;
  badges: MapBadge[];
  /** FR-1766: it does not trade the good picked: drawn pale. */
  dim?: true;
}

/** FR-1068: a Great Power's clear flag colour, by its palette slot as its FR-564 mark (an eighth wraps round). */
export function flagMapColour(game: Pick<GameState, "nations">, nationId: string): string | undefined {
  const nation = game.nations.find((n) => n.id === nationId);
  if (!nation) return undefined;
  const slot = Number.isInteger(nation.colorSlot) && nation.colorSlot >= 1 ? nation.colorSlot - 1 : 0;
  return FLAG_MAP_COLORS[slot % FLAG_MAP_COLORS.length];
}

/** FR-1068: a colony is its ruler's flag colour mixed half into the minors' parchment. */
export const colonyFill = (rulerColour: string): string => `color-mix(in srgb, ${rulerColour} 50%, ${MAP_MINOR_LAND})`;

/** FR-1068: the flag-colour fill of any country: a Great Power's flag colour, a colony's mix, a free minor's parchment. */
export function flagFill(game: GameState, id: string): string {
  const power = flagMapColour(game, id);
  if (power) return power;
  const ruler = game.minorNations.find((m) => m.id === id)?.colonyOf;
  const rulerColour = ruler === undefined ? undefined : flagMapColour(game, ruler);
  return rulerColour ? colonyFill(rulerColour) : MAP_MINOR_LAND;
}

const BADGE_ICON: Record<Exclude<MapBadge["kind"], "subsidy" | "sells" | "buys">, DiplomacyIconName> = {
  consulate: "consulate", embassy: "embassy", war: "war", alliance: "alliance", pact: "pact", peace: "peace", empire: "empire",
  grant: "grantLocked", boycott: "boycott", colonyBoycott: "colonyBoycott", theyBoycott: "boycott", offer: "offer",
};
const badge = (kind: keyof typeof BADGE_ICON, title: string): MapBadge => ({ kind, icon: BADGE_ICON[kind], title });

/** The screen an order of this turn belongs to. */
const screenOf = (icon: DiplomacyIconName): DiplomacyScreen =>
  icon.startsWith("grant") ? "grants" : icon.startsWith("subsidy") || /boycott/i.test(icon) ? "policies" : "overtures";

/**
 * FR-1685 (the original draws an overture on its country as soon as it is ordered; owner 2026-12-30: "I would prefer to see
 * it directly on the map"): what was ordered toward the country this turn: every order on Information, each other screen its own.
 */
function orderedBadges(row: CountryRowView | undefined, screen: DiplomacyScreen): MapBadge[] {
  return (row?.ordered ?? []).flatMap((order): MapBadge[] => {
    const { icon, text, costText, withdraw } = order;
    const at = screenOf(icon);
    if (screen !== "info" && screen !== at) return [];
    const kind = at === "grants" ? "grant" : at === "policies" ? (icon.startsWith("subsidy") ? "subsidy" : icon === "colonyBoycott" ? icon : "boycott") : (icon as Overture);
    const figure = at === "grants" ? /\$[\d,]*\d/.exec(text)?.[0] : at === "policies" ? /subsidy (\d+%)/.exec(text)?.[1] : undefined;
    const back = withdraw && withdraw.refusal === undefined ? { label: `${withdraw.label} (${row!.name})`, order: withdraw.order, what: `${text} (${row!.name})` } : undefined;
    return [{ kind, icon, title: [`${row!.name}: ${text}`, costText, ...(back ? ["Click to take it back"] : [])].join(" · "), text: figure, ordered: true, withdraw: back }];
  });
}

function colonyWords(game: GameState, viewer: string, id: string, ours = true): string | undefined {
  const ruler = game.minorNations.find((m) => m.id === id)?.colonyOf;
  if (ruler === undefined) return undefined;
  return ruler === viewer && ours ? "our colony" : `Colony of ${countryName(game, ruler) ?? ruler}`;
}

/** The status words and badges of the Diplomatic overtures map (FR-1069). */
function overturesOf(game: GameState, viewer: string, id: string, ours = true): { words: string[]; badges: MapBadge[] } {
  const colony = colonyWords(game, viewer, id, ours);
  const their = ours ? "Our" : "Their";
  const pair = relationOf(game, viewer, id);
  const badges: MapBadge[] = [];
  const offices: string[] = [];
  if (pair?.consulates.includes(viewer)) offices.push("Consulate");
  if (pair?.embassies.includes(viewer)) offices.push("Embassy");
  const office = pair?.embassies.includes(viewer) ? badge("embassy", `${their} embassy`) : pair?.consulates.includes(viewer) ? badge("consulate", `${their} consulate`) : undefined;
  const officeWords = offices.length ? [`${their.toLowerCase()} offices there: ${offices.join(", ")}`] : [];
  // A colony shows its empire badge and, beside it, our office there
  if (colony) return { words: [colony, ...officeWords], badges: [badge("empire", colony === "our colony" ? "Our colony" : colony), ...(office ? [office] : [])] };
  if (!pair) return { words: ["No relations"], badges: [] };
  if (office) badges.push(office);
  const status = pair.war ? "War" : pair.alliance ? "Alliance" : pair.pact ? "Pact" : "Peace";
  if (pair.war) badges.push(badge("war", `At war since turn ${pair.war.since}`));
  else if (pair.alliance) badges.push(badge("alliance", "Alliance"));
  else if (pair.pact) badges.push(badge("pact", "Pact"));
  return { words: [status, ...officeWords], badges };
}

/** The words and badges of the Foreign grants map (FR-1069): the relation, our embassy, a standing grant. */
function grantsOf(game: GameState, viewer: string, row: CountryRowView): { words: string[]; badges: MapBadge[] } {
  const pair = relationOf(game, viewer, row.id);
  const words = [row.relationText];
  const badges: MapBadge[] = [];
  if (pair?.embassies.includes(viewer)) {
    words.push("our embassy");
    badges.push(badge("embassy", "Our embassy"));
  }
  const grant = pair?.lockedGrants[viewer];
  if (grant) {
    words.push(`grant ${money(grant)} each turn`);
    badges.push(badge("grant", `Grant ${money(grant)} each turn`));
  }
  return { words, badges };
}

/**
 * The words and badges of the Trade map (FR-1069; FR-1101 adds their boycott of the subject): the policy, a total boycott
 * (a boycott and a colony boycott on the same country, rules 06 section 7.5) named as such.
 */
function policiesOf({ policy, theyBoycott, ours = true }: { policy: CountryRowView["policy"]; theyBoycott: boolean; ours?: boolean }): { words: string[]; badges: MapBadge[] } {
  const { subsidyPercent, boycott, colonyBoycott } = policy;
  const words: string[] = [];
  const badges: MapBadge[] = [];
  if (subsidyPercent > 0) {
    words.push(`subsidy ${subsidyPercent}%`);
    badges.push({ kind: "subsidy", icon: subsidyIcon(subsidyPercent), title: `${ours ? "Our subsidy" : "Subsidy"} ${subsidyPercent}%`, text: `${subsidyPercent}%` });
  }
  if (boycott && colonyBoycott) words.push("total boycott");
  else if (boycott) words.push("boycott");
  else if (colonyBoycott) words.push("colony boycott");
  if (boycott) badges.push(badge("boycott", ours ? "We boycott them" : "Boycott"));
  if (colonyBoycott) badges.push(badge("colonyBoycott", ours ? "Our colonies boycott them" : "Colony boycott"));
  if (theyBoycott) {
    words.push(ours ? "they boycott us" : "they boycott back");
    badges.push(badge("theyBoycott", ours ? "They boycott us" : "They boycott this country"));
  }
  if (words.length === 0) words.push("no subsidy");
  return { words, badges };
}

/** The pair's relation swatch, or the unknown fill where the two have no relations (two minors). */
function relationFill(game: GameState, a: string, b: string): string {
  const pair = relationOf(game, a, b);
  return pair ? relationColor(Math.floor(pair.points / 10)) : UNKNOWN_FILL;
}

/**
 * FR-1101 (roadmap I1, I3): the Grants map's fill from the subject's side: dark grey at war (the political map's war
 * colour), else the scale of feelings; the unknown fill where there are no relations.
 */
function feelingsFill(game: GameState, subject: string, id: string): string {
  return relationOf(game, subject, id)?.war ? POLITICAL_FILLS.War : relationFill(game, subject, id);
}

/** FR-1763: the Treaties map's fill: war, alliance, pact and colony in their own colour, every other land the parchment. */
function treatyFill(game: GameState, subject: string, id: string): string {
  if (game.minorNations.find((m) => m.id === id)?.colonyOf !== undefined) return flagFill(game, id);
  const pair = relationOf(game, subject, id);
  return pair?.war ? POLITICAL_FILLS.War : pair?.alliance ? POLITICAL_FILLS.Alliance : pair?.pact ? POLITICAL_FILLS.Pact : MAP_MINOR_LAND;
}

/** FR-1101: the standing grant the subject pays, from its side (another country's view shows its own grants only). */
function standingGrantsOf(game: GameState, subject: string, id: string): { words: string[]; badges: MapBadge[] } {
  const pair = relationOf(game, subject, id);
  const level = pair ? Math.floor(pair.points / 10) : undefined;
  const words = [level === undefined ? "No relations" : `relation level ${level + 1} of 9`];
  const badges: MapBadge[] = [];
  if (pair?.embassies.includes(subject)) badges.push(badge("embassy", "Their embassy"));
  const grant = pair?.lockedGrants[subject];
  if (grant) {
    words.push(`grant ${money(grant)} each turn`);
    badges.push(badge("grant", `Grant ${money(grant)} each turn`));
  }
  return { words, badges };
}

/** FR-1101: the standing trade policy the subject holds toward a country, and that country's boycott of it. */
function standingPolicyOf(game: GameState, subject: string, id: string): { words: string[]; badges: MapBadge[] } {
  const pair = relationOf(game, subject, id);
  const subsidy = pair?.subsidies[subject] ?? 0;
  return policiesOf({
    policy: { subsidyPercent: subsidy, boycott: pair?.boycotts.includes(subject) ?? false, colonyBoycott: pair?.colonyBoycotts?.includes(subject) ?? false },
    theyBoycott: pair?.boycotts.includes(id) ?? false,
    ours: false,
  });
}

/**
 * FR-1068, FR-1069, FR-1101: every country of the map on `screen` seen from `subject`'s side (FR-1101, roadmap I1: our own
 * country by default), the Great Powers first: its fill (flag colours on Information and Trade, the treaties' own on Treaties,
 * the scale of feelings with war in dark grey on Grants), its accessible name and its badges. `rows` are the Diplomacy
 * screen's rows (`diplomacyRows`): from our side they give this turn's ordered policy and grant. From another country's
 * side only standing facts show (its orders are its own). From ours, a country whose offer waits for an answer has a letter.
 */
export function worldMapCountries(
  game: GameState,
  viewer: string,
  screen: DiplomacyScreen,
  rows: readonly CountryRowView[],
  subject: string = viewer
): WorldMapCountry[] {
  const ours = subject === viewer;
  return [...game.nations, ...game.minorNations].map(({ id }) => {
    const name = countryName(game, id) ?? id;
    const home = id === subject;
    if (home) {
      const label = ours ? `${name}, Home` : `${name}, the country seen`;
      return { id, name, home, selectable: ours, label, badges: [], fill: flagFill(game, id) };
    }
    const row = rows.find((r) => r.id === id);
    const power = game.nations.some((n) => n.id === id);
    let words: string[];
    let badges: MapBadge[] = [];
    let fill = flagFill(game, id);
    const colony = colonyWords(game, subject, id, ours);
    if (screen === "overtures") {
      ({ words, badges } = overturesOf(game, subject, id, ours));
      fill = treatyFill(game, subject, id);
    } else if (screen === "grants") {
      ({ words, badges } = ours && row ? grantsOf(game, viewer, row) : standingGrantsOf(game, subject, id));
      fill = feelingsFill(game, subject, id);
    } else if (screen === "policies") {
      if (colony) ({ words, badges } = { words: [colony], badges: [] });
      else if (ours && row) ({ words, badges } = policiesOf({ policy: row.policy, theyBoycott: relationOf(game, viewer, id)?.boycotts.includes(id) ?? false }));
      else ({ words, badges } = standingPolicyOf(game, subject, id));
    } else words = [colony ?? (power ? "Great Power" : "Minor nation")];
    // FR-1685: our own side's map shows what we ordered there this turn
    if (ours) {
      const ordered = orderedBadges(row, screen);
      // An ordered trade policy replaces the standing one: its one badge stands for both
      if (screen === "policies" && ordered.length > 0) badges = badges.filter((b) => b.kind === "theyBoycott");
      badges = [...badges, ...ordered];
      // FR-410, FR-1761: the offer that waits for our answer
      if (row && row.offers.length > 0) badges = [badge("offer", row.offers.map((o) => o.text).join(". ")), ...badges];
    }
    const selectable = ours ? row !== undefined : true;
    return { id, name, home, selectable, label: [name, ...words].join(", "), badges, fill };
  });
}

/** FR-1762: what the country's page adds to its row: the Military word, and the Great Power a free minor trades with first. */
export interface CountryInfo {
  /** FR-908's word against our strength; absent for a colony, counted under its ruler. */
  military?: MilitaryWord;
  favoured?: { id: string; name: string; us: boolean };
}

/** The most goods a side lists (`subjectView`). */
export const MAJOR_EXPORTS = 4;

export function countryInfo(game: GameState, viewer: string, id: string): CountryInfo {
  const minor = game.minorNations.find((m) => m.id === id);
  if (minor?.colonyOf !== undefined) return {};
  const military = militaryWordOf(game, id, viewer);
  if (!minor || marketModeOf(game) !== "partners") return { military };
  // FR-1503: the one the trade phase deals with first, as the Foreign Minister counts (FR-1501); with no partner open yet (no
  // consulate anywhere, as at the start), the ranking's first
  const favoured = firstOpenPartner(game, id) ?? favouritePartner(game, id);
  if (favoured === undefined) return { military };
  return { military, favoured: { id: favoured, name: countryName(game, favoured) ?? favoured, us: favoured === viewer } };
}

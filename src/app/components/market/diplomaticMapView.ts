import { countryName, militaryStrength, ordinal, relationLevel, relationOf, scoreOf } from "@/engine";
import type { RankRecord } from "@/store/rankHistory";
import { MILITARY_COLORS, relationColor } from "@/styles/theme";
import type { GameState } from "@/types/GameState";
import { relationText } from "../diplomacy/diplomacyView";

export type InformationMode = "Information" | "Relationships" | "Political status";
export const HOME_FILL = "var(--color-map-home)";
export const UNKNOWN_FILL = "var(--color-surface-sunken)";
export const POLITICAL_FILLS = {
  Peace: "var(--color-surface-raised)",
  War: "var(--color-map-war)",
  Pact: "var(--color-map-pact)",
  Alliance: "var(--color-map-alliance)",
  Empire: "var(--color-map-empire)",
};

export const MILITARY_WORDS = ["Poor", "Fair", "Good", "Excellent", "Awesome"] as const;
export type MilitaryWord = (typeof MILITARY_WORDS)[number];
/** FR-909 (card Q-05): the ratio to our strength below which each word but Awesome applies, as num / den. */
const MILITARY_LIMITS: readonly (readonly [num: number, den: number])[] = [[1, 2], [4, 5], [5, 4], [2, 1]];
/** The float rounding the two strengths' division by 100 may leave at a step (not a tolerance for a genuinely weaker force). */
const STEP_ALLOWANCE = 16 * Number.EPSILON;

/**
 * The word for strength `theirs` against `ours`, both FR-204 strengths. The steps compare products, not a quotient, and
 * a strength at a step reads the higher word, the float rounding alone forgiven (a force genuinely weaker reads the lower
 * one). No strength is Poor even when we have none either (FR-651); any strength against none of ours is Awesome.
 */
export function militaryWord(theirs: number, ours: number): MilitaryWord {
  if (theirs === 0) return "Poor";
  const step = MILITARY_LIMITS.findIndex(([num, den]) => theirs * den < ours * num * (1 - STEP_ALLOWANCE));
  return MILITARY_WORDS[step === -1 ? MILITARY_LIMITS.length : step];
}

/**
 * FR-908: a country's Military word, from the strength the Stats screen shows (`militaryStrength`, FR-204: the sum of
 * FPN x health / 100 over its non-militia regiments, every province counted) against the viewer's. The Information map's
 * map, detail and List all read it here.
 */
export const militaryWordOf = (game: GameState, countryId: string, viewerId: string): MilitaryWord =>
  militaryWord(militaryStrength(game, countryId), militaryStrength(game, viewerId));

/**
 * FR-1167 (J11, OC-31; rules 07 §7.2: the info page shows Industry as a word): a Great Power's Industry word, FR-909's
 * five words and steps applied to its installed industry capacity (FR-067) against the viewer's.
 */
export const industryWordOf = (game: GameState, countryId: string, viewerId: string): MilitaryWord =>
  militaryWord(scoreOf(game, countryId).capacity, scoreOf(game, viewerId).capacity);

export const militaryFill = (word: MilitaryWord): string => MILITARY_COLORS[MILITARY_WORDS.indexOf(word)];

export type Office = "Consulate" | "Embassy";
export interface DiplomaticCountry {
  id: string;
  name: string;
  fill: string;
  status: string;
  offices: Office[];
  /** Information only: the provinces it owns. */
  provinces?: number;
  /** Information only: its Military word, also in `status`; absent for a colony, which is counted under its ruler. */
  military?: MilitaryWord;
  /** Information only, Great Powers only: the settled FR-610 industry placing ("1st of 2"). */
  industry?: string;
}

/** Information about our own country, which is Home on the map rather than a counterpart. */
export interface HomeInformation {
  provinces: number;
  industry: string;
}

const provinceCount = (game: GameState, countryId: string): number => game.provinces.filter(p => p.ownerId === countryId).length;

/** FR-610's placing for the last settled turn only ("1st of 2"); undefined before the first or without its record. */
export function settledIndustryPlacing(game: GameState, history: readonly RankRecord[] | undefined, nationId: string): string | undefined {
  const lastTurn = game.gameOver?.turn ?? game.turn - 1;
  if (lastTurn < 1) return undefined;
  const places = history?.find(r => r.turn === lastTurn)?.places.industry;
  const place = places?.find(p => p.nationId === nationId)?.place;
  return places && place !== undefined ? `${ordinal(place)} of ${places.length}` : undefined;
}

/** FR-610's placing for the last settled turn only; an older record would describe another turn. */
function industryPlacing(game: GameState, history: readonly RankRecord[] | undefined, nationId: string): string {
  if ((game.gameOver?.turn ?? game.turn - 1) < 1) return "ranked after the first turn";
  return settledIndustryPlacing(game, history, nationId) ?? "unavailable";
}

export const homeInformation = (game: GameState, viewer: string, history?: readonly RankRecord[]): HomeInformation =>
  ({ provinces: provinceCount(game, viewer), industry: industryPlacing(game, history, viewer) });

export const provincesText = (count: number): string => `${count} province${count === 1 ? "" : "s"}`;

/** Only public, settled facts (FR-651): ownership, settled armies (Q32, FR-908) and settled FR-610 placings. */
function informationCountries(game: GameState, viewer: string, history: readonly RankRecord[] | undefined): DiplomaticCountry[] {
  const others = [...game.nations.filter(nation => nation.id !== viewer), ...game.minorNations];
  return others.map(({ id, name }) => {
    const provinces = provinceCount(game, id);
    const ruler = game.minorNations.find(minor => minor.id === id)?.colonyOf;
    if (ruler !== undefined) {
      return { id, name, fill: UNKNOWN_FILL, status: `Colony, counted under ${countryName(game, ruler) ?? ruler}`, offices: [], provinces };
    }
    const word = militaryWordOf(game, id, viewer);
    const country: DiplomaticCountry = { id, name, fill: militaryFill(word), status: word, military: word, offices: [], provinces };
    if (game.nations.some(nation => nation.id === id)) country.industry = industryPlacing(game, history, id);
    return country;
  });
}

/** Only settled bilateral facts. An office lists its sender; unresolved orders never enter this view. */
export function diplomaticCountries(game: GameState, viewer: string, mode: InformationMode, history?: readonly RankRecord[]): DiplomaticCountry[] {
  if (mode === "Information") return informationCountries(game, viewer, history);
  const others = [...game.nations.filter(nation => nation.id !== viewer), ...game.minorNations];
  return others.map(({ id, name }) => {
    const offices: Office[] = [];
    if (mode === "Relationships") {
      const level = relationLevel(game, viewer, id);
      return level === undefined
        ? { id, name, fill: UNKNOWN_FILL, status: "No relations", offices }
        : { id, name, fill: relationColor(level), status: relationText(level), offices };
    }
    const pair = relationOf(game, viewer, id);
    if (pair?.consulates.includes(viewer)) offices.push("Consulate");
    if (pair?.embassies.includes(viewer)) offices.push("Embassy");
    const ruler = game.minorNations.find(minor => minor.id === id)?.colonyOf;
    if (ruler !== undefined) {
      return { id, name, fill: POLITICAL_FILLS.Empire, status: `Empire · Colony of ${countryName(game, ruler) ?? ruler}`, offices };
    }
    if (!pair) return { id, name, fill: UNKNOWN_FILL, status: "No relations", offices };
    const status = pair.war ? "War" : pair.alliance ? "Alliance" : pair.pact ? "Pact" : "Peace";
    return { id, name, fill: POLITICAL_FILLS[status], status, offices };
  });
}

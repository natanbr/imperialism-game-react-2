// FR-1104 to FR-1106 (roadmap I4, owner 2026-12-10: "show all provinces and a column representing military power,
// differentiate between my military and enemy (if we know the enemy power ...) the location of the ships"): the
// Diplomacy screen's Military map, a read of the state only. Like the original's province map: every province in its
// owner's colour, its edge drawn, the countries' borders stronger, and at each province our regiments and the others'
// as two columns, the squadrons on the water.
import { scoutingEstimate, type ScoutedForce } from "@/engine/army/scouting";
import { REGIMENTS, REGIMENT_TYPES } from "@/definisions/regiments";
import { countryName } from "@/engine";
import type { CountryId, NationId } from "@/types/Common";
import type { Army, Regiment } from "@/types/Army";
import type { GameState } from "@/types/GameState";
import { landGroups, type LandGroups, type Point } from "../market/tradePolicyMapView";
import { squadronMarks, tileCentrePx } from "../navy/squadronView";
import { seaChart, type SeaChart } from "./seaChart";
import { flagFill } from "./worldMapView";

/**
 * What we know of the regiments not ours in a province (FR-1105). In our own land every foreign regiment is in sight
 * (exact). In another country's province we know what our scouts make out (FR-900, `scoutingEstimate`): exact, or a
 * range; without a garrison, army or squadron of ours beside it we know nothing (unknown).
 */
export type OthersForce =
  | { kind: "none" }
  | { kind: "exact"; count: number }
  | { kind: "estimate"; low: number; high: number }
  | { kind: "unknown" };

export interface MilitaryProvinceView {
  id: string;
  name: string;
  ownerId: CountryId;
  ownerName: string;
  fill: string;
  d: string;
  /** Where the columns stand: the province's seat (its city) in view units. */
  seat: Point;
  /** Our regiments in the province (FR-1105). */
  ours: number;
  others: OthersForce;
  /** The words a screen reader hears and the tooltip shows. */
  label: string;
}

export interface MilitaryShipView {
  fleetId: string;
  ownerId: string;
  own: boolean;
  ships: number;
  art: string;
  colour: string;
  x: number;
  y: number;
  label: string;
  /** FR-1624: ours on its way is drawn where it goes; where it is now. */
  from?: Point;
}

export interface MilitaryMapView {
  viewBox: string;
  width: number;
  /** One tile's width in view units. */
  tile: number;
  provinces: MilitaryProvinceView[];
  /** The countries' outlines, drawn over the provinces as their borders. */
  borders: { id: string; d: string }[];
  /** Each country's name at its middle, faint under the columns as in the original. */
  countries: { id: string; name: string; centre: Point }[];
  ships: MilitaryShipView[];
  /** FR-1692: the lines between the sea regions and their names. */
  sea: SeaChart;
  /** The regiment count the tallest column stands for (at least 1). */
  top: number;
  /** FR-1767: the warships the tallest fleet column stands for: the largest squadron, or FLEET_TOP when all are small. */
  fleetTop: number;
}

/** A lone frigate stands a quarter of a column high. */
const FLEET_TOP = 4;

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

export function othersWords(others: OthersForce): string {
  switch (others.kind) {
    case "none":
      return "no others seen";
    case "exact":
      return `${plural(others.count, "other regiment")}`;
    case "estimate":
      return others.low === others.high ? `${plural(others.low, "other regiment")}` : `${others.low} to ${others.high} other regiments`;
    case "unknown":
      return "not scouted: no garrison, army or squadron of ours beside it";
  }
}

/** FR-1105: what the viewer knows of the regiments not its own in the province. */
function othersIn(game: GameState, viewer: NationId, provinceId: string, ownerId: CountryId, armies: readonly Army[]): OthersForce {
  if (ownerId === viewer) {
    const count = armies.filter((a) => a.ownerId !== viewer).reduce((n, a) => n + a.regiments.length, 0);
    return count ? { kind: "exact", count } : { kind: "none" };
  }
  const estimate = scoutingEstimate(game, viewer, provinceId);
  if (!estimate) return { kind: "unknown" };
  const seen = estimate.identified.reduce((n, f) => n + f.count, 0);
  if (estimate.grade === "exact") return seen ? { kind: "exact", count: seen } : { kind: "none" };
  const low = seen + estimate.unknown.low;
  return { kind: "estimate", low, high: seen + estimate.unknown.high };
}

interface CachedGeometry {
  provinces: GameState["provinces"];
  width: number;
  height: number;
  byProvince: LandGroups;
  byCountry: LandGroups;
  sea: SeaChart;
}
const geometryCache = new WeakMap<GameState["map"]["tiles"], CachedGeometry>();

/** The province and country drawings change only with the tiles or a province changing hands: kept per tile map. */
function geometryOf(game: GameState, width: number, height: number) {
  const hit = geometryCache.get(game.map.tiles);
  if (hit && hit.provinces === game.provinces && hit.width === width && hit.height === height) return hit;
  const byProvince = landGroups(game, width, height, (tile) => tile.provinceId);
  const made = {
    provinces: game.provinces,
    width,
    height,
    byProvince,
    sea: seaChart(game.map, byProvince),
    byCountry: landGroups(game, width, height, (_tile, owner) => owner),
  };
  geometryCache.set(game.map.tiles, made);
  return made;
}

/** FR-1104 to FR-1106: the Military map from the viewer's side, in the same 1000 x 640 view as the world map. */
export function militaryMapView(game: GameState, viewer: NationId, width = 1000, height = 640): MilitaryMapView {
  const { byProvince, byCountry, sea } = geometryOf(game, width, height);
  const tiles = new Map(game.map.tiles.flat().map((t) => [t.id, t]));
  const provinceById = new Map(game.provinces.map((p) => [p.id, p]));
  const armiesAt = new Map<string, Army[]>();
  for (const army of game.armies) armiesAt.set(army.provinceId, [...(armiesAt.get(army.provinceId) ?? []), army]);
  const provinces = byProvince.groups.flatMap((group): MilitaryProvinceView[] => {
    const province = provinceById.get(group.id);
    if (!province) return [];
    const seatTile = tiles.get(province.seatTileId);
    const seat = seatTile ? byProvince.project(tileCentrePx(seatTile)) : group.centre;
    const here = armiesAt.get(province.id) ?? [];
    const ours = here.filter((a) => a.ownerId === viewer).reduce((n, a) => n + a.regiments.length, 0);
    const others = othersIn(game, viewer, province.id, province.ownerId, here);
    const ownerName = countryName(game, province.ownerId) ?? province.ownerId;
    const mine = province.ownerId === viewer;
    const label = `${province.name}, ${mine ? "ours" : ownerName}: ${ours ? plural(ours, "regiment") + " of ours" : "none of ours"}, ${othersWords(others)}`;
    return [{ id: province.id, name: province.name, ownerId: province.ownerId, ownerName, fill: flagFill(game, province.ownerId), d: group.d, seat, ours, others, label }];
  });
  const now = squadronMarks(game, undefined);
  const ships = squadronMarks(game, viewer).map((m): MilitaryShipView => {
    const at = byProvince.project({ x: m.x, y: m.y });
    const from = m.onTheWay ? now.find((n) => n.fleetId === m.fleetId) : undefined;
    return { fleetId: m.fleetId, ownerId: m.ownerId, own: m.own, ships: m.ships, art: m.art, colour: m.colour, x: at.x, y: at.y, label: m.label, ...(from && { from: byProvince.project({ x: from.x, y: from.y }) }) };
  });
  const counts = provinces.flatMap((p) => [p.ours, p.others.kind === "exact" ? p.others.count : p.others.kind === "estimate" ? p.others.high : 0]);
  return {
    viewBox: byProvince.viewBox,
    width,
    tile: byProvince.tile,
    provinces,
    borders: byCountry.groups.map(({ id, d }) => ({ id, d })),
    // A one-province country's name would sit on its columns: its provinces' tooltips name it instead
    countries: byCountry.groups
      .filter(({ id }) => provinces.filter((p) => p.ownerId === id).length > 1)
      .map(({ id, centre }) => ({ id, name: countryName(game, id) ?? id, centre })),
    ships,
    sea,
    top: Math.max(1, ...counts),
    fleetTop: Math.max(FLEET_TOP, ...ships.map((s) => s.ships)),
  };
}

/** FR-1691: the regiments of one side in a province by type, and their firepower together. */
export interface ForceView {
  regiments: ScoutedForce[];
  /** FPN x health / 100 added up, militia included; what our scouts make out counts at full health. */
  power: number;
  /** Regiments there whose type our scouts do not make out: the power is then the least it is. */
  unseen?: { low: number; high: number };
}

export interface ProvincePower {
  id: string;
  name: string;
  ownerId: CountryId;
  ours?: ForceView;
  others?: ForceView;
  /** Nobody of ours sees into the province. */
  unscouted: boolean;
}

const typesOf = (regiments: readonly Regiment[]): ScoutedForce[] =>
  REGIMENT_TYPES.flatMap((type) => {
    const count = regiments.filter((r) => r.type === type).length;
    return count ? [{ type, count }] : [];
  });

function forceOf(regiments: readonly Regiment[]): ForceView | undefined {
  if (!regiments.length) return undefined;
  return { regiments: typesOf(regiments), power: regiments.reduce((sum, r) => sum + REGIMENTS[r.type].stats.fpNormal * r.health, 0) / 100 };
}

/** FR-1691 (owner 2027-01-02: "have the selected province military power"): what we know of the province's forces, no more than FR-1105's columns tell. */
export function provincePower(game: GameState, viewer: NationId, provinceId: string): ProvincePower | undefined {
  const province = game.provinces.find((p) => p.id === provinceId);
  if (!province) return undefined;
  const here = game.armies.filter((a) => a.provinceId === provinceId);
  const made = { id: province.id, name: province.name, ownerId: province.ownerId, unscouted: false };
  const ours = forceOf(here.filter((a) => a.ownerId === viewer).flatMap((a) => a.regiments));
  if (province.ownerId === viewer) return { ...made, ours, others: forceOf(here.filter((a) => a.ownerId !== viewer).flatMap((a) => a.regiments)) };
  const seen = scoutingEstimate(game, viewer, provinceId);
  if (!seen) return { ...made, ours, unscouted: true };
  const unseen = seen.unknown.high > 0 ? seen.unknown : undefined;
  if (!seen.identified.length && !unseen) return { ...made, ours };
  return { ...made, ours, others: { regiments: seen.identified, power: seen.identified.reduce((sum, f) => sum + f.count * REGIMENTS[f.type].stats.fpNormal, 0), unseen } };
}

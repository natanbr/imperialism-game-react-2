// FR-696 to FR-698: the sea on the map: the named sea regions (their names and the lines between them) and every
// squadron at sea or in port. Pixel geometry and words, not game rules: the engine decides where a squadron is.
import { WARSHIPS, WARSHIP_TYPES, type WarshipType } from "@/definisions/ships";
import { approachTiles, homeApproach } from "@/engine/navy/approaches";
import { standingMission } from "@/engine/navy/fleets";
import { seaRegionAt, seaRegionsOf } from "@/engine/map/seaRegions";
import { turnsToArrival } from "@/engine/navy/voyages";
import { provinceById } from "@/engine/world/provinces";
import type { GameMap } from "@/types/Map";
import type { GameState } from "@/types/GameState";
import type { Fleet } from "@/types/Navy";
import type { Tile } from "@/types/Tile";
import { TILE_PX } from "@/styles/theme";
import { MASTHEAD, NAVAL_MARK_ART, shipArt } from "../art/inkArt";
import { fleetBound } from "./fleetBound";
import { nationMark, type NationMark } from "../nationMark";
import { sidesOf } from "../territoryBorders";

/** A tile's centre in map pixels, odd rows shifted half a tile (as MapView draws them). */
export const tileCentrePx = (t: Pick<Tile, "x" | "y">, tilePx = TILE_PX) => ({
  x: t.x * tilePx + (t.y % 2 === 1 ? tilePx : tilePx / 2),
  y: t.y * tilePx + tilePx / 2,
});

export interface SeaLabelView {
  regionId: string;
  name: string;
  x: number;
  y: number;
}

/** About how wide a name is written (SeaLayer.module.css: 11 px italic serif, 0.06 em apart), to keep it on the map. */
const nameWidth = (name: string) => name.length * 7;

/** FR-696: each sea region's name, written on its label tile's centre, moved in so it does not run off the map. */
export function seaLabels(map: GameMap, tilePx = TILE_PX): SeaLabelView[] {
  const byId = new Map(map.tiles.flat().map((t) => [t.id, t]));
  const width = map.config.cols * tilePx + tilePx / 2;
  return seaRegionsOf(map).regions.map((r) => {
    const at = tileCentrePx(byId.get(r.labelTileId)!, tilePx);
    const half = nameWidth(r.name) / 2 + 4;
    return { regionId: r.id, name: r.name, x: Math.min(width - half, Math.max(half, at.x)), y: at.y };
  });
}

/** FR-696: one SVG path of every tile side where two sea regions meet, each side once. */
export function seaRegionBorderPath(map: GameMap, tilePx = TILE_PX): string {
  const { regionOf } = seaRegionsOf(map);
  let d = "";
  for (const tile of map.tiles.flat()) {
    const own = regionOf.get(tile.id);
    if (own === undefined) continue;
    for (const side of sidesOf(map, tile, tilePx)) {
      if (!side.neighbour) continue;
      const other = regionOf.get(`${side.neighbour.x}-${side.neighbour.y}`);
      // Each shared side once: from the tile that comes first in row then column order
      if (other === undefined || other === own || side.neighbour.y < tile.y || (side.neighbour.y === tile.y && side.neighbour.x < tile.x)) continue;
      d += `M${side.x1} ${side.y1}L${side.x2} ${side.y2}`;
    }
  }
  return d;
}

export type SquadronPlace = "berth" | "patrol" | "blockade" | "landing" | "move" | "underway";

export interface SquadronMarkView {
  fleetId: string;
  ownerId: string;
  /** The viewer's own squadron: a button that opens its Task Force Report (FR-698). */
  own: boolean;
  /** The picture of its strongest kind of ship. */
  art: string;
  ships: number;
  colour: string;
  /** FR-1622: the owner's flag, and the masthead of the ship's picture it flies from (shares of the picture's side). */
  flag: NationMark;
  masthead: { x: number; y: number };
  place: SquadronPlace;
  /** FR-1624: our own on its way, drawn where it goes though it is not there yet: faded, under the navigation mark. */
  onTheWay: boolean;
  /** The mission's mark: a blockade or a landing site; none in port, on patrol or holding. */
  placeArt?: string;
  tileId: string;
  /** The mark's centre in map pixels. */
  x: number;
  y: number;
  /** FR-1667: "In port", "Blockade of Arvelia North", "To Arvelia North, 2 turns": where it is, for the pane's list. */
  where: string;
  /** "Testland squadron, 2 Frigates: blockade of Arvelia North, Eastern Ocean": its accessible name and tooltip. */
  label: string;
}

const strongestType = (fleet: Fleet): WarshipType =>
  [...WARSHIP_TYPES].sort((a, b) => WARSHIPS[b].firepower - WARSHIPS[a].firepower).find((type) => fleet.ships.some((s) => s.type === type)) ?? "frigate";

function composition(fleet: Fleet): string {
  return WARSHIP_TYPES.flatMap((type) => {
    const n = fleet.ships.filter((s) => s.type === type).length;
    return n > 0 ? [`${n} ${n === 1 ? WARSHIPS[type].name : WARSHIPS[type].plural}`] : [];
  }).join(", ");
}

const PLACE_TEXT: Record<SquadronPlace, string> = {
  berth: "in port at",
  patrol: "patrol off",
  blockade: "blockade of",
  landing: "landing site off",
  move: "holding off",
  underway: "at sea, bound for",
};

/** FR-1667: the same places as the pane's list has them. */
const WHERE_TEXT: Record<SquadronPlace, string> = {
  berth: "In port at",
  patrol: "Patrol off",
  blockade: "Blockade of",
  landing: "Landing at",
  move: "Off",
  underway: "To",
};

/** FR-784: "1 turn", "2 turns". */
export const turnsText = (n: number) => `${n} ${n === 1 ? "turn" : "turns"}`;

/**
 * FR-784: the water a squadron under way is drawn on: the tiles of the region it is in, nearest the region's label tile
 * first (the label tile itself last, so the mark does not cover the name).
 */
function regionTiles(map: GameMap, regionId: string): Tile[] {
  const region = seaRegionsOf(map).regions.find((r) => r.id === regionId);
  if (!region) return [];
  const byId = new Map(map.tiles.flat().map((t) => [t.id, t]));
  const label = byId.get(region.labelTileId)!;
  const centre = (t: Tile) => ({ x: t.x + (t.y % 2 === 1 ? 0.5 : 0), y: t.y });
  const d = (t: Tile) => (t.id === label.id ? Infinity : Math.hypot(centre(t).x - centre(label).x, centre(t).y - centre(label).y));
  return region.tileIds.map((id) => byId.get(id)!).sort((a, b) => d(a) - d(b) || a.y - b.y || a.x - b.x);
}

/** Where marks on one tile lie from its centre: side by side, a ship's width apart (FR-1622). */
const STACK_STEP = 38;

/**
 * FR-697: every squadron with ships, where the engine has it: off the coast it holds, on its sea's water nearest the
 * province's city; in port, on the water nearest its capital. A squadron takes the nearest water no squadron before it
 * took (in the state's order), and only when there is none sits beside another. All squadrons'
 * places are public (the Fleet screen lists rivals at sea too), so the viewer sees every nation's.
 *
 * FR-1624 (owner 2026-12-27: "after sending the ship to sail to another sea I expect to see the ship appears there"): the
 * viewer's own squadron on its way, by this turn's order or its voyage, stands off the coast it goes to (`onTheWay`), and
 * its name says where it is now. Without a viewer every squadron is where the engine has it.
 */
export function squadronMarks(state: GameState, viewerId: string | undefined, tilePx = TILE_PX): SquadronMarkView[] {
  const taken = new Set<string>();
  const boundOf = new Map(state.fleets.filter((f) => f.ownerNationId === viewerId && f.ships.length > 0).map((f) => [f.id, fleetBound(state, f)]));
  // Those on their way take their water last, so an order never moves a squadron that is there
  const order = [...state.fleets.filter((f) => !boundOf.get(f.id)), ...state.fleets.filter((f) => boundOf.get(f.id))];
  const places = order.flatMap((fleet): { fleet: Fleet; tile: Tile; place: SquadronPlace; onTheWay?: true; where: string; label: string }[] => {
    if (fleet.ships.length === 0) return [];
    const owner = state.nations.find((n) => n.id === fleet.ownerNationId);
    const name = fleet.name || `${owner?.name ?? fleet.ownerNationId} squadron`;
    const bound = boundOf.get(fleet.id);
    if (bound) {
      const water = approachTiles(state, bound.to);
      const tile = water.find((t) => !taken.has(t.id)) ?? water[0];
      if (!tile) return [];
      taken.add(tile.id);
      const goal = bound.home ? "the home berth" : provinceById(state, bound.to.provinceId)?.name ?? bound.to.provinceId;
      const sea = seaRegionAt(state.map, tile.id)?.name;
      const now = squadronSea(state, fleet);
      return [{ fleet, tile, place: "underway", onTheWay: true, where: `To ${goal}, ${turnsText(bound.turns)}`,
        label: `${name}, ${composition(fleet)}: on the way to ${goal}${sea ? `, ${sea}` : ""}, arrives in ${turnsText(bound.turns)}${now ? ` (now in the ${now})` : ""}` }];
    }
    if (fleet.voyage) {
      // FR-784: at sea between coasts, in the region its voyage has reached
      const water = regionTiles(state.map, fleet.voyage.route[fleet.voyage.reached]);
      const tile = water.find((t) => !taken.has(t.id)) ?? water[0];
      if (!tile) return [];
      taken.add(tile.id);
      const bound = fleet.voyage.to ? provinceById(state, fleet.voyage.to.provinceId)?.name ?? fleet.voyage.to.provinceId : "the home berth";
      const sea = seaRegionAt(state.map, tile.id)?.name;
      const place: SquadronPlace = "underway";
      return [{ fleet, tile, place, where: `To ${bound}, ${turnsText(turnsToArrival(fleet))}`,
        label: `${name}, ${composition(fleet)}: ${PLACE_TEXT.underway} ${bound}${sea ? `, in the ${sea}` : ""}, arrives in ${turnsText(turnsToArrival(fleet))}` }];
    }
    const approach = fleet.approach ?? homeApproach(state, fleet.ownerNationId);
    const water = approach ? approachTiles(state, approach) : [];
    // The nearest water no other squadron took; when all is taken, the nearest (they then sit side by side)
    const tile = water.find((t) => !taken.has(t.id)) ?? water[0];
    if (!approach || !tile) return [];
    taken.add(tile.id);
    const place: SquadronPlace = standingMission(fleet) ?? "berth";
    const coast = provinceById(state, approach.provinceId)?.name ?? approach.provinceId;
    const sea = seaRegionAt(state.map, tile.id)?.name;
    return [{ fleet, tile, place, where: place === "berth" ? "In port" : `${WHERE_TEXT[place]} ${coast}`, label: `${name}, ${composition(fleet)}: ${PLACE_TEXT[place]} ${coast}${sea ? `, ${sea}` : ""}` }];
  });
  const placed = state.fleets.flatMap((f) => places.filter((p) => p.fleet === f));
  const onTile = new Map<string, number>();
  const counts = new Map<string, number>();
  for (const p of placed) counts.set(p.tile.id, (counts.get(p.tile.id) ?? 0) + 1);
  return placed.map(({ fleet, tile, place, onTheWay = false, where, label }): SquadronMarkView => {
    const i = onTile.get(tile.id) ?? 0;
    onTile.set(tile.id, i + 1);
    const centre = tileCentrePx(tile, tilePx);
    const shift = (i - ((counts.get(tile.id) ?? 1) - 1) / 2) * STACK_STEP;
    const strongest = strongestType(fleet);
    const flag = nationMark(state, fleet.ownerNationId);
    return {
      fleetId: fleet.id,
      ownerId: fleet.ownerNationId,
      own: fleet.ownerNationId === viewerId,
      art: shipArt(strongest),
      ships: fleet.ships.length,
      colour: flag.colour,
      flag,
      masthead: MASTHEAD[strongest],
      place,
      onTheWay,
      ...(place === "blockade" && { placeArt: NAVAL_MARK_ART.blockade }),
      ...(place === "landing" && { placeArt: NAVAL_MARK_ART.landing }),
      tileId: tile.id,
      x: centre.x + shift,
      y: centre.y,
      where,
      label,
    };
  });
}

/** FR-699: the sea region a squadron lies in: the region of the tile it is drawn on where the engine has it (FR-697). */
export function squadronSea(state: GameState, fleet: Fleet): string | undefined {
  const mark = squadronMarks(state, undefined).find((m) => m.fleetId === fleet.id);
  return mark && seaRegionAt(state.map, mark.tileId)?.name;
}

// FR-696 to FR-698: the sea on the map: the named sea regions (their names and the lines between them) and every
// squadron at sea or in port. Pixel geometry and words, not game rules: the engine decides where a squadron is.
import { WARSHIPS, WARSHIP_TYPES, type WarshipType } from "@/definisions/ships";
import { approachTile, approachTiles, homeApproach } from "@/engine/navy/approaches";
import { standingMission } from "@/engine/navy/fleets";
import { seaRegionAt, seaRegionsOf } from "@/engine/map/seaRegions";
import { provinceById } from "@/engine/world/provinces";
import type { GameMap } from "@/types/Map";
import type { GameState } from "@/types/GameState";
import type { Fleet } from "@/types/Navy";
import type { Tile } from "@/types/Tile";
import { TILE_PX } from "@/styles/theme";
import { NAVAL_MARK_ART, shipArt } from "../art/inkArt";
import { nationMark } from "../nationMark";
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

export type SquadronPlace = "berth" | "patrol" | "blockade" | "landing" | "move";

export interface SquadronMarkView {
  fleetId: string;
  ownerId: string;
  /** The viewer's own squadron: a button that opens its Task Force Report (FR-698). */
  own: boolean;
  /** The picture of its strongest kind of ship. */
  art: string;
  ships: number;
  colour: string;
  place: SquadronPlace;
  /** The mission's mark: a blockade or a landing site; none in port, on patrol or holding. */
  placeArt?: string;
  tileId: string;
  /** The mark's centre in map pixels. */
  x: number;
  y: number;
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
};

/** Where marks on one tile lie from its centre: side by side, 32 px apart. */
const STACK_STEP = 32;

/**
 * FR-697: every squadron with ships, where the engine has it: off the coast it holds, on its sea's water nearest the
 * province's city; in port, on the water nearest its capital. A squadron takes the nearest water no squadron before it
 * took (in the state's order), and only when there is none sits beside another. All squadrons'
 * places are public (the Fleet screen lists rivals at sea too), so the viewer sees every nation's.
 */
export function squadronMarks(state: GameState, viewerId: string, tilePx = TILE_PX): SquadronMarkView[] {
  const taken = new Set<string>();
  const placed = state.fleets.flatMap((fleet) => {
    if (fleet.ships.length === 0) return [];
    const approach = fleet.approach ?? homeApproach(state, fleet.ownerNationId);
    const water = approach ? approachTiles(state, approach) : [];
    // The nearest water no other squadron took; when all is taken, the nearest (they then sit side by side)
    const tile = water.find((t) => !taken.has(t.id)) ?? water[0];
    if (!approach || !tile) return [];
    taken.add(tile.id);
    const place: SquadronPlace = standingMission(fleet) ?? "berth";
    const coast = provinceById(state, approach.provinceId)?.name ?? approach.provinceId;
    const sea = seaRegionAt(state.map, tile.id)?.name;
    const owner = state.nations.find((n) => n.id === fleet.ownerNationId);
    const name = fleet.name || `${owner?.name ?? fleet.ownerNationId} squadron`;
    return [{ fleet, tile, place, label: `${name}, ${composition(fleet)}: ${PLACE_TEXT[place]} ${coast}${sea ? `, ${sea}` : ""}` }];
  });
  const onTile = new Map<string, number>();
  const counts = new Map<string, number>();
  for (const p of placed) counts.set(p.tile.id, (counts.get(p.tile.id) ?? 0) + 1);
  return placed.map(({ fleet, tile, place, label }): SquadronMarkView => {
    const i = onTile.get(tile.id) ?? 0;
    onTile.set(tile.id, i + 1);
    const centre = tileCentrePx(tile, tilePx);
    const shift = (i - ((counts.get(tile.id) ?? 1) - 1) / 2) * STACK_STEP;
    return {
      fleetId: fleet.id,
      ownerId: fleet.ownerNationId,
      own: fleet.ownerNationId === viewerId,
      art: shipArt(strongestType(fleet)),
      ships: fleet.ships.length,
      colour: nationMark(state, fleet.ownerNationId).colour,
      place,
      ...(place === "blockade" && { placeArt: NAVAL_MARK_ART.blockade }),
      ...(place === "landing" && { placeArt: NAVAL_MARK_ART.landing }),
      tileId: tile.id,
      x: centre.x + shift,
      y: centre.y,
      label,
    };
  });
}

/** FR-699: the sea region a squadron lies in (its coast's water, or its home berth's); undefined without one. */
export function squadronSea(state: GameState, fleet: Fleet): string | undefined {
  const approach = fleet.approach ?? homeApproach(state, fleet.ownerNationId);
  const tile = approach && approachTile(state, approach);
  return tile && seaRegionAt(state.map, tile.id)?.name;
}

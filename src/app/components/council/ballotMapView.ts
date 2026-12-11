// FR-1161 (J5, OC-30; rules 11 §8.1: "the world map with a small ballot icon on every province that has voted"): the
// Council vote screen's ballot map, read from the meeting's ballots and the game's map. A read only: no order.
import { countryName } from "@/engine";
import type { CouncilBallot } from "@/types/Council";
import type { GameState } from "@/types/GameState";
import { flagFill } from "../diplomacy/worldMapView";
import { landGroups, type Point } from "../market/tradePolicyMapView";
import { tileCentrePx } from "../navy/squadronView";

export interface BallotProvinceView {
  id: string;
  d: string;
  fill: string;
  /** Where the flag stands: the province's seat (its city), in view units. */
  seat: Point;
  /** The nominee its governor voted for; absent for an abstention. */
  forId?: string;
  /** The nominee's colour, the flag's fill. */
  flag?: string;
  /** "Sundmark: voted for Testland" or "Arvelia: abstained". */
  label: string;
}

export interface BallotMapView {
  viewBox: string;
  /** One tile in view units (the flag's size follows it). */
  tile: number;
  provinces: BallotProvinceView[];
}

/** FR-1161: every province in its owner's colour, a flag in the nominee's colour where the governor voted. */
export function ballotMapView(game: GameState, ballots: readonly CouncilBallot[], width = 1000, height = 640): BallotMapView {
  const groups = landGroups(game, width, height, (tile) => tile.provinceId);
  const byProvince = new Map(game.provinces.map((p) => [p.id, p]));
  const ballotOf = new Map(ballots.map((b) => [b.provinceId, b]));
  const tiles = new Map(game.map.tiles.flat().map((t) => [t.id, t]));
  const provinces = groups.groups.flatMap((group): BallotProvinceView[] => {
    const province = byProvince.get(group.id);
    if (!province) return [];
    const seatTile = tiles.get(province.seatTileId);
    const seat = seatTile ? groups.project(tileCentrePx(seatTile)) : group.centre;
    const forId = ballotOf.get(province.id)?.forId;
    const label = forId ? `${province.name}: voted for ${countryName(game, forId) ?? forId}` : `${province.name}: abstained`;
    return [{ id: province.id, d: group.d, fill: flagFill(game, province.ownerId), seat, label, ...(forId && { forId, flag: flagFill(game, forId) }) }];
  });
  return { viewBox: groups.viewBox, tile: groups.tile, provinces };
}

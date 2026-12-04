// FR-821, FR-822 (roadmap B1): what the map and Tile Info say of a port: open or blockaded, from public fleet positions.
import { createSelector } from "reselect";
import { countryName } from "@/engine";
import { portStateAt, portStates, tradePort, type PortState } from "@/engine/navy/ports";
import { provinceById } from "@/engine/world/provinces";
import type { GameStore } from "@/store/rootStore";
import type { GameState } from "@/types/GameState";
import type { Tile } from "@/types/Tile";
import type { LighthouseState } from "../Tile/TileLighthouse";

export interface PortMark {
  state: LighthouseState;
  label: string;
}

/** FR-821: "Sea route open" or "Sea route blockaded by Valdoria". */
export const portMarkLabel = (game: GameState, port: PortState): string =>
  port.status === "open" ? "Sea route open" : `Sea route blockaded${port.blockaderId ? ` by ${countryName(game, port.blockaderId)}` : ""}`;

/** FR-821: every port's and coastal capital's lighthouse, by tile id (each tile takes two strings, so tiles stay memoised). */
export const selectPortMarks = createSelector(
  [(s: GameStore) => s.game],
  (game): ReadonlyMap<string, PortMark> =>
    new Map(portStates(game).map(port => [port.tileId, { state: port.status, label: portMarkLabel(game, port) }]))
);

const vessels = (n: number) => `${n} vessel${n === 1 ? "" : "s"}`;

/**
 * FR-822: Tile Info's sea-route line for a port or coastal capital of any Great Power, and on our blockaded capital where
 * our overseas trade sails from instead (FR-823). Empty for any other tile.
 */
export function seaRouteText(game: GameState, viewerId: string, tile: Tile): string[] {
  const port = portStateAt(game, tile);
  if (!port) return [];
  const coast = provinceById(game, port.approach.provinceId)?.name ?? port.approach.provinceId;
  if (port.status === "open") return ["Sea route: open."];
  const by = port.blockaderId ? ` by ${countryName(game, port.blockaderId)}'s squadron of ${vessels(port.ships ?? 0)}` : "";
  const lines = [`Sea route: blockaded${by} off ${coast}.`];
  const capitalTile = tile.cityId !== undefined && game.nations.find(n => n.id === viewerId)?.cities[0] === tile.cityId;
  if (port.nationId === viewerId && capitalTile) {
    const from = tradePort(game, viewerId);
    const fromTile = from && game.map.tiles.flat().find(t => t.id === from.tileId);
    const place = fromTile?.provinceId ? provinceById(game, fromTile.provinceId)?.name ?? fromTile.provinceId : from?.tileId;
    lines.push(from ? `Our overseas trade sails from the port at ${place} instead.` : "No open port: our merchants must run the blockade.");
  }
  return lines;
}

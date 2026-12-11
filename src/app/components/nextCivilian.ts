// FR-1215 (J12, OC-32): the civilians F5 cycles through, as the original's F5 selects civilians. No React, no store.
import type { GameState } from "@/types/GameState";
import { WorkerStatus, type Worker } from "@/types/Workers";

/** Our civilians with no orders this turn (available and not disbanding), in map order (row, then column). */
export function idleCivilians(state: GameState, nationId: string): Worker[] {
  return state.map.tiles.flatMap((row) =>
    row.flatMap((tile) => tile.workers.filter((w) => w.nationId === nationId && w.status === WorkerStatus.Available && !w.pendingDisband)),
  );
}

/** The idle civilian after `currentId` in map order, wrapping; the first when `currentId` is not idle or not given. */
export function nextCivilian(state: GameState, nationId: string, currentId: string | undefined): string | undefined {
  const idle = idleCivilians(state, nationId);
  if (idle.length === 0) return undefined;
  const at = currentId === undefined ? -1 : idle.findIndex((w) => w.id === currentId);
  return idle[(at + 1) % idle.length].id;
}

/** The map's line once F5 selected a civilian. */
export const civilianSelectedText = (type: string, place: string): string =>
  `${type.charAt(0).toUpperCase()}${type.slice(1)} selected at ${place}. Click a tile to send it; F5 for the next, Escape to drop it.`;

/** F5 with nothing left. */
export const NO_CIVILIAN_TEXT = "Every civilian of ours has its orders this turn.";

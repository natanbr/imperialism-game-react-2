// FR-1215 (J12, OC-32): the civilians F5 cycles through, as the original's F5 selects civilians. No React, no store.
import type { GameState } from "@/types/GameState";
import { WorkerStatus, type Worker } from "@/types/Workers";

/**
 * Our civilians with no orders this turn (available and not disbanding), in map order (row, then column). FR-1302,
 * FR-1303: `aside` holds the ones the player put to sleep or gave "No orders this turn"; they are left out.
 */
export function idleCivilians(state: GameState, nationId: string, aside: ReadonlySet<string> = NONE): Worker[] {
  return state.map.tiles.flatMap((row) =>
    row.flatMap((tile) => tile.workers.filter((w) => w.nationId === nationId && w.status === WorkerStatus.Available && !w.pendingDisband && !aside.has(w.id))),
  );
}

const NONE: ReadonlySet<string> = new Set();

/** The idle civilian after `currentId` in map order, wrapping; the first when `currentId` is not idle or not given. */
export function nextCivilian(state: GameState, nationId: string, currentId: string | undefined, aside: ReadonlySet<string> = NONE): string | undefined {
  const all = idleCivilians(state, nationId);
  const idle = all.filter((w) => !aside.has(w.id) || w.id === currentId);
  const candidates = idle.filter((w) => !aside.has(w.id));
  if (candidates.length === 0) return undefined;
  const at = currentId === undefined ? -1 : idle.findIndex((w) => w.id === currentId);
  for (let step = 1; step <= idle.length; step++) {
    const next = idle[(at + step + idle.length) % idle.length];
    if (!aside.has(next.id)) return next.id;
  }
  return undefined;
}

/** FR-1302, FR-1303: the units put aside, as one set: those skipped this turn and those asleep. */
export const asideOf = (s: { skippedUnitIds: readonly string[]; sleepingUnitIds: readonly string[] }): ReadonlySet<string> =>
  new Set([...s.skippedUnitIds, ...s.sleepingUnitIds]);

/** The map's line once F5 selected a civilian. */
export const civilianSelectedText = (type: string, place: string): string =>
  `${type.charAt(0).toUpperCase()}${type.slice(1)} selected at ${place}. Click a tile to send it; F5 for the next, Escape to drop it.`;

/** F5 with nothing left. */
export const NO_CIVILIAN_TEXT = "Every civilian of ours has its orders this turn.";

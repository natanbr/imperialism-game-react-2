import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { cursorArtOf, cursorOf, requestCursor, serverCursorOf, subscribeCursors, type CursorAction } from './tileCursor';

export interface TileVisuals {
  /** FR-1650: 1 px that draws nothing, so the tile stays 42 px (FR-088) and no grid cuts the map up. */
  border: string;
  cursor: string;
}

const NO_LINE = '1px solid transparent';

/**
 * Hook to compute visual properties for a tile. The selection mark is TileBase's own element (FR-110, FR-326).
 * The cursor is the art pack's picture of what a click would do (FR-330): a tile re-renders when its cursor is drawn,
 * and only then, since the snapshot is the cursor's own string. Its picture starts loading when the tile subscribes,
 * after React's commit; the snapshot only reads (FR-342).
 *
 * @param possibleAction - What a click on this tile would do (FR-379): a job, a construction, a plain move or nothing
 * @returns Visual properties for rendering the tile
 */
export function useTileVisuals(possibleAction: CursorAction): TileVisuals {
  const art = cursorArtOf(possibleAction);
  const subscribe = useCallback(
    (listener: () => void) => {
      const stop = subscribeCursors(listener);
      if (art) requestCursor(art);
      return stop;
    },
    [art]
  );
  const cursor = useSyncExternalStore(
    subscribe,
    () => cursorOf(possibleAction),
    () => serverCursorOf(possibleAction)
  );
  return useMemo(() => ({ border: NO_LINE, cursor }), [cursor]);
}

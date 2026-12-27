// Hold Space and drag the mouse to move the map (FR-1600 to FR-1603), as in drawing programs. The camera stays the
// container's scroll position (FR-083), so a drag only sets that and the browser keeps it inside the map.
// The container's `data-pan` says where it stands: "ready" (Space held) or "dragging"; the style sheet draws the hand from
// it and useEdgeScroll waits while it is there. It is set here, not by React: a held key redraws no tile.
import { useEffect, type RefObject } from "react";
import { selectShowsProvinces } from "@/store/capitalSiteView";
import { useGameStore } from "@/store/rootStore";
import { isDialogOpen, isField } from "./useMapKeyboard";

export function useMapDragPan(containerRef: RefObject<HTMLDivElement | null>): void {
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    /** Space is down, pressed where the map may take it. */
    let held = false;
    /** The hand was used since Space went down (a drag, or the pointer moved over the map): its release presses nothing. */
    let used = false;
    /** The drag: where the pointer and the scroll stood when it began, and the map's zoom then. */
    let drag: { pointerId: number; x: number; y: number; left: number; top: number; zoom: number } | undefined;
    /** The click that the browser sends at a drag's end is not the player's. */
    let swallowClick = false;
    let pointer = { x: NaN, y: NaN };

    const show = () => {
      if (drag) el.dataset.pan = "dragging";
      else if (held) el.dataset.pan = "ready";
      else delete el.dataset.pan;
    };
    const overMap = (e: Event) => e.target instanceof Node && el.contains(e.target);
    /** A dialog, the City and the province layer have the pointer and the keys to themselves. */
    const isMapCovered = () => {
      const state = useGameStore.getState();
      return isDialogOpen() || state.isCityOpen || selectShowsProvinces(state);
    };
    const anchor = (e: PointerEvent) => ({
      pointerId: e.pointerId, x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop, zoom: useGameStore.getState().zoom,
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== " ") return;
      if (!held) {
        if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || isField(e.target) || isMapCovered()) return;
        held = true;
        used = false;
        show();
      }
      // With no control focused, or once the hand is used, Space scrolls nothing
      if (used || e.target === document.body) e.preventDefault();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key !== " " || !held) return;
      // FR-1602: a button still focused from an earlier click (Advance Turn) is pressed by Space's release
      if (used) {
        e.preventDefault();
        // Without its release Chrome would draw the button pressed for good; a click on the map takes the focus too
        if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
      }
      held = false;
      show();
    };
    const onPointerDown = (e: PointerEvent) => {
      swallowClick = false;
      if (!held || drag || e.button !== 0 || e.pointerType === "touch" || !overMap(e) || isMapCovered()) return;
      drag = anchor(e);
      used = true;
      swallowClick = true;
      // The drag goes on over the pane, the bar and past the window's edge
      el.setPointerCapture(e.pointerId);
      show();
    };
    // Keeps the focus where it is, and the browser from dragging a picture
    const onMouseDown = (e: MouseEvent) => {
      if (drag) e.preventDefault();
    };
    const onPointerMove = (e: PointerEvent) => {
      // A browser may send a move with the pointer still, when what lies under it changes
      const moved = e.clientX !== pointer.x || e.clientY !== pointer.y;
      pointer = { x: e.clientX, y: e.clientY };
      if (!moved) return;
      if (held && overMap(e)) used = true;
      if (!drag || e.pointerId !== drag.pointerId) return;
      // Zoomed during the drag ("+", "-"): go on from the new view
      if (drag.zoom !== useGameStore.getState().zoom) drag = anchor(e);
      el.scrollLeft = drag.left - (e.clientX - drag.x);
      el.scrollTop = drag.top - (e.clientY - drag.y);
    };
    const onPointerEnd = (e: PointerEvent) => {
      if (e.pointerId !== drag?.pointerId) return;
      drag = undefined;
      show();
    };
    const onClick = (e: MouseEvent) => {
      // detail 0: a click from the keyboard
      if (!swallowClick || e.detail === 0) return;
      swallowClick = false;
      e.preventDefault();
      e.stopPropagation();
    };
    // The key's release goes to another window
    const onBlur = () => {
      held = false;
      drag = undefined;
      show();
    };

    // Before the page's own handlers, which read `defaultPrevented` or would take the click
    const capture = { capture: true };
    window.addEventListener("keydown", onKeyDown, capture);
    window.addEventListener("keyup", onKeyUp, capture);
    window.addEventListener("pointerdown", onPointerDown, capture);
    window.addEventListener("mousedown", onMouseDown, capture);
    window.addEventListener("pointermove", onPointerMove, capture);
    window.addEventListener("pointerup", onPointerEnd, capture);
    window.addEventListener("pointercancel", onPointerEnd, capture);
    window.addEventListener("click", onClick, capture);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown, capture);
      window.removeEventListener("keyup", onKeyUp, capture);
      window.removeEventListener("pointerdown", onPointerDown, capture);
      window.removeEventListener("mousedown", onMouseDown, capture);
      window.removeEventListener("pointermove", onPointerMove, capture);
      window.removeEventListener("pointerup", onPointerEnd, capture);
      window.removeEventListener("pointercancel", onPointerEnd, capture);
      window.removeEventListener("click", onClick, capture);
      window.removeEventListener("blur", onBlur);
    };
  }, [containerRef]);
}

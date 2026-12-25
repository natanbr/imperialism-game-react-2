import React, { useEffect, useState } from "react";

/** What the nearest control or tile under `target` says it is: its tooltip, else its accessible name (a tile's, FR-095). */
export function hintOf(target: EventTarget | null): string {
  if (!(target instanceof Element)) return "";
  const el = target.closest('[title], [data-tile-id], button[aria-label], [role="button"][aria-label]');
  return el?.getAttribute("title") || el?.getAttribute("aria-label") || "";
}

/**
 * FR-1405: the original writes what the mouse is over at the right end of its title bar (docs/report/original-reference,
 * "Side panel"); its picture buttons have no captions because of it. Ours says the same for a button (its tooltip, at once
 * instead of after the browser's delay) and for a map tile (its land, goods, level and owner). For the eye only: assistive
 * technology has the names themselves, so the line is hidden from it.
 */
export const HoverHint: React.FC = () => {
  const [hint, setHint] = useState("");
  useEffect(() => {
    const show = (e: Event) => setHint(hintOf(e.target));
    const clear = () => setHint("");
    document.addEventListener("pointerover", show);
    document.addEventListener("focusin", show);
    document.documentElement.addEventListener("pointerleave", clear);
    return () => {
      document.removeEventListener("pointerover", show);
      document.removeEventListener("focusin", show);
      document.documentElement.removeEventListener("pointerleave", clear);
    };
  }, []);
  return (
    <p className="hover-hint" aria-hidden="true" data-testid="hover-hint">
      {hint}
    </p>
  );
};

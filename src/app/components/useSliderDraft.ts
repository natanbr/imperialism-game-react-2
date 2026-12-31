import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

/**
 * A range input that sends its amount once, on release (FR-1043, FR-1672): while it is dragged the amount is only shown.
 * `commit` goes on the release handlers (pointer up, touch end, key up, blur), `setDraft` on each step of a drag. A refused
 * order leaves the engine's `value`, and the slider snaps back to it.
 */
export function useSliderDraft(value: number, onChange: (value: number) => unknown) {
  const input = useRef<HTMLInputElement>(null);
  /** The amount shown while dragging; null when the row shows the engine's. */
  const [draft, setDraft] = useState<number | null>(null);
  // The latest props for the native listener and the release handlers, which may run before the next render
  const latest = useRef({ value, onChange });
  /** The last amount sent, from the value it was sent against: a release seen twice (change, then pointer up) sends once. */
  const sent = useRef<{ from: number; to: number } | null>(null);
  useLayoutEffect(() => {
    latest.current = { value, onChange };
    // The amount moved since, by this order or a button: the same drag may be meant again
    if (sent.current && sent.current.from !== value) sent.current = null;
  });

  const commit = useCallback(() => {
    const el = input.current;
    if (!el) return;
    const next = Number(el.value);
    const { value: now, onChange: send } = latest.current;
    setDraft(null);
    if (next === now) return;
    if (sent.current && sent.current.from === now && sent.current.to === next) return;
    sent.current = { from: now, to: next };
    send(next);
  }, []);

  // The input's native change event fires on release (and per key); React's onChange fires on every step of a drag
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    el.addEventListener("change", commit);
    return () => el.removeEventListener("change", commit);
  }, [commit]);

  return { input, shown: draft ?? value, setDraft, commit };
}

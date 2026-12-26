import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { leftInWindow } from "./hudView";
import { PaneButton } from "./PaneButton";

export interface PaneMenuEntry {
  name: string;
  /** Why it does nothing now; absent when it opens its screen. */
  refusal?: string;
  run: () => void;
}

/**
 * A menu under one of the pane's view buttons (FR-1401): Game and Help. A menu button by the ARIA pattern (FR-1260): Enter,
 * Space or Down open it on the first item, Up on the last; Up, Down (wrapping), Home and End move; Enter or Space choose;
 * Escape closes it with the focus back on the button; Tab or a click outside closes it. Disabled items stay focusable
 * (`aria-disabled`, their reason as the tooltip), so the keys skip none. Fixed under the button, inside the window.
 */
export const PaneMenu: React.FC<{
  name: string;
  title: string;
  icon: React.ReactNode;
  /** Read only while the menu is open. */
  entries: () => PaneMenuEntry[];
  buttonRef: React.RefObject<HTMLButtonElement | null>;
}> = ({ name, title, icon, entries: read, buttonRef: button }) => {
  const [open, setOpen] = useState<false | "first" | "last">(false);
  const list = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const entries = open ? read() : [];

  const items = () => [...(list.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])];
  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  };

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const el = list.current;
      if (button.current && el) placeUnder(button.current, el);
    };
    place();
    const all = [...(list.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])];
    (open === "last" ? all.at(-1) : all[0])?.focus({ preventScroll: true });
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [open, button]);

  useEffect(() => {
    if (!open) return;
    // A press outside the menu and its button closes it, as a click elsewhere closes the original's
    const outside = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!list.current?.contains(target) && !button.current?.contains(target)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open, button]);

  const choose = (entry: PaneMenuEntry) => {
    if (entry.refusal) return;
    setOpen(false);
    // The focused item leaves with the menu: the button takes the focus first, so the screen opens from it and gives it back
    button.current?.focus();
    entry.run();
  };

  const onButtonKey = (e: React.KeyboardEvent) => {
    const at = e.key === "ArrowUp" ? "last" : ["Enter", " ", "ArrowDown"].includes(e.key) ? "first" : undefined;
    if (!at) return;
    e.preventDefault();
    setOpen(at);
  };

  const onMenuKey = (e: React.KeyboardEvent) => {
    const all = items();
    const at = all.indexOf(document.activeElement as HTMLButtonElement);
    const move = (index: number) => {
      e.preventDefault();
      all[(index + all.length) % all.length]?.focus();
    };
    switch (e.key) {
      case "ArrowDown": return move(at + 1);
      case "ArrowUp": return move(at - 1);
      case "Home": return move(0);
      case "End": return move(all.length - 1);
      case "Escape":
        e.preventDefault();
        e.stopPropagation();
        return close(true);
      case "Tab":
        return close(false);
      case "Enter":
      case " ":
        e.preventDefault();
        if (at >= 0) choose(entries[at]);
    }
  };

  return (
    <>
      <PaneButton
        ref={button}
        name={name}
        title={title}
        icon={icon}
        aria-haspopup="menu"
        aria-expanded={open !== false}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((was) => (was ? false : "first"))}
        onKeyDown={onButtonKey}
      />
      {open && (
        <div ref={list} id={menuId} role="menu" aria-label={name} className="help-menu" data-edge-scroll="" onKeyDown={onMenuKey}>
          {entries.map((entry) => (
            <button
              key={entry.name}
              type="button"
              role="menuitem"
              tabIndex={-1}
              className="help-menu-item"
              aria-disabled={entry.refusal ? true : undefined}
              title={entry.refusal}
              onClick={() => choose(entry)}
            >
              {entry.name}
            </button>
          ))}
        </div>
      )}
    </>
  );
};

/** Hangs a fixed panel 4 px under its button, inside the window (FR-480). */
export function placeUnder(anchor: HTMLElement, el: HTMLElement): void {
  const box = anchor.getBoundingClientRect();
  el.style.left = `${leftInWindow(box.left, el.getBoundingClientRect().width, window.innerWidth)}px`;
  el.style.top = `${box.bottom + 4}px`;
  el.style.maxHeight = `${Math.max(120, window.innerHeight - box.bottom - 12)}px`;
}

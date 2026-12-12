import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { battlesFoughtBy } from "@/engine";
import { useGameStore } from "@/store/rootStore";
import { ministerAdvice } from "../news/ministerAdvice";
import { BarButton } from "./ActionButtons";
import { leftInWindow } from "./hudView";

interface Entry {
  name: string;
  /** Why it does nothing now; absent when it opens its screen. */
  refusal?: string;
  run: () => void;
}

/**
 * FR-1260, FR-1261 (J20; the original's "Help" menu, live Easy pass `easy/e26`): one menu button in the top bar that groups
 * the screens we already have, in the original's order: Advice (the Imperial Times, where the ministers' advice is,
 * FR-658 to FR-660), Tips (How to play, FR-430), Newspaper (the Imperial Times, FR-657), Deal Book, Battle Report (last
 * turn's battles of ours on the Battle screen again, FR-232) and Status (the Stats dialog, FR-568, `onStatus`). A menu
 * button by the ARIA pattern: Enter, Space or Down open it on the first item, Up on the last; Up, Down (wrapping), Home and
 * End move; Enter or Space choose; Escape closes it with the focus back on Help; Tab or a click outside closes it.
 * Disabled items stay focusable (`aria-disabled`, their reason as the tooltip), so the keys skip none. Fixed under the
 * button, inside the window, as New game's question (FR-480), so the strip's sideways scroll never clips it.
 */
export const HelpMenu: React.FC<{ onStatus: () => void }> = ({ onStatus }) => {
  const [open, setOpen] = useState<false | "first" | "last">(false);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const report = useGameStore((s) => s.eventLog[s.eventLog.length - 1]);
  const game = useGameStore((s) => s.game);
  const nationId = useGameStore((s) => s.activeNationId);
  const openImperialTimes = useGameStore((s) => s.openImperialTimes);
  const openHowToPlay = useGameStore((s) => s.openHowToPlay);
  const openDealBook = useGameStore((s) => s.openDealBook);
  const showBattles = useGameStore((s) => s.showBattles);

  const entries = useMemo((): Entry[] => {
    if (!open) return [];
    const events = report?.events ?? [];
    const advice = ministerAdvice(game, nationId, events).length > 0;
    const battles = battlesFoughtBy(events, nationId);
    return [
      { name: "Advice", ...(!advice && { refusal: "No advice from our ministers this turn" }), run: openImperialTimes },
      { name: "Tips", run: openHowToPlay },
      { name: "Newspaper", run: openImperialTimes },
      { name: "Deal Book", run: openDealBook },
      { name: "Battle Report", ...(battles.length === 0 && { refusal: "No battle of ours last turn" }), run: () => showBattles(battles) },
      { name: "Status", run: onStatus },
    ];
  }, [open, report, game, nationId, openImperialTimes, openHowToPlay, openDealBook, showBattles, onStatus]);

  const items = () => [...(list.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])];
  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  };

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const anchor = button.current;
      const el = list.current;
      if (!anchor || !el) return;
      el.style.left = `${leftInWindow(anchor.getBoundingClientRect().left, el.getBoundingClientRect().width, window.innerWidth)}px`;
    };
    place();
    const all = items();
    (open === "last" ? all.at(-1) : all[0])?.focus({ preventScroll: true });
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    // A press outside the menu and its button closes it, as a click elsewhere closes the original's
    const outside = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!list.current?.contains(target) && !button.current?.contains(target)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  const choose = (entry: Entry) => {
    if (entry.refusal) return;
    setOpen(false);
    // The focused item leaves with the menu: Help takes the focus first, so the screen opens from it and gives it back on close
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
        return;
    }
  };

  return (
    <>
      <BarButton
        ref={button}
        name="Help"
        title="Help: advice, tips, the newspaper, the Deal Book, the last battle and the status"
        icon={<span className="topbar-glyph" aria-hidden="true" />}
        aria-haspopup="menu"
        aria-expanded={open !== false}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((was) => (was ? false : "first"))}
        onKeyDown={onButtonKey}
      />
      {open && (
        <div ref={list} id={menuId} role="menu" aria-label="Help" className="help-menu" data-edge-scroll="" onKeyDown={onMenuKey}>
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

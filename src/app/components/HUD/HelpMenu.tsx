import React, { useRef } from "react";
import { battlesFoughtBy } from "@/engine";
import { useGameStore } from "@/store/rootStore";
import { ministerAdvice } from "../news/ministerAdvice";
import { HudIcon } from "./orders/HudIcons";
import { PaneMenu, type PaneMenuEntry } from "./PaneMenu";

/**
 * FR-1260, FR-1261 (J20; the original's "Help" menu, live Easy pass `easy/e26`): one menu button that groups the screens we
 * already have, in the original's order: Advice (the Imperial Times, where the ministers' advice is, FR-658 to FR-660),
 * Tips (How to play, FR-430), Newspaper (the Imperial Times, FR-657), Deal Book, Battle Report (last turn's battles of ours
 * on the Battle screen again, FR-232) and Status (the Stats dialog, FR-568, `onStatus`). FR-1401: then our two ledgers the
 * original has no button for, the Warehouse and the Capital (every industry on one screen).
 */
export const HelpMenu: React.FC<{ onStatus: () => void }> = ({ onStatus }) => {
  const button = useRef<HTMLButtonElement>(null);
  const entries = (): PaneMenuEntry[] => {
    const { eventLog, game, activeNationId, openImperialTimes, openHowToPlay, openDealBook, showBattles, openWarehouse, openCapital } = useGameStore.getState();
    const events = eventLog[eventLog.length - 1]?.events ?? [];
    const advice = ministerAdvice(game, activeNationId, events).length > 0;
    const battles = battlesFoughtBy(events, activeNationId);
    return [
      { name: "Advice", ...(!advice && { refusal: "No advice from our ministers this turn" }), run: openImperialTimes },
      { name: "Tips", run: openHowToPlay },
      { name: "Newspaper", run: openImperialTimes },
      { name: "Deal Book", run: openDealBook },
      { name: "Battle Report", ...(battles.length === 0 && { refusal: "No battle of ours last turn" }), run: () => showBattles(battles) },
      { name: "Status", run: onStatus },
      { name: "Warehouse", run: openWarehouse },
      { name: "Capital", run: openCapital },
    ];
  };
  return (
    <PaneMenu
      buttonRef={button}
      name="Help"
      title="Help and reports: advice, tips, newspaper, Deal Book, last battle, status, warehouse"
      icon={<HudIcon name="help" size={34} />}
      entries={entries}
    />
  );
};

"use client";
import React from "react";
import { useGameStore } from "@/store/rootStore";
import { ordersGiven, orderStatusText } from "../city/orderStatus";
import { UiIcon } from "../art/ArtPicture";
import { buildingArt, CAPITOL_ART } from "../art/inkArt";
import styles from "./ScreenSwitch.module.css";

export type GameScreen = "transport" | "city" | "trade" | "diplomacy";

/** Opens one of the four screens in place of the others; the City, under a screen opened from it, stays open. */
export function showScreen(screen: GameScreen): void {
  const s = useGameStore.getState();
  if (screen !== "transport" && s.isTransportAllocationOpen) s.closeTransportAllocation();
  if (screen !== "trade" && s.isMarketOpen) s.closeMarket();
  if (screen !== "diplomacy" && s.isDiplomacyOpen) s.closeDiplomacy();
  // The one already open stays as it is (its key pressed again, FR-1417)
  if (screen === "transport" && !s.isTransportAllocationOpen) s.openTransportAllocation();
  else if (screen === "trade" && !s.isMarketOpen) s.openMarket();
  else if (screen === "diplomacy" && !s.isDiplomacyOpen) s.openDiplomacy();
  else if (screen === "city" && !s.isCityOpen) s.openCity();
}

/**
 * FR-1406 (owner 2026-12-25, the original's "way of doing things"): the original's four main screens each carry the four
 * screen buttons in their title bar, so the player goes from Transport to Trade without the map in between. The current
 * screen's button is marked and does nothing. FR-1050 (owner 2026-12-09: icon buttons for Transport, Board of Trade and
 * Diplomacy orders at the top of the City) and FR-1219 (each tooltip says whether orders were given this turn) hold here.
 */
export const ScreenSwitch: React.FC<{ current: GameScreen }> = ({ current }) => {
  const ordersThisTurn = useGameStore((s) => s.ordersThisTurn);
  const activeNationId = useGameStore((s) => s.activeNationId);
  const given = ordersGiven(ordersThisTurn, activeNationId);
  const screens: { id: GameScreen; name: string; tip: string; given?: boolean; icon: React.ReactNode }[] = [
    { id: "transport", name: "Transport orders", tip: "what the railways carry to the capital", given: given.transport, icon: <UiIcon src={buildingArt("railyard")} size={30} /> },
    { id: "city", name: "City", tip: "your industry, building by building", icon: <UiIcon src={CAPITOL_ART} size={30} /> },
    { id: "trade", name: "Board of Trade orders", tip: "buy and sell goods", given: given.trade, icon: <UiIcon name="market" size={30} /> },
    { id: "diplomacy", name: "Diplomacy orders", tip: "embassies, treaties, grants and trade policy", given: given.diplomacy, icon: <UiIcon name="diplomacy" size={30} /> },
  ];
  return (
    <div role="group" aria-label="Screens" className={styles.switch} data-testid="screen-switch">
      {screens.map((s) => {
        const here = s.id === current;
        return (
          <button key={s.id} type="button" className={styles.button} aria-label={s.name} aria-current={here ? "page" : undefined} aria-disabled={here || undefined}
            title={here ? `${s.name}: this screen` : `${s.name}: ${s.tip}${s.given === undefined ? "" : ` ${orderStatusText(s.given)}`}`}
            data-orders-given={s.given} onClick={here ? undefined : () => showScreen(s.id)}>
            {s.icon}
          </button>
        );
      })}
    </div>
  );
};

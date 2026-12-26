import React, { useCallback, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { selectWaitingCivilian } from "../hooks/mapActions";
import { useGameStore } from "../store/rootStore";
import { selectFoodForecast, selectUpkeepForecast } from "../store/selectors";
import { NewsPanel } from "./HUD/index";
import { Alerts } from "./HUD/Alerts";
import { ALL_GROUPS_CLOSED, HudGroups, type GroupId, type GroupsOpen } from "./HUD/HudGroups";
import { MiniMap } from "./HUD/MiniMap";
import { ScreenButtons, ViewButtons } from "./HUD/PaneButtons";
import { EndTurnButton } from "./HUD/EndTurnButton";
import { HudOrders, hudSelection } from "./HUD/orders/HudOrders";
import { foodWarningText, upkeepWarningText } from "./gameText";
import { borderThreat, playerWars } from "./HUD/hudView";

export type HudTab = "orders" | "help";
const TABS: readonly HudTab[] = ["orders", "help"];
const TAB_NAME: Record<HudTab, string> = { orders: "Orders", help: "Reports" };

/** FR-1309: how many alert lines the Help tab holds (its badge), so a shortfall or a war is never out of sight. */
function useAlertCount(): number {
  const game = useGameStore((s) => s.game);
  const playerId = useGameStore((s) => s.activeNationId);
  const saveFailed = useGameStore((s) => s.saveFailed);
  const food = useGameStore(selectFoodForecast);
  const upkeep = useGameStore(selectUpkeepForecast);
  return useMemo(() => {
    if (game.gameOver !== undefined) return saveFailed ? 1 : 0;
    return (saveFailed ? 1 : 0) + (foodWarningText(food) ? 1 : 0) + (upkeepWarningText(upkeep) ? 1 : 0) + playerWars(game, playerId).length + (borderThreat(game, playerId) ? 1 : 0);
  }, [game, playerId, saveFailed, food, upkeep]);
}

/**
 * The right pane, like the original's (FR-1301, owner 2026-12-11: "show minimap on top, and selected item actions ... and
 * advance turn at the bottom"; replaces the M12b pane of FR-470 to FR-473). FR-1400 (owner 2026-12-25): in the original's
 * fixed order: the view buttons (FR-1401), the mini map (FR-1096), the four screens (FR-1402), the selection with its
 * order buttons first (FR-1404), End Turn. Between the last two, two tabs: Orders, the selected unit's buttons or tile (HudOrders), and Help (FR-1309: "the other information should be in a
 * help section"; titled Reports since FR-1401 has the Help button): the alerts (FR-471), the news (FR-472) and the groups (FR-473), with a badge counting the alerts; End
 * Turn at its foot (FR-1308). A new selection shows Orders. `.hud-content` is the one scroll area with its fade (FR-235).
 * The groups' open state and the tab are this component's view state, never saved.
 */
export const HUD: React.FC<{ initialTab?: HudTab }> = ({ initialTab = "orders" }) => {
  const [open, setOpen] = useState<GroupsOpen>(ALL_GROUPS_CLOSED);
  const toggle = useCallback((id: GroupId) => setOpen((groups) => ({ ...groups, [id]: !groups[id] })), []);
  const [tab, setTab] = useState<HudTab>(initialTab);
  const tabsId = useId();
  const alerts = useAlertCount();
  const selectedWorkerId = useGameStore((s) => s.selectedWorkerId);
  const fleetSelection = useGameStore((s) => s.fleetSelection);
  const hudArmyProvinceId = useGameStore((s) => s.hudArmyProvinceId);
  const armySelection = useGameStore((s) => s.armySelection);
  const selectedTileId = useGameStore((s) => s.selectedTileId);
  const selectionKey = JSON.stringify(hudSelection({ selectedWorkerId, fleetSelection, hudArmyProvinceId, armySelection: armySelection && { provinceId: armySelection.provinceId }, selectedTileId }));
  // A new selection shows its orders (not the first render's: the pane opens on `initialTab`)
  // A layout effect, so a line that selects a tile and then focuses Tile Info's heading at once finds it (showTile.ts)
  const shownKey = useRef(selectionKey);
  const shownTile = useRef(selectedTileId);
  useLayoutEffect(() => {
    // Escape drops a unit and leaves the tile it stood on: no new selection either
    const wasOnTile = shownTile.current === selectedTileId;
    shownTile.current = selectedTileId;
    if (shownKey.current === selectionKey) return;
    const before = JSON.parse(shownKey.current).kind;
    shownKey.current = selectionKey;
    if (wasOnTile && before !== "none" && JSON.parse(selectionKey).kind === "tile") return;
    // A selection dropped (End Turn clears the squadron and the army) leaves the tab as it is, so the news stays in sight
    if (JSON.parse(selectionKey).kind !== "none") setTab("orders");
  }, [selectionKey, selectedTileId]);
  // FR-1414: a turn that opens on Reports selects no civilian (endTurnAndGoOn), as the pane would not show whose click it is
  useLayoutEffect(() => {
    useGameStore.getState().setReportsOpen(tab === "help");
    return () => useGameStore.getState().setReportsOpen(false);
  }, [tab]);
  const showTab = (next: HudTab) => {
    setTab(next);
    if (next === "orders" && tab !== next && JSON.parse(selectionKey).kind === "none") selectWaitingCivilian();
  };

  return (
    <div className="hud-container" data-edge-scroll="horizontal-only">
      <ViewButtons />
      <MiniMap />
      <ScreenButtons />
      <div className="hud-content" id={`${tabsId}-panel`} role="tabpanel" aria-labelledby={`${tabsId}-${tab}`}>
        {tab === "orders" ? (
          <HudOrders />
        ) : (
          <>
            <Alerts />
            <NewsPanel />
            <HudGroups open={open} onToggle={toggle} />
          </>
        )}
      </div>
      <div role="tablist" aria-label="Right pane" className="hud-tabs">
        {TABS.map((t, index) => (
          <button key={t} id={`${tabsId}-${t}`} type="button" role="tab" className="hud-tab" aria-selected={t === tab}
            aria-controls={`${tabsId}-panel`} tabIndex={t === tab ? 0 : -1} data-testid={`hud-tab-${t}`}
            onClick={() => showTab(t)}
            onKeyDown={(event) => {
              if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
              event.preventDefault();
              const next = TABS[(index + 1) % TABS.length];
              showTab(next);
              event.currentTarget.ownerDocument.getElementById(`${tabsId}-${next}`)?.focus();
            }}>
            {TAB_NAME[t]}
            {t === "help" && alerts > 0 && (
              <span className="hud-tab-badge" data-testid="hud-alert-count" aria-label={`, ${alerts} ${alerts === 1 ? "alert" : "alerts"}`}>{alerts}</span>
            )}
          </button>
        ))}
      </div>
      <EndTurnButton />
    </div>
  );
};

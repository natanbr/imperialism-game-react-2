import React, { useEffect, useRef } from "react";
import type { GameState } from "@/types/GameState";
import type { Tile } from "@/types/Tile";
import { useGameStore } from "@/store/rootStore";
import { TileInfoPanel } from "../../TileInfoPanel";
import { NextArmyButton } from "../../army/NextArmyButton";
import { selectNextCivilian } from "@/hooks/mapActions";
import { asideOf, idleCivilians } from "../../nextCivilian";
import { CivilianOrders } from "./CivilianOrders";
import { ArmyOrders } from "./ArmyOrders";
import { FleetOrders } from "./FleetOrders";
import { HudAction, HudActions } from "./HudAction";
import styles from "./Orders.module.css";

/** FR-1301: what is selected, in the order a click selects it: a civilian, a squadron, an army, else a tile. */
export type HudSelection =
  | { kind: "civilian"; workerId: string }
  | { kind: "fleet"; fleetId: string }
  | { kind: "army"; provinceId: string }
  | { kind: "tile"; tileId: string }
  | { kind: "none" };

export function hudSelection(s: {
  selectedWorkerId?: string;
  fleetSelection: string | null;
  hudArmyProvinceId: string | null;
  armySelection: { provinceId: string } | null;
  selectedTileId?: string;
}): HudSelection {
  if (s.selectedWorkerId) return { kind: "civilian", workerId: s.selectedWorkerId };
  if (s.fleetSelection) return { kind: "fleet", fleetId: s.fleetSelection };
  const army = s.hudArmyProvinceId ?? s.armySelection?.provinceId;
  if (army) return { kind: "army", provinceId: army };
  if (s.selectedTileId) return { kind: "tile", tileId: s.selectedTileId };
  return { kind: "none" };
}

/** Nothing selected: Next civilian and Next unit, and how many wait for orders. */
const NothingSelected: React.FC = () => {
  const game = useGameStore((s) => s.game);
  const nationId = useGameStore((s) => s.activeNationId);
  const skipped = useGameStore((s) => s.skippedUnitIds);
  const sleeping = useGameStore((s) => s.sleepingUnitIds);
  const idle = idleCivilians(game, nationId, asideOf({ skippedUnitIds: skipped, sleepingUnitIds: sleeping })).length;
  return (
    <section className={styles.panel} aria-label="Orders" data-testid="hud-nothing-selected">
      <p className={styles.hint} data-testid="tile-info-none">Select a civilian, an army or a squadron on the map, or a tile to see it.</p>
      <HudActions label="Select">
        <HudAction name="Next civilian" caption="Civilian" icon="next" onClick={selectNextCivilian}
          refusal={idle === 0 ? "Every civilian of ours has its orders this turn." : undefined} testId="next-civilian" />
      </HudActions>
      {idle > 0 && <p className={styles.unitLine}>{idle === 1 ? "1 civilian waits for orders." : `${idle} civilians wait for orders.`}</p>}
      <NextArmyButton className={styles.nextUnit} />
    </section>
  );
};

/**
 * FR-1301 (owner 2026-12-11: "replace it with actions similar to the original game ... we only need actions"): the
 * pane's Orders: the selected unit's picture and buttons (CivilianOrders, FleetOrders, ArmyOrders), a selected tile's
 * Tile Info (FR-470), or with nothing selected the Next buttons.
 */
export const HudOrders: React.FC = () => {
  const selectedWorkerId = useGameStore((s) => s.selectedWorkerId);
  const fleetSelection = useGameStore((s) => s.fleetSelection);
  const hudArmyProvinceId = useGameStore((s) => s.hudArmyProvinceId);
  const armySelection = useGameStore((s) => s.armySelection);
  const selectedTileId = useGameStore((s) => s.selectedTileId);
  const map = useGameStore((s) => s.game.map);
  const selection = hudSelection({ selectedWorkerId, fleetSelection, hudArmyProvinceId, armySelection, selectedTileId });
  // FR-1302 (replaces FR-448, FR-463): a new selection starts at the pane's top, where its picture and buttons are
  const top = useRef<HTMLSpanElement>(null);
  const key = JSON.stringify(selection);
  useEffect(() => {
    const pane = top.current?.closest<HTMLElement>(".hud-content");
    if (pane) pane.scrollTop = 0;
  }, [key]);
  const tile = selection.kind === "tile" ? map.tiles.flat().find((t) => t.id === selection.tileId) : undefined;
  return (
    <>
      <span ref={top} hidden />
      <SelectedOrders selection={selection} map={map} tile={tile} selectedTileId={selectedTileId} />
    </>
  );
};

const SelectedOrders: React.FC<{ selection: HudSelection; map: GameState["map"]; tile: Tile | undefined; selectedTileId: string | undefined }> = ({ selection, map, tile, selectedTileId }) => {
  switch (selection.kind) {
    case "civilian": {
      // FR-1302: the tile it stands on, folded under its orders (the original shows the unit, not the tile); another tile
      // clicked for viewing with the civilian kept (FR-149, FR-155) shows open, since the player asked to see it
      const at = map.tiles.flat().find((t) => t.workers.some((w) => w.id === selection.workerId));
      const viewed = selectedTileId && selectedTileId !== at?.id ? map.tiles.flat().find((t) => t.id === selectedTileId) : undefined;
      return (
        <>
          <CivilianOrders workerId={selection.workerId} />
          {viewed && <TileInfoPanel selectedTile={viewed} />}
          {!viewed && at && (
            <details className={styles.tileDetails} data-testid="civilian-tile">
              <summary>About this tile</summary>
              <TileInfoPanel selectedTile={at} />
            </details>
          )}
        </>
      );
    }
    case "fleet":
      return <FleetOrders fleetId={selection.fleetId} />;
    case "army":
      return <ArmyOrders provinceId={selection.provinceId} />;
    case "tile":
      return tile ? <TileInfoPanel selectedTile={tile} /> : <NothingSelected />;
    default:
      return <NothingSelected />;
  }
};

import React, { useCallback, useRef, useState } from "react";
import { centreOnCapital, toggleMapLayer } from "@/hooks/mapActions";
import { selectIsChoosingCapital } from "@/store/capitalSiteView";
import { useGameStore } from "@/store/rootStore";
import { nextZoom, zoomBy } from "@/hooks/useMapKeyboard";
import { UiIcon } from "../art/ArtPicture";
import { buildingArt } from "../art/inkArt";
import type { MapArea } from "../camera";
import { CityButton } from "../city/CityView";
import { TechnologyModal } from "../TechnologyModal";
import { AboutPanel } from "./AboutPanel";
import { ConfirmNewGame } from "./ConfirmNewGame";
import { DebugDashboard } from "./DebugDashboard";
import { HelpMenu } from "./HelpMenu";
import { HudIcon } from "./orders/HudIcons";
import { PaneButton } from "./PaneButton";
import { PaneMenu, type PaneMenuEntry } from "./PaneMenu";
import { StatsDialog } from "./StatsDialog";

/** The pictures in a pane button, large enough to read without a caption. */
const ICON = 34;

/** FR-1577: what a view that waits for the capital says. */
const SITE_FIRST = "choose the site of our capital first";

/** FR-1117, FR-1222: the terrain or the tactical map (the original's magnifier, which leaves the terrain for the world). */
const TacticalButton: React.FC = () => {
  const choosing = useGameStore(selectIsChoosingCapital);
  const on = useGameStore((s) => s.mapLayer === "provinces") && !choosing;
  return (
    <PaneButton
      name="Tactical map"
      title={choosing ? `Tactical map: ${SITE_FIRST}` : on ? "Tactical map on: click for the terrain" : "Tactical map: the provinces and armies in place of the terrain, to move fleets and armies"}
      icon={<HudIcon name="lens" size={ICON} />}
      aria-pressed={on}
      aria-disabled={choosing || undefined}
      onClick={choosing ? undefined : toggleMapLayer}
    />
  );
};

/**
 * FR-1401: the pane's first row, the original's four view buttons (docs/report/original-reference/README.md, "Side panel"):
 * the other map, technology, the game's file menu and help. Game holds New game (its question is a card, FR-109,
 * FR-1409), About, on the Demo level the Dashboard (FR-562) and after the end the final scores. Which of them is open is
 * view state only.
 */
export const ViewButtons: React.FC = () => {
  const [shown, setShown] = useState<"technology" | "new-game" | "about" | "dashboard" | "status" | undefined>();
  const choosing = useGameStore(selectIsChoosingCapital);
  const game = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setShown(undefined), []);
  const entries = (): PaneMenuEntry[] => {
    const state = useGameStore.getState();
    return [
      { name: "New game", run: () => setShown("new-game") },
      { name: "About", run: () => setShown("about") },
      ...(state.game.difficulty === "demo" ? [{ name: "Dashboard", run: () => setShown("dashboard") }] : []),
      ...(state.game.gameOver !== undefined ? [{ name: "Final scores", run: state.showGameOver }] : []),
    ];
  };
  return (
    <div className="pane-row" role="group" aria-label="Views" data-testid="pane-views">
      <TacticalButton />
      <PaneButton name="Technology" title={choosing ? `Technology: ${SITE_FIRST}` : "Technology: invest in new inventions"} aria-disabled={choosing || undefined} icon={<HudIcon name="gear" size={ICON} />} aria-haspopup="dialog" onClick={choosing ? undefined : () => setShown("technology")} />
      <PaneMenu buttonRef={game} name="Game" title="Game: start a new game, settings and credits" icon={<UiIcon name="newGame" size={ICON} />} entries={entries} />
      {shown === "new-game" && (
        <ConfirmNewGame
          onDone={() => {
            close();
            game.current?.focus();
          }}
        />
      )}
      <HelpMenu onStatus={() => setShown("status")} />
      {shown === "technology" && <TechnologyModal onClose={close} />}
      {shown === "about" && <AboutPanel onClose={close} />}
      {shown === "dashboard" && <DebugDashboard onClose={close} />}
      {shown === "status" && <StatsDialog onClose={close} />}
    </div>
  );
};

/**
 * FR-1402: the pane's second row under the mini map, the original's four screens in its order: Transport, Industry (our
 * City), Trade and Diplomacy; the keys 1 to 4 open them too (useKeyboardShortcuts.ts).
 */
export const ScreenButtons: React.FC = () => {
  const openTransport = useGameStore((s) => s.openTransportAllocation);
  const openMarket = useGameStore((s) => s.openMarket);
  const openDiplomacy = useGameStore((s) => s.openDiplomacy);
  return (
    <div className="pane-row" role="group" aria-label="Screens" data-testid="pane-screens">
      <PaneButton name="Transportation of Commodities" title="Transport: what the railways carry to the capital (key 1)" icon={<UiIcon src={buildingArt("railyard")} size={ICON} />} onClick={openTransport} />
      <CityButton />
      <PaneButton name="Open Market" title="Board of Trade: buy and sell goods (key 3)" icon={<UiIcon name="market" size={ICON} />} data-tutorial="market" onClick={openMarket} />
      <PaneButton name="Diplomacy" title="Diplomacy: embassies, treaties, grants and trade policy (key 4)" icon={<UiIcon name="diplomacy" size={ICON} />} data-tutorial="diplomacy" onClick={openDiplomacy} />
    </div>
  );
};

/** FR-1225: the zoom steps' tooltip while the province layer shows. */
export const ZOOM_ON_TERRAIN = "Zoom works on the terrain map";

/**
 * FR-368, FR-1403: the zoom steps, on the mini map's ribbon (they lay over the map's bottom left); the keys "+" and "-" and
 * Ctrl with the wheel too (useMapKeyboard, useMapZoomGestures). FR-1225: they work on the terrain only.
 */
export const ZoomButtons: React.FC<{ area: MapArea | undefined }> = ({ area }) => {
  const zoom = useGameStore((s) => s.zoom);
  const config = useGameStore((s) => s.game.map.config);
  const provinceLayer = useGameStore((s) => s.mapLayer === "provinces");
  const step = (by: 1 | -1, name: string, sign: string) => (
    <button type="button" className="minimap-button" aria-label={name} title={provinceLayer ? ZOOM_ON_TERRAIN : name}
      disabled={provinceLayer || area === undefined || nextZoom(zoom, by, area, config) === undefined} onClick={() => zoomBy(by)}>
      {sign}
    </button>
  );
  return (
    <div className="minimap-buttons" role="group" aria-label="Map zoom">
      {step(1, "Zoom in", "+")}
      {step(-1, "Zoom out", "−")}
    </div>
  );
};

/** FR-1403: Center on the mini map's ribbon, beside the zoom steps. */
export const CenterButton: React.FC = () => (
  <button type="button" className="minimap-button" aria-label="Center" title="Center Camera" onClick={centreOnCapital}>
    <UiIcon name="center" size={20} />
  </button>
);

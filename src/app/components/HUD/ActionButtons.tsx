import React from "react";
import { useGameStore } from "@/store/rootStore";
import { centreOnCapital } from "@/hooks/mapActions";
import { UiIcon } from "../art/ArtPicture";
import { CAPITOL_ART, buildingArt } from "../art/inkArt";

type BarButtonProps = Omit<React.ComponentProps<"button">, "children" | "title"> & {
  /** The accessible name, shown as the label (FR-469: the names are kept exactly). */
  name: string;
  icon: React.ReactNode;
  /** The mouse tooltip; the name unless a longer one is kept (Center Camera). */
  title?: string;
};

/**
 * One of the top bar's icon buttons (FR-468): the icon in FR-349's 20 px box, then the name as a `.topbar-label` span,
 * hidden from sight only below 1800 px of width (globals.css), so the visible label is the name (WCAG 2.5.3) and no space
 * stands between icon and label (FR-354).
 */
export const BarButton: React.FC<BarButtonProps> = ({ name, icon, title = name, className, ...button }) => (
  <button type="button" className={`btn btn-plain topbar-button${className ? ` ${className}` : ""}`} title={title} {...button}>
    {icon}
    <span className="topbar-label">{name}</span>
  </button>
);

/**
 * FR-531: a focus on a strip button scrolls the strip by the least amount that shows the whole button. Trap: Chromium's own
 * focus scroll leaves a partly shown button where it is (at 390 px Center lay at x 228 to 260 in a strip ending at 251).
 * Only the bar's buttons: New game's question, inside the strip too, is fixed and must not move it. `?.`: jsdom has no
 * scrollIntoView.
 */
const showFocusedButton = (e: React.FocusEvent<HTMLDivElement>) => {
  if (e.target instanceof HTMLElement && e.target.classList.contains("topbar-button")) e.target.scrollIntoView?.({ block: "nearest", inline: "nearest" });
};

/**
 * The top bar's buttons (FR-466): the six dialogs (Warehouse, Capital and Transport show their buildings, FR-334, the
 * others their interface icons; all from the one interface sheet, FR-664), Center, then `children` (the bar's New game and About), Final
 * scores at game over, all in a strip that scrolls sideways in a narrow window; Advance Turn last, outside the strip, so
 * it never scrolls away: the one End Turn control on the screen (card Q113).
 */
export const ActionButtons: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const endTurn = useGameStore((s) => s.endTurn);
  const locked = useGameStore((s) => s.endTurnLocked);
  const openWarehouse = useGameStore((s) => s.openWarehouse);
  const openCapital = useGameStore((s) => s.openCapital);
  const openMarket = useGameStore((s) => s.openMarket);
  const openDealBook = useGameStore((s) => s.openDealBook);
  const openDiplomacy = useGameStore((s) => s.openDiplomacy);
  const openTransportAllocation = useGameStore((s) => s.openTransportAllocation);
  const showGameOver = useGameStore((s) => s.showGameOver);
  const isOver = useGameStore((s) => s.game.gameOver !== undefined);
  const isCityOpen = useGameStore((s) => s.isCityOpen);
  const openCity = useGameStore((s) => s.openCity);
  const closeCity = useGameStore((s) => s.closeCity);

  // One accent colour for the primary action, Advance Turn (FR-086); the rest are plain.
  return (
    <div className="topbar-buttons">
      <div className="topbar-strip" data-testid="topbar-strip" onFocus={showFocusedButton}>
        {/* FR-726: the City, the capital's buildings, the main way into its screens; pressed while it shows */}
        <BarButton
          name="City"
          title={isCityOpen ? "Back to the map" : "City: click a building to open it"}
          aria-pressed={isCityOpen}
          className="topbar-city"
          onClick={isCityOpen ? closeCity : openCity}
          icon={<UiIcon src={CAPITOL_ART} />}
        />
        <div className="action-buttons-container">
          <BarButton name="Open Warehouse" onClick={openWarehouse} icon={<UiIcon src={buildingArt("warehouse")} />} />
          <BarButton name="Open Capital" onClick={openCapital} icon={<UiIcon src={CAPITOL_ART} />} />
          <BarButton name="Open Market" onClick={openMarket} icon={<UiIcon name="market" />} />
          <BarButton name="Deal Book" onClick={openDealBook} icon={<UiIcon name="dealBook" />} />
          <BarButton name="Diplomacy" onClick={openDiplomacy} icon={<UiIcon name="diplomacy" />} />
          <BarButton
            name="Transportation of Commodities"
            onClick={openTransportAllocation}
            icon={<UiIcon src={buildingArt("railyard")} />}
          />
        </div>
        {/* The title e2e/islands.spec.ts and tests/ui/camera.test.tsx find it by */}
        <BarButton name="Center" title="Center Camera" onClick={centreOnCapital} icon={<UiIcon name="center" />} />
        {children}
        {isOver && <BarButton name="Final scores" onClick={showGameOver} icon={<UiIcon name="finalScores" />} />}
      </div>
      {/* The store ignores advanceTurn after the end too (FR-077); the button says so (FR-076). FR-423: locked for
          600 ms after each turn; aria-disabled, not disabled, so it keeps the focus (Playwright waits for it too). */}
      <button
        type="button"
        onClick={endTurn}
        className="btn btn-primary topbar-advance"
        disabled={isOver}
        aria-busy={locked || undefined}
        aria-disabled={locked || undefined}
        title={isOver ? "The game is over" : undefined}
      >
        Advance Turn <UiIcon name="advanceTurn" />
      </button>
    </div>
  );
};

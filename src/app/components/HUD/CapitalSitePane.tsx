import React from "react";
import { buildCapitalAt } from "@/hooks/mapActions";
import { selectSuggestedSite } from "@/store/capitalSiteView";
import { useGameStore } from "@/store/rootStore";
import { MiniMap } from "./MiniMap";
import { ViewButtons } from "./PaneButtons";
import orders from "./orders/Orders.module.css";

/** FR-1577: the pane while the capital's site is open. As in the original it holds the world map and no order, screen or Advance Turn. */
export const CapitalSitePane: React.FC = () => {
  const suggested = useGameStore(selectSuggestedSite);
  return (
    <div className="hud-container" data-edge-scroll="horizontal-only">
      <ViewButtons />
      <MiniMap />
      <div className="hud-content" data-testid="site-pane">
        <div className={orders.section}>
          <h3 className={orders.sectionTitle}>Choose the city site</h3>
          <p>Click a framed tile to see the food a capital there would collect. The game begins once it stands.</p>
          {suggested && (
            <button type="button" className="btn" onClick={() => buildCapitalAt(suggested.id)}>
              Use the suggested site
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

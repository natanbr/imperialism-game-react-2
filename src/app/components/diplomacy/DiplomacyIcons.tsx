import React from "react";
import { COUNCIL_ART, DIPLOMACY_ART, TOWN_STATUS_ART, UI_ART, artFileOf, buildingArt, goodsArt, regimentArt, shipArt } from "../art/inkArt";
import type { TradeCommodity } from "@/types/Market";
import type { DiplomacyIconName } from "./iconNames";

/**
 * FR-1760 (owner 2026-12-31 of the drawn set: "I don't like the new artwork it doesn't fit the main game"; 2027-01-02: look 1,
 * the game's own paintings): every picture of the Diplomacy screen is one of the art pack's. A variant adds a mark in a corner.
 */
const PICTURE: Record<Exclude<DiplomacyIconName, `subsidy${number}`>, string> = {
  consulate: DIPLOMACY_ART.consulate,
  embassy: DIPLOMACY_ART.embassy,
  pact: DIPLOMACY_ART.pact,
  alliance: DIPLOMACY_ART.alliance,
  war: DIPLOMACY_ART.war,
  peace: DIPLOMACY_ART.peace,
  empire: DIPLOMACY_ART.empire,
  grant: DIPLOMACY_ART.grant,
  grantLocked: UI_ART.advanceTurn,
  grantStop: DIPLOMACY_ART.grant,
  boycott: DIPLOMACY_ART.boycott,
  colonyBoycott: DIPLOMACY_ART.empire,
  totalBoycott: DIPLOMACY_ART.boycott,
  province: TOWN_STATUS_ART.seat,
  army: regimentArt("regulars"),
  regiments: regimentArt("regulars"),
  industry: buildingArt("steelMill"),
  ship: shipArt("frigate"),
  exports: shipArt("indiaman"),
  imports: DIPLOMACY_ART.grant,
  favoured: UI_ART.finalScores,
  vote: COUNCIL_ART.ballot,
  offer: COUNCIL_ART.ballot,
  world: UI_ART.newGame,
  treaties: UI_ART.diplomacy,
  trade: UI_ART.market,
  swords: UI_ART.attack,
};

/** What stands at the lower right of a variant: another picture, or a red bar over the whole. */
const CORNER: Partial<Record<DiplomacyIconName, string>> = { totalBoycott: DIPLOMACY_ART.empire };
const BARRED: ReadonlySet<DiplomacyIconName> = new Set(["grantStop", "subsidy0", "colonyBoycott"]);

const pictureOf = (name: DiplomacyIconName): string => PICTURE[name as keyof typeof PICTURE] ?? DIPLOMACY_ART.subsidy;

interface Props {
  name: DiplomacyIconName;
  size?: number;
  className?: string;
  /** Inside another SVG, its place there. */
  x?: number;
  y?: number;
  /** The good's own picture in place of `name`'s (FR-1766). */
  good?: TradeCommodity;
}

/** One picture of the pack, in HTML or inside another SVG; the words beside it or its tooltip name it. */
export const DiplomacyIcon: React.FC<Props> = ({ name, size = 24, className, x, y, good }) => {
  const src = good ? goodsArt(good) : pictureOf(name);
  return (
    <svg x={x} y={y} width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true" focusable="false" data-icon={good ?? name} data-art={artFileOf(src)}>
      <image href={src} width="64" height="64" />
      {CORNER[name] && <image href={CORNER[name]} x="32" y="32" width="32" height="32" />}
      {BARRED.has(name) && <path d="M12 54 L52 10" fill="none" strokeWidth="7" strokeLinecap="round" style={{ stroke: "var(--color-bad)" }} />}
    </svg>
  );
};

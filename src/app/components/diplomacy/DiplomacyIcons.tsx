import React from "react";
import { COUNCIL_ART, DIPLOMACY_ART, TOWN_STATUS_ART, UI_ART, artFileOf, buildingArt, goodsArt, regimentArt, shipArt } from "../art/inkArt";
import type { TradeCommodity } from "@/types/Market";
import type { DiplomacyIconName } from "./iconNames";

/**
 * FR-1760 (owner 2026-12-31 of the drawn set: "I don't like the new artwork it doesn't fit the main game"; 2027-01-02: look 3, the
 * minister's desk): every picture of the Diplomacy screen is one of the art pack's. A variant adds a mark in a corner.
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
/** The rolls' cloth: a colour a treaty, as in the original. */
const ROLL = {
  consulate: "var(--color-roll-consulate)",
  embassy: "var(--color-roll-embassy)",
  pact: "var(--color-roll-pact)",
  alliance: "var(--color-roll-alliance)",
  empire: "var(--color-roll-empire)",
  peace: "var(--color-roll-peace)",
  war: "var(--color-roll-war)",
  boycott: "var(--color-roll-boycott)",
  colonyBoycott: "var(--color-roll-boycott)",
  totalBoycott: "var(--color-roll-boycott)",
} as const;

const isTreaty = (name: DiplomacyIconName): name is keyof typeof ROLL => name in ROLL;

/** One end of the roll, its paper wound up. */
const RollEnd: React.FC<{ x: number; cloth: string }> = ({ x, cloth }) => (
  <g transform={`translate(${x} 67)`} style={{ stroke: "var(--color-art-ink)" }}>
    <ellipse rx="12" ry="33" strokeWidth="3" style={{ fill: cloth }} />
    <ellipse rx="6" ry="19" strokeWidth="2" style={{ fill: `color-mix(in srgb, ${cloth} 70%, var(--color-art-ink))` }} />
    <path d="M2.5 -8 C-3 -8 -3 10 1 10 C4 10 4 1 1 1" fill="none" strokeWidth="1.6" strokeLinecap="round" />
  </g>
);

/**
 * FR-1769: a treaty on the desk: a roll in its own colour, as the original's scrolls, with the painting of what it does on a
 * cream seal in the middle. Any other picture stands as it is, `width` being the room a roll takes.
 */
export const TreatyRoll: React.FC<{ name: DiplomacyIconName; width: number }> = ({ name, width }) => {
  if (!isTreaty(name)) return <DiplomacyIcon name={name} size={Math.round(width * 0.68)} />;
  const cloth = ROLL[name];
  return (
    <svg width={width} height={Math.round((width * 146) / 192)} viewBox="0 0 192 146" aria-hidden="true" focusable="false" data-icon={name} data-roll="">
      <rect x="18" y="37" width="156" height="60" strokeWidth="3" style={{ fill: `color-mix(in srgb, ${cloth} 88%, var(--color-surface-raised))`, stroke: "var(--color-art-ink)" }} />
      <RollEnd x={18} cloth={cloth} />
      <RollEnd x={174} cloth={cloth} />
      <path d="M76 120 L74 142 L83 134 L94 143 L95 120 M98 120 L99 143 L109 134 L118 142 L115 120" strokeWidth="2" strokeLinejoin="round" style={{ fill: "var(--color-bad)", stroke: "var(--color-art-ink)" }} />
      <circle cx="96" cy="64" r="61" strokeWidth="3" style={{ fill: "var(--color-desk-paper)", stroke: "var(--color-art-ink)" }} />
      <circle cx="96" cy="64" r="55.5" fill="none" strokeWidth="1.8" style={{ stroke: "var(--color-art-brass-shade)" }} />
      <DiplomacyIcon name={name} size={84} x={54} y={22} />
    </svg>
  );
};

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

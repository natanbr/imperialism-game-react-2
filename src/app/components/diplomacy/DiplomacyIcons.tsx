import React from "react";
import type { Overture } from "@/engine";
import type { DiplomacyIconName } from "./iconNames";

/**
 * FR-1681 (owner 2026-12-30: "increase the amount of icons used, follow the idea of the original game"): the Diplomacy
 * screens' own pictures, after the original's: an overture is a sealed scroll in its own colour with its emblem (a coin for
 * the consulate, the top hat for the embassy, crossed swords for war), a grant a certificate, with a padlock when it is
 * paid each turn, a trade policy a ship on a round token that turns from green to red with the subsidy. The same emblem
 * stands on the map, in the countries list and in this turn's orders. Vector, one ink line and one light from the upper
 * left; every picture is decorative (the words are the control's name or its tooltip).
 */
const INK = "var(--color-art-ink)";
const BRASS = "var(--color-art-brass)";
const BRASS_LIGHT = "var(--color-art-brass-light)";
const BRASS_SHADE = "var(--color-art-brass-shade)";
const PAPER = "var(--color-art-paper)";
const WAX = "var(--color-art-wax)";
const WAX_LIGHT = "var(--color-art-wax-light)";
const STEEL = "var(--color-art-iron-light)";
const IRON = "var(--color-art-iron)";
const IRON_SHADE = "var(--color-art-iron-shade)";
const WOOD = "var(--color-art-wood)";
const WOOD_LIGHT = "var(--color-art-wood-light)";
const NIGHT = "var(--color-art-night)";
const LEAF = "var(--color-army-move)";
const LEAF_LIGHT = "var(--color-army-move-light)";
const GREEN_SHADE = "var(--color-army-move-shade)";
const GLINT = "var(--color-art-glint)";

const LINE = { stroke: INK, strokeWidth: 2.4, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const FINE = { ...LINE, strokeWidth: 1.6 } as const;
const shade = (colour: string, by: number) => `color-mix(in srgb, ${colour} ${100 - by}%, ${INK})`;
const tint = (colour: string, by: number) => `color-mix(in srgb, ${colour} ${100 - by}%, ${GLINT})`;

/** A leaf of the peace wreath, at `angle` degrees round (32, 32). */
const Leaf: React.FC<{ angle: number; turn: number; r: number }> = ({ angle, turn, r }) => {
  const a = (angle * Math.PI) / 180;
  return (
    <path d="M0 -8.5 C5 -4 5 3 0 8.5 C-5 3 -5 -4 0 -8.5 Z" fill={turn > 0 ? LEAF : LEAF_LIGHT} {...FINE}
      transform={`translate(${(32 + r * Math.cos(a)).toFixed(1)} ${(32 + r * Math.sin(a)).toFixed(1)}) rotate(${(angle + turn).toFixed(0)})`} />
  );
};

const Sword: React.FC<{ turn: number }> = ({ turn }) => (
  <g transform={`rotate(${turn} 32 32)`}>
    <path d="M28.5 42 V9 L32 2 L35.5 9 V42 Z" fill={STEEL} {...LINE} />
    <path d="M32 8 V40" fill="none" stroke={GLINT} strokeWidth="1.8" />
    <path d="M22 41 H42 V46 H22 Z" fill={BRASS} {...LINE} />
    <path d="M29.5 46 H34.5 V55 H29.5 Z" fill={WOOD} {...LINE} />
    <circle cx="32" cy="58" r="3.6" fill={BRASS} {...LINE} />
  </g>
);

const Pennant: React.FC<{ cloth: string; mirrored?: boolean }> = ({ cloth, mirrored }) => (
  <g transform={mirrored ? "translate(64 0) scale(-1 1)" : undefined}>
    <path d="M23 60 L41 6" fill="none" stroke={INK} strokeWidth="6.4" strokeLinecap="round" />
    <path d="M23 60 L41 6" fill="none" stroke={WOOD_LIGHT} strokeWidth="2.6" strokeLinecap="round" />
    <path d="M40.5 8 C48 3 53 13 62.5 8 L57 30 C48 34 43 24 34 28.5 Z" fill={cloth} {...LINE} />
    <path d="M43 11.5 C48.5 9.5 52.5 15 58 13.5" fill="none" stroke={GLINT} strokeOpacity="0.65" strokeWidth="1.8" strokeLinecap="round" />
    <circle cx="41.4" cy="5" r="3.2" fill={BRASS} {...FINE} />
  </g>
);

/** The emblems, each in a 64 x 64 box: on a scroll's seal, on the map and in the lists. */
const EMBLEM: Record<Overture, React.ReactNode> = {
  // The trade consulate: a gold coin
  consulate: (
    <>
      <circle cx="32" cy="32" r="26" fill={BRASS} {...LINE} />
      <path d="M12 40 A21.5 21.5 0 0 1 32 10.5" fill="none" stroke={BRASS_LIGHT} strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="32" r="20" fill="none" stroke={BRASS_SHADE} strokeWidth="1.8" />
      <path d="M32 14 V50" fill="none" stroke={INK} strokeWidth="3.4" strokeLinecap="round" />
      <path d="M40.5 25 C39 20.5 35.5 19.5 32 19.5 C27 19.5 23.5 22 23.5 26 C23.5 35 41 29 41 38 C41 42.4 37 44.7 32 44.7 C27.5 44.7 24 43 22.8 38.8" fill="none" stroke={INK} strokeWidth="4.2" strokeLinecap="round" />
    </>
  ),
  // The embassy: the ambassador's top hat, the original's mark
  embassy: (
    <>
      <path d="M16 10 C24 6.5 40 6.5 48 10 L45.5 47 H18.5 Z" fill={NIGHT} {...LINE} />
      <path d="M17.6 34.5 C26 38 38 38 46.4 34.5 L45.6 44.5 C38 48 26 48 18.4 44.5 Z" fill={WAX} {...FINE} />
      <path d="M3 45 C10 48.5 14 43 18.6 43.5 C26 47.5 38 47.5 45.4 43.5 C50 43 54 48.5 61 45 C59 55.5 46 58 32 58 C18 58 5 55.5 3 45 Z" fill={NIGHT} {...LINE} />
      <path d="M22 14 L23.3 32" fill="none" stroke={GLINT} strokeOpacity="0.7" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M11 51.5 C18 54 26 54.8 33 54.6" fill="none" stroke={GLINT} strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  // The non-aggression pact: a border wall with its gate shut
  pact: (
    <>
      <path d="M5 58 V13 H15 V20 H22.5 V13 H41.5 V20 H49 V13 H59 V58 Z" fill={IRON} {...LINE} />
      <path d="M7.5 15.5 H12.8 M25 15.5 H39 M51.4 15.5 H56.5" fill="none" stroke={STEEL} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M5 28 H59 M5 38 H20 M44 38 H59 M5 48 H20 M44 48 H59 M13 28 V38 M51 28 V38 M20 20 V28 M32 20 V28 M44 20 V28" fill="none" stroke={IRON_SHADE} strokeWidth="2" />
      <path d="M20 58 V41 A12 12 0 0 1 44 41 V58 Z" fill={WOOD} {...LINE} />
      <path d="M32 29.5 V58 M20.5 45 H43.5 M26 32 V58 M38 32 V58" fill="none" stroke={INK} strokeWidth="1.6" />
    </>
  ),
  // The alliance: two powers' flags crossed
  alliance: (
    <>
      <Pennant cloth="var(--color-flag-map-2)" mirrored />
      <Pennant cloth="var(--color-flag-map-1)" />
    </>
  ),
  war: (
    <g transform="translate(-5.4 -5) scale(1.17)">
      <Sword turn={45} />
      <Sword turn={-45} />
    </g>
  ),
  // Peace: the laurel wreath
  peace: (
    <>
      <path d="M32 55 A23 23 0 0 1 18 13.5 M32 55 A23 23 0 0 0 46 13.5" fill="none" stroke={GREEN_SHADE} strokeWidth="3" strokeLinecap="round" />
      {[112, 138, 164, 190, 216, 240].map((a) => (
        <React.Fragment key={a}>
          <Leaf angle={a} turn={-38} r={27} />
          <Leaf angle={a + 8} turn={38} r={18.5} />
          <Leaf angle={180 - a} turn={218} r={27} />
          <Leaf angle={172 - a} turn={142} r={18.5} />
        </React.Fragment>
      ))}
      <path d="M32 54 L22 62 M32 54 L42 62" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
      <path d="M32 54 L22 62 M32 54 L42 62" fill="none" stroke={WAX} strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="54" r="4.6" fill={WAX} {...FINE} />
    </>
  ),
  // Join the Empire: the imperial crown
  empire: (
    <>
      <path d="M14 26 C10 40 14 46 15 49 H49 C50 46 54 40 50 26 C45 17 37 15 32 15 C27 15 19 17 14 26 Z" fill={WAX} {...LINE} />
      <path d="M12 49 C4 36 6 22 17 21 C26 21 30 30 32 41 C34 30 38 21 47 21 C58 22 60 36 52 49 L46 49 C51 38 51 29 46 28.5 C40 28.5 37 38 35.5 49 H28.5 C27 38 24 28.5 18 28.5 C13 29 13 38 18 49 Z" fill={BRASS} {...LINE} />
      <path d="M27.8 49 C29.5 40 29.5 28 29 18 H35 C34.5 28 34.5 40 36.2 49 Z" fill={BRASS} {...LINE} />
      <path d="M10 48 C24 44.5 40 44.5 54 48 V57.5 C40 54 24 54 10 57.5 Z" fill={BRASS} {...LINE} />
      <path d="M13 50.6 C25 47.6 39 47.6 51 50.6" fill="none" stroke={BRASS_LIGHT} strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="32" cy="51.2" r="2.6" fill={WAX_LIGHT} {...FINE} />
      <circle cx="20" cy="52.4" r="2" fill={NIGHT} />
      <circle cx="44" cy="52.4" r="2" fill={NIGHT} />
      <circle cx="32" cy="14.5" r="5" fill={BRASS} {...LINE} />
      <path d="M32 1.5 V11 M27.5 5.5 H36.5" fill="none" stroke={INK} strokeWidth="5.4" strokeLinecap="round" />
      <path d="M32 2.2 V10 M28.2 5.5 H35.8" fill="none" stroke={BRASS_LIGHT} strokeWidth="2.2" strokeLinecap="round" />
    </>
  ),
};

/** Each scroll's paper, after the original's: white for peace, gold for trade, green for the embassy, grey for war. */
const SCROLL_PAPER: Record<Overture, string> = {
  peace: "var(--color-surface-raised)",
  consulate: "var(--color-art-brass-light)",
  embassy: "var(--color-relation-7)",
  war: "var(--color-relation-6)",
  pact: "var(--color-map-pact)",
  alliance: "color-mix(in srgb, var(--color-flag-map-2) 70%, var(--color-surface-raised))",
  empire: "var(--color-map-empire)",
};

/** The parchment padlock of a grant paid each turn (the original's locked grant). */
const PADLOCK = (
  <g transform="translate(26 24)">
    <path d="M10 17 V11.5 A8 8 0 0 1 26 11.5 V17" fill="none" stroke={INK} strokeWidth="8" />
    <path d="M10 17 V11.5 A8 8 0 0 1 26 11.5 V17" fill="none" stroke={STEEL} strokeWidth="3.6" />
    <rect x="4" y="16" width="28" height="22" rx="3" fill={BRASS} {...LINE} />
    <path d="M7.5 19.6 H28" stroke={BRASS_LIGHT} strokeWidth="2.2" strokeLinecap="round" />
    <path d="M18 23.5 A3.4 3.4 0 0 1 20 29.6 L21 34 H15 L16 29.6 A3.4 3.4 0 0 1 18 23.5 Z" fill={INK} />
  </g>
);

const CERTIFICATE = (
  <>
    <rect x="9" y="4" width="44" height="56" rx="2.5" fill={PAPER} {...LINE} />
    <rect x="13.5" y="8.5" width="35" height="47" fill="none" stroke="var(--color-flag-map-2)" strokeWidth="2" />
    <path d="M22 17 H40" fill="none" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
    <path d="M19 25 H43 M19 31 H43 M19 37 H34" fill="none" stroke={shade(PAPER, 45)} strokeWidth="2" strokeLinecap="round" />
    <path d="M20 48 L18 58 L22.5 55 L26 58 L25 48 Z" fill={shade(WAX, 15)} {...FINE} />
    <circle cx="22.5" cy="46" r="5.6" fill={WAX} {...FINE} />
  </>
);

const HULL_AND_SAILS = (ink: string, sail: string) => (
  <g stroke={ink} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
    <path d="M32 11 V46" fill="none" strokeWidth="2.6" />
    <path d="M22 16 V46 M43 17 V46" fill="none" />
    <path d="M26.5 14 C32 16.5 35 16.5 38.5 14 C40.5 21 40.5 28 38.5 34.5 C35 32.5 30 32.5 26.5 34.5 C28.5 28 28.5 21 26.5 14 Z" fill={sail} />
    <path d="M16.5 19 C20 21 22 21 24.5 19.5 C26 25 26 30 24.5 36 C21.5 34.3 19 34.3 15.5 36 C17.6 30 17.6 25 16.5 19 Z" fill={sail} />
    <path d="M41 20 C44 21.5 46.5 21.5 49 20 C50.6 25 50.6 30 49.5 36 C46.5 34.3 44 34.3 41 36 C42.4 30 42.4 25 41 20 Z" fill={sail} />
    <path d="M10.5 38.5 L16 41.5 H46.5 L53.5 38 C52.5 45.5 49 50.5 45 51.5 H19.5 C14.5 50 12 45 10.5 38.5 Z" fill={sail} />
    <path d="M17 45.5 H47.5" fill="none" />
  </g>
);

/** The round trade token: green, its right side red as far as the subsidy goes (the original's green-to-red buttons). */
const token = (percent: number, ground = LEAF): React.ReactNode => {
  const r = 26.5;
  const end = percent >= 100 ? undefined : ((percent / 100) * 360 - 90) * (Math.PI / 180);
  return (
    <>
      <circle cx="32" cy="32" r="29" fill={BRASS} {...LINE} />
      <circle cx="32" cy="32" r={r - 1} fill={percent >= 100 ? WAX : ground} />
      {end !== undefined && percent > 0 && (
        <path d={`M32 32 V${32 - r + 1} A${r - 1} ${r - 1} 0 ${percent > 50 ? 1 : 0} 1 ${(32 + (r - 1) * Math.cos(end)).toFixed(2)} ${(32 + (r - 1) * Math.sin(end)).toFixed(2)} Z`} fill={WAX} />
      )}
      <circle cx="32" cy="32" r={r - 1} fill="none" stroke={INK} strokeWidth="1.8" />
      <g transform="translate(4.2 4.6) scale(0.87)">{HULL_AND_SAILS(INK, tint(PAPER, 40))}</g>
    </>
  );
};

/** The bar across a refused ship, and the black cross of the colonies' boycott, as the original marks the two. */
const bar = (d: string, colour: string) => (
  <>
    <path d={d} fill="none" stroke={INK} strokeWidth="9.6" strokeLinecap="round" />
    <path d={d} fill="none" stroke={colour} strokeWidth="5.6" strokeLinecap="round" />
  </>
);
const ring = (colour: string) => (
  <>
    <circle cx="32" cy="32" r="27" fill="none" stroke={INK} strokeWidth="9" />
    <circle cx="32" cy="32" r="27" fill="none" stroke={colour} strokeWidth="5" />
  </>
);

const PLAIN: Record<Exclude<DiplomacyIconName, Overture>, React.ReactNode> = {
  grant: CERTIFICATE,
  grantLocked: (
    <>
      <g transform="translate(-6 0)">{CERTIFICATE}</g>
      {PADLOCK}
    </>
  ),
  grantStop: (
    <>
      {CERTIFICATE}
      {bar("M12 54 L52 10", WAX)}
    </>
  ),
  subsidy0: token(0, IRON),
  subsidy5: token(5),
  subsidy10: token(10),
  subsidy25: token(25),
  subsidy50: token(50),
  subsidy75: token(75),
  subsidy100: token(100),
  boycott: (
    <>
      {token(0)}
      {ring(WAX)}
      {bar("M14 14 L50 50", WAX)}
    </>
  ),
  colonyBoycott: (
    <>
      {token(0)}
      {bar("M32 6 V58 M6 32 H58", IRON_SHADE)}
      {ring(IRON_SHADE)}
    </>
  ),
  totalBoycott: (
    <>
      {token(0)}
      {bar("M32 6 V58 M6 32 H58", IRON_SHADE)}
      {ring(WAX)}
      {bar("M14 14 L50 50 M50 14 L14 50", WAX)}
    </>
  ),
  // A province: a piece of land with its flag
  province: (
    <>
      <path d="M6 40 L15 31 L27 34 L38 28 L51 32 L59 42 L52 55 L37 58 L25 54 L12 56 Z" fill={LEAF_LIGHT} {...LINE} />
      <path d="M12 52 L25 50 L37 54 L52 51" fill="none" stroke={LEAF} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M31 47 V7" fill="none" stroke={INK} strokeWidth="5.6" strokeLinecap="round" />
      <path d="M31 47 V7" fill="none" stroke={WOOD_LIGHT} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M33 8 C40 4 46 12 55 8 V24 C46 28 40 20 33 24 Z" fill={WAX} {...LINE} />
    </>
  ),
  army: EMBLEM.war,
  // A country's regiments, counted: a shield
  regiments: (
    <>
      <path d="M32 4 C40 10 49 11.5 56 11 C57.5 35 49 51 32 60 C15 51 6.5 35 8 11 C15 11.5 24 10 32 4 Z" fill={BRASS} {...LINE} />
      <path d="M32 12 C38 16 44 17.6 49 17.6 C49 35 43.5 45 32 52 Z" fill={WAX} />
      <path d="M32 12 C26 16 20 17.6 15 17.6 C15 35 20.5 45 32 52 Z" fill={NIGHT} />
      <path d="M32 12 V52" fill="none" stroke={BRASS_LIGHT} strokeWidth="3" />
    </>
  ),
  // An offer to us: a sealed letter
  offer: (
    <>
      <path d="M5 13 H59 V52 H5 Z" fill={PAPER} {...LINE} />
      <path d="M6 51 L26 32 M58 51 L38 32" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      <path d="M5 13 L32 37 L59 13 Z" fill={tint(PAPER, 45)} {...LINE} />
      <circle cx="32" cy="36" r="8.5" fill={WAX} {...LINE} />
      <path d="M27.5 33.5 A5.5 5.5 0 0 1 32 30.6" fill="none" stroke={WAX_LIGHT} strokeWidth="2.2" strokeLinecap="round" />
    </>
  ),
  industry: (
    <>
      <path d="M43 27 L45 6 H53 L55 27 Z" fill={WAX} {...LINE} />
      <path d="M5 58 V34 L18 24 V34 L31 24 V34 L44 24 H59 V58 Z" fill={WOOD_LIGHT} {...LINE} />
      <path d="M11 41 H18 V48 H11 Z M24 41 H31 V48 H24 Z" fill={BRASS_LIGHT} {...FINE} />
      <path d="M39 58 V42 H51 V58 Z" fill={IRON_SHADE} {...FINE} />
      <path d="M8 36 L18 28.5" stroke={GLINT} strokeOpacity="0.7" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  ship: <g transform="translate(-6.5 -7) scale(1.2)">{HULL_AND_SAILS(INK, tint(PAPER, 30))}</g>,
  // Goods out of the country (up out of the crate) and into it (down)
  exports: <Crate up />,
  imports: <Crate />,
  // The most favoured trading nation: a rosette
  favoured: (
    <>
      <path d="M22 36 L14 60 L24 55 L30 61 L34 40 Z" fill={shade(WAX, 12)} {...LINE} />
      <path d="M42 36 L50 60 L40 55 L34 61 L30 40 Z" fill={WAX} {...LINE} />
      <circle cx="32" cy="24" r="20" fill={BRASS} {...LINE} />
      <path d="M32 11 L36 19.7 L45.4 20.6 L38.4 27 L40.4 36.4 L32 31.6 L23.6 36.4 L25.6 27 L18.6 20.6 L28 19.7 Z" fill={BRASS_LIGHT} {...FINE} />
    </>
  ),
  // The Council's vote: a ballot into its box
  vote: (
    <>
      <path d="M20 4 H46 V34 H20 Z" fill={PAPER} {...LINE} />
      <path d="M26 17 L31 23 L41 10" fill="none" stroke={LEAF} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6 31 H58 V59 H6 Z" fill={WOOD} {...LINE} />
      <path d="M14 36 H50" fill="none" stroke={INK} strokeWidth="4.4" strokeLinecap="round" />
      <path d="M12 46 H52 V53 H12 Z" fill={WOOD_LIGHT} {...FINE} />
    </>
  ),
};

function Crate({ up = false }: { up?: boolean }) {
  return (
    <>
      <path d="M8 34 H56 V60 H8 Z" fill={WOOD_LIGHT} {...LINE} />
      <path d="M8 42.5 H56 M8 51 H56 M18 34 V60 M46 34 V60" fill="none" stroke={WOOD} strokeWidth="2.2" />
      <path d={up ? "M32 3 L47 19 H38 V38 H26 V19 H17 Z" : "M32 40 L47 24 H38 V4 H26 V24 H17 Z"} fill={up ? LEAF : "var(--color-flag-map-2)"} {...LINE} />
    </>
  );
}

const isOverture = (name: DiplomacyIconName): name is Overture => name in EMBLEM;

interface Props {
  name: DiplomacyIconName;
  size?: number;
  className?: string;
}

/** One picture in its 64 x 64 box; an overture's is its emblem alone. Inside another SVG, `x` and `y` place it. */
export const DiplomacyIcon: React.FC<Props & { x?: number; y?: number }> = ({ name, size = 24, className, x, y }) => (
  <svg x={x} y={y} width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true" focusable="false" data-icon={name}>
    {isOverture(name) ? EMBLEM[name] : PLAIN[name]}
  </svg>
);

/** An overture's tile picture: its sealed scroll, the emblem on it; `height` in pixels, half as wide again. */
export const OvertureScroll: React.FC<{ overture: Overture; height?: number }> = ({ overture, height = 56 }) => {
  const paper = SCROLL_PAPER[overture];
  return (
    <svg width={height * 1.5} height={height} viewBox="0 0 96 64" aria-hidden="true" focusable="false" data-icon={overture}>
      {/* the ribbon's tails under the roll */}
      <path d="M37 40 L29 62 L38 58 L43 63 L47 42 Z M59 40 L67 62 L58 58 L53 63 L49 42 Z" fill={shade(WAX, 10)} {...FINE} />
      <path d="M9 17 H87 V46 H9 Z" fill={paper} {...LINE} />
      <path d="M10 21.5 H86" stroke={tint(paper, 65)} strokeWidth="3.4" />
      <path d="M10 41.5 H86" stroke={shade(paper, 28)} strokeWidth="5.4" />
      {/* the roll's two ends */}
      {[9, 87].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy="31.5" rx="6.6" ry="14.5" fill={shade(paper, 14)} {...LINE} />
          <path d={`M${x} 24 C${x + 4} 26 ${x + 4} 37 ${x} 38 C${x - 3} 37 ${x - 3} 30 ${x} 29.6`} fill="none" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
        </g>
      ))}
      <svg x="26" y="7" width="44" height="44" viewBox="0 0 64 64">
        {EMBLEM[overture]}
      </svg>
    </svg>
  );
};

/** Any action's picture on its tile: a scroll for an overture, else the picture itself. */
export const ActionPicture: React.FC<{ name: DiplomacyIconName; size?: number }> = ({ name, size = 52 }) =>
  isOverture(name) ? <OvertureScroll overture={name} height={size} /> : <DiplomacyIcon name={name} size={size} />;

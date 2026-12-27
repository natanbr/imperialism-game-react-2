import React, { useId } from "react";

/**
 * FR-1640 (owner 2026-12-27: "I don't like the menu artwork, I don't think it's matching the theme"): every button of the
 * right pane wears one set of emblems in cast brass, as the original's buttons are all carved from the panel's own wood.
 * One metal, one light from the upper left and one cut line, so they read as a family on the plates of all four interface
 * themes; vector, so they stay sharp at every --ui-zoom and screen density. Replaces FR-1312's mix of pack pictures and
 * coloured stand-ins (docs/art/missing-art.md section 15).
 */
export type HudIconName =
  | "lens" | "gear" | "globe" | "help"
  | "train" | "factory" | "scales" | "treaty"
  | "next" | "sleep" | "wake" | "skip" | "disband" | "details" | "map" | "defend" | "cancel" | "home" | "anchor"
  | "turn";

const LIGHT = "var(--color-art-brass-light)";
const BRASS = "var(--color-art-brass)";
const SHADE = "var(--color-art-brass-shade)";
const INK = "var(--color-art-ink)";

/** What an emblem is made of: a brass part with its edge, a line cut into it, a line of light along it, a hole through it. */
interface Metal {
  /** A brass part. */
  part: React.SVGProps<SVGPathElement>;
  /** A brass part turned from the light. */
  dim: React.SVGProps<SVGPathElement>;
  /** A brass bar: a stroke with an edge is drawn as `rim` under `bar`. */
  rim: React.SVGProps<SVGPathElement>;
  bar: React.SVGProps<SVGPathElement>;
  cut: React.SVGProps<SVGPathElement>;
  glint: React.SVGProps<SVGPathElement>;
  hole: React.SVGProps<SVGPathElement>;
}

const ROUND = { strokeLinejoin: "round", strokeLinecap: "round" } as const;
const metal = (fill: string): Metal => ({
  part: { fill, style: { stroke: INK, strokeWidth: 2, ...ROUND } },
  dim: { style: { fill: SHADE, stroke: INK, strokeWidth: 2, ...ROUND } },
  rim: { style: { fill: "none", stroke: INK, strokeWidth: 8, ...ROUND } },
  bar: { style: { fill: "none", stroke: BRASS, strokeWidth: 4.4, ...ROUND } },
  cut: { style: { fill: "none", stroke: INK, strokeWidth: 2, ...ROUND } },
  glint: { style: { fill: "none", stroke: LIGHT, strokeWidth: 1.8, ...ROUND } },
  hole: { style: { fill: INK } },
});

/** A bar with its edge along `d`. */
const Bar: React.FC<{ m: Metal; d: string }> = ({ m, d }) => (
  <>
    <path d={d} {...m.rim} />
    <path d={d} {...m.bar} />
  </>
);

/** The outline of a cog of `teeth` teeth round (32, 32). */
const cog = (teeth: number, outer: number, inner: number): string => {
  const points: string[] = [];
  const step = (2 * Math.PI) / teeth;
  for (let i = 0; i < teeth; i++) {
    for (const [at, r] of [[-0.3, inner], [-0.19, outer], [0.19, outer], [0.3, inner]] as const) {
      const a = (i + at) * step - Math.PI / 2;
      points.push(`${(32 + r * Math.cos(a)).toFixed(1)} ${(32 + r * Math.sin(a)).toFixed(1)}`);
    }
  }
  return `M${points.join(" L")} Z`;
};

const DRAWN: Record<HudIconName, (m: Metal) => React.ReactNode> = {
  // A magnifying glass, the original's view button: the tactical map in place of the terrain
  lens: (m) => (
    <>
      <path d="M36.5 42.5 L42.5 36.5 L58 51 A5 5 0 0 1 51 58 Z" {...m.part} />
      <path d="M43 43 L54.5 54.5" {...m.glint} />
      <path fillRule="evenodd" d="M26 6 A20 20 0 1 0 26 46 A20 20 0 1 0 26 6 Z M26 13 A13 13 0 1 1 26 39 A13 13 0 1 1 26 13 Z" {...m.part} />
      <path d="M17.5 25 A8.5 8.5 0 0 1 25 17.5" {...m.glint} />
    </>
  ),
  // A cogwheel: technology
  gear: (m) => (
    <>
      <path fillRule="evenodd" d={`${cog(8, 28, 21)} M32 24.5 A7.5 7.5 0 1 0 32 39.5 A7.5 7.5 0 1 0 32 24.5 Z`} {...m.part} />
      <path d="M32 16.5 A15.5 15.5 0 1 0 32 47.5 A15.5 15.5 0 1 0 32 16.5" {...m.cut} />
      <path d="M18.8 28 A14 14 0 0 1 28 18.6" {...m.glint} />
    </>
  ),
  // A globe on its stand: the game
  globe: (m) => (
    <>
      <path d="M20 59 C20 54.5 27 54 29.5 52 V46 H34.5 V52 C37 54 44 54.5 44 59 Z" {...m.part} />
      <Bar m={m} d="M41 7 A24 24 0 0 1 20 47" />
      <path d="M28 8 A17.5 17.5 0 1 0 28 43 A17.5 17.5 0 1 0 28 8 Z" {...m.part} />
      <path d="M28 8 C18 17 18 34 28 43 M28 8 C38 17 38 34 28 43 M12.4 18.5 H43.6 M12.4 32.5 H43.6" {...m.cut} />
    </>
  ),
  // The question mark of the original's Help
  help: (m) => (
    <>
      <path d="M17 22 C17 11 24 5 33 5 C43 5 49.5 11 49.5 20 C49.5 31 38 32 38 42 H27 C27 29 37.5 28 37.5 20.5 C37.5 16.5 35.5 14.5 32.5 14.5 C29 14.5 27.5 17 27.5 22 Z" {...m.part} />
      <path d="M32.5 46.5 A6.3 6.3 0 1 0 32.5 59.1 A6.3 6.3 0 1 0 32.5 46.5 Z" {...m.part} />
      <path d="M20 19.5 C20.6 12 26 8.2 33 8.2" {...m.glint} />
    </>
  ),
  // A steam locomotive: transport
  train: (m) => (
    <>
      <path d="M13 9 H21 L19.5 23 H14.5 Z" {...m.part} />
      <path d="M27 23 V19 A4.5 4.5 0 0 1 36 19 V23 Z" {...m.part} />
      <path fillRule="evenodd" d="M39 9 H60 V14 H57 V44 H41 V14 H39 Z M45 18 H53 V28 H45 Z" {...m.part} />
      <path d="M11 23 H41 V42 H11 A9.5 9.5 0 0 1 11 23 Z" {...m.part} />
      <path d="M17 23 V42 M30 23 V42" {...m.cut} />
      <path d="M20 26.5 H27 M33 26.5 H38" {...m.glint} />
      <path d="M2.5 54 L10 42 H58 V48 H14 V54 Z" {...m.dim} />
      <path d="M20 42 A8 8 0 1 0 20 58 A8 8 0 1 0 20 42 Z M48 40 A9 9 0 1 0 48 58 A9 9 0 1 0 48 40 Z" {...m.part} />
      <path d="M20 45.5 V54.5 M15.5 50 H24.5 M48 44 V54 M43 49 H53" {...m.cut} />
      <path d="M20 50 H47" {...m.glint} />
    </>
  ),
  // A mill under its chimneys, the original's Industry: the City
  factory: (m) => (
    <>
      <path d="M8 30 L10 10 H17 L18.5 30 Z M21 30 L23 6 H30 L31.5 30 Z" {...m.part} />
      <path d="M9.6 14.5 H17.4 M22.6 11 H30.4" {...m.cut} />
      <path d="M5 58 V28 H34 V34 L46 26 V34 L59 26 V58 Z" {...m.part} />
      <path d="M8 31 H31" {...m.glint} />
      <path d="M11 36 H17 V42 H11 Z M22 36 H28 V42 H22 Z M38 40 H43 V46 H38 Z M49 40 H54 V46 H49 Z M27 58 V52 A5.5 5.5 0 0 1 38 52 V58 Z M11 47 H17 V53 H11 Z" {...m.hole} />
    </>
  ),
  // A pair of scales: the Board of Trade
  scales: (m) => (
    <>
      <path d="M13 18 L4 41 M13 18 L22 41 M51 18 L42 41 M51 18 L60 41" style={{ ...m.bar.style, stroke: INK, strokeWidth: 4.4 }} />
      <path d="M13 18 L4 41 M13 18 L22 41 M51 18 L42 41 M51 18 L60 41" style={{ ...m.bar.style, strokeWidth: 1.8 }} />
      <path d="M2 40 H24 C23 47 18.5 49.5 13 49.5 C7.5 49.5 3 47 2 40 Z M40 40 H62 C61 47 56.5 49.5 51 49.5 C45.5 49.5 41 47 40 40 Z" {...m.part} />
      <path d="M29.5 16 H34.5 L35.5 50 C38 53 45 53.5 46 59 H18 C19 53.5 26 53 28.5 50 Z" {...m.part} />
      <path d="M32 11 C39 11 45 16.5 54 14 V19.5 C45 22 38 18.5 32 18.5 C26 18.5 19 22 10 19.5 V14 C19 16.5 25 11 32 11 Z" {...m.part} />
      <path d="M32 4 A4.2 4.2 0 1 0 32 12.4 A4.2 4.2 0 1 0 32 4 Z" {...m.part} />
      <path d="M31.8 22 V47 M6.5 43 H17" {...m.glint} />
    </>
  ),
  // A treaty under its seal: diplomacy
  treaty: (m) => (
    <>
      <path d="M15 8 H50 V49 H15 Z" {...m.part} />
      <path d="M15 5 H51 A5 5 0 0 1 51 15 H15 A5 5 0 0 1 15 5 Z" {...m.part} />
      <path d="M12 47 H36 V57 H12 A5 5 0 0 1 12 47 Z" {...m.part} />
      <path d="M14.5 8.3 H49 M12 50.3 H31" {...m.glint} />
      <path d="M22 22 H44 M22 28.5 H44 M22 35 H33" {...m.cut} />
      <path d="M37 47 L34 61 L41.5 56.5 L49 61 L46 47 Z" {...m.dim} />
      <path d="M41.5 33.5 A9.5 9.5 0 1 0 41.5 52.5 A9.5 9.5 0 1 0 41.5 33.5 Z" {...m.part} />
      <path d="M41.5 38.5 A4.5 4.5 0 1 0 41.5 47.5 A4.5 4.5 0 1 0 41.5 38.5" {...m.cut} />
    </>
  ),
  // The original's arrow: on to the next unit
  next: (m) => (
    <>
      <path d="M6 23 H33 V10 L59 32 L33 54 V41 H6 Z" {...m.part} />
      <path d="M9.5 26.5 H36.5 V17.5 L52 30.5" {...m.glint} />
      <path d="M13 32 H42" {...m.cut} />
    </>
  ),
  // A crescent moon and a sleeper's "z": asleep until woken
  sleep: (m) => (
    <>
      <path d="M31 7 A25 25 0 1 0 57 41 A20 20 0 0 1 31 7 Z" {...m.part} />
      <path d="M20 17 A20 20 0 0 0 17.5 43" {...m.glint} />
      <path d="M41 7 H58 V12 L49.5 21 H58 V27 H40.5 V22 L49 13 H41 Z" {...m.part} />
    </>
  ),
  // A hand bell: wake
  wake: (m) => (
    <>
      <path d="M28 5 H36 V17 H28 Z" {...m.dim} />
      <path d="M32 47 A6 6 0 1 0 32 59 A6 6 0 1 0 32 47 Z" {...m.dim} />
      <path d="M32 14 C43 14 45 22 46 32 C47 41 50 45 56 50 H8 C14 45 17 41 18 32 C19 22 21 14 32 14 Z" {...m.part} />
      <path d="M17 41.5 H47" {...m.cut} />
      <path d="M22.5 33 C23 24 25 19.5 30 18" {...m.glint} />
    </>
  ),
  // An hourglass: no orders this turn
  skip: (m) => (
    <>
      <path d="M18 12 H46 C46 23 37 26 35.5 32 C37 38 46 41 46 52 H18 C18 41 27 38 28.5 32 C27 26 18 23 18 12 Z" {...m.hole} />
      <path d="M22.5 19 H41.5 C39.5 24 34 26.5 32.7 31 V45 C37 46 41 48 42.5 52 H21.5 C23 48 27 46 31.3 45 V31 C30 26.5 24.5 24 22.5 19 Z" style={{ fill: LIGHT }} />
      <Bar m={m} d="M16 11 V53 M48 11 V53" />
      <path d="M10 5 H54 V12.5 H10 Z M10 51.5 H54 V59 H10 Z" {...m.part} />
      <path d="M13 8 H48 M13 54.5 H48" {...m.glint} />
    </>
  ),
  // The original's crossed-out order, the colours struck: disband
  disband: (m) => (
    <>
      <path d="M12 5 H17.5 V60 H12 Z" {...m.dim} />
      <path d="M17.5 8 C27 3 35 14 55 8 V36 C35 42 27 31 17.5 36 Z" {...m.part} />
      <path d="M21 12 C27 9.5 33 14.5 42 14.6" {...m.glint} />
      <path d="M27 29 L56 57 M56 29 L27 57" {...m.rim} style={{ ...m.rim.style, strokeWidth: 11 }} />
      <path d="M27 29 L56 57 M56 29 L27 57" {...m.bar} style={{ ...m.bar.style, stroke: LIGHT, strokeWidth: 6.5 }} />
    </>
  ),
  // An open ledger: details
  details: (m) => (
    <>
      <path d="M5 15 L32 20 L59 15 V54 L32 59 L5 54 Z" {...m.dim} />
      <path d="M32 17 C26 9 15 8 8 10 V48 C16 46.5 26 48 32 55 Z" {...m.part} />
      <path d="M32 17 C38 9 49 8 56 10 V48 C48 46.5 38 48 32 55 Z" {...m.part} />
      <path d="M13.5 19 C18 18.5 23 19.5 27 22.5 M13.5 27 C18 26.5 23 27.5 27 30.5 M13.5 35 C18 34.5 23 35.5 27 38.5 M50.5 19 C46 18.5 41 19.5 37 22.5 M50.5 27 C46 26.5 41 27.5 37 30.5 M50.5 35 C46 34.5 41 35.5 37 38.5" {...m.cut} />
    </>
  ),
  // A compass: choose on the map, and Center on the mini map
  map: (m) => (
    <>
      <path fillRule="evenodd" d="M32 4 A28 28 0 1 0 32 60 A28 28 0 1 0 32 4 Z M32 11 A21 21 0 1 1 32 53 A21 21 0 1 1 32 11 Z" {...m.part} />
      <path d="M12 23 A22.5 22.5 0 0 1 23 11.5" {...m.glint} />
      <path d="M46 18 L36.5 36.5 L27.5 27.5 Z" {...m.part} />
      <path d="M18 46 L27.5 27.5 L36.5 36.5 Z" {...m.dim} />
    </>
  ),
  // A shield with its cross band: set to defend
  defend: (m) => (
    <>
      <path d="M32 4 C39 9 47 11 56 11 V30 C56 45 45 55 32 60 C19 55 8 45 8 30 V11 C17 11 25 9 32 4 Z" {...m.part} />
      <path d="M32 12 C37.5 15.5 43 17 49 17.5 V30 C49 41 41 48.5 32 52.5 Z" {...m.dim} />
      <path d="M32 12 C26.5 15.5 21 17 15 17.5 V30 C15 41 23 48.5 32 52.5 Z" {...m.part} />
      <path d="M18.5 21 V30 C18.5 36 21 41 25 44.5" {...m.glint} />
    </>
  ),
  // An arrow turning back: cancel this turn's order
  cancel: (m) => (
    <>
      <path d="M5 22 L25 5 V15 H36 C50 15 59 24 59 36.5 C59 49 50 58 36 58 H17 V47.5 H36 C43.5 47.5 48 43 48 36.5 C48 30 43.5 25.5 36 25.5 H25 V38 Z" {...m.part} />
      <path d="M10.5 21.5 L21.8 12 V18.5 H36 C45 18.5 52 23 54.5 30" {...m.glint} />
    </>
  ),
  // A house: return to the home berth
  home: (m) => (
    <>
      <path d="M42 10 H49 V24 H42 Z" {...m.dim} />
      <path d="M12 30 H52 V58 H12 Z" {...m.part} />
      <path d="M3 33 L32 7 L61 33 L56 38.5 L32 17.5 L8 38.5 Z" {...m.part} />
      <path d="M8 33 L32 11.5" {...m.glint} />
      <path d="M27 58 V43 H37 V58 Z M17 40 H23 V47 H17 Z M41 40 H47 V47 H41 Z" {...m.hole} />
    </>
  ),
  // An anchor: set a landing site
  anchor: (m) => (
    <>
      <path fillRule="evenodd" d="M32 3 A7.5 7.5 0 1 0 32 18 A7.5 7.5 0 1 0 32 3 Z M32 7.7 A2.8 2.8 0 1 1 32 13.3 A2.8 2.8 0 1 1 32 7.7 Z" {...m.part} />
      <path d="M28.5 17 H35.5 V48 C42 46.5 46.5 42.5 48 37 L43 38 L53 26 L60 40 L55 38.5 C52.5 51 43 58.5 32 61 C21 58.5 11.5 51 9 38.5 L4 40 L11 26 L21 38 L16 37 C17.5 42.5 22 46.5 28.5 48 Z" {...m.part} />
      <path d="M18 20.5 H46 V26.5 H18 Z" {...m.part} />
      <path d="M31.5 29 V51 M14.5 42 C17 48.5 22 52.5 28 54.5" {...m.glint} />
    </>
  ),
  // The original's long End Turn arrow
  turn: (m) => (
    <>
      <path d="M3 27 L7 32 L3 37 H38 V47 L61 32 L38 17 V27 Z" {...m.part} />
      <path d="M9 30 H41 V22.5 L53 30.5" {...m.glint} />
    </>
  ),
};

export const HudIcon: React.FC<{ name: HudIconName; size?: number }> = ({ name, size = 36 }) => {
  const id = `brass-${useId().replace(/\W/g, "")}`;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-art={`hud-${name}`} className="hud-icon">
      <defs>
        {/* In the drawing's own units, so the light falls alike on every part */}
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="14" y1="4" x2="46" y2="60">
          <stop offset="0" style={{ stopColor: LIGHT }} />
          <stop offset="0.5" style={{ stopColor: BRASS }} />
          <stop offset="1" style={{ stopColor: SHADE }} />
        </linearGradient>
      </defs>
      {DRAWN[name](metal(`url(#${id})`))}
    </svg>
  );
};

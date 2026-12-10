// Exploration (2026-12-10, owner: "4 better alternatives to the mini map ... it's just the presentation"): four looks for the
// HUD's mini map, picked by localStorage "imp.minimapStyle" (current | wash | miniature | chart | cartouche). Same
// behaviour in every look: the picture is the map's viewBox, so a click or drag maps to the map the same way.
import React from "react";
import type { MiniMapExtras, MiniMapLayer } from "./miniMapView";

export type MiniMapLook = "current" | "wash" | "miniature" | "chart" | "cartouche";
export const MINI_MAP_LOOKS: MiniMapLook[] = ["current", "wash", "miniature", "chart", "cartouche"];

type Rect = { x: number; y: number; width: number; height: number };
interface LookProps {
  layers: MiniMapLayer[];
  extras: MiniMapExtras;
  size: { width: number; height: number };
  frame?: Rect;
}

const INK = "var(--color-ink)";
const SEPIA = "#5a4632";
const PALE = "#fff2d5";
const BRASS = "var(--chrome-brass)";

/** The filter region: the map and a margin around it, in map pixels. */
const region = (size: LookProps["size"]) => ({
  filterUnits: "userSpaceOnUse" as const,
  x: -120,
  y: -120,
  width: size.width + 240,
  height: size.height + 240,
});

/** Blur the tile squares, then cut the alpha sharp again: round, organic coasts out of the square tiles. */
const Smooth: React.FC<{ blur?: number }> = ({ blur = 9 }) => (
  <>
    <feGaussianBlur in="SourceGraphic" stdDeviation={blur} result="blurred" />
    <feComponentTransfer in="blurred" result="smooth">
      <feFuncA type="linear" slope={14} intercept={-6} />
    </feComponentTransfer>
  </>
);

/** A ring of the shape's own colour, `width` map pixels inside its smoothed edge. */
const RingFilter: React.FC<{ id: string; size: LookProps["size"]; width: number; dilate?: number }> = ({ id, size, width, dilate = 0 }) => (
  <filter id={id} {...region(size)}>
    <Smooth />
    {dilate > 0 ? <feMorphology in="smooth" operator="dilate" radius={dilate} result="outer" /> : <feOffset in="smooth" result="outer" />}
    <feMorphology in="outer" operator="erode" radius={width} result="inner" />
    <feComposite in="outer" in2="inner" operator="out" />
  </filter>
);

const frameRect = (frame: Rect, props: React.SVGProps<SVGRectElement>) => (
  <rect x={frame.x} y={frame.y} width={frame.width} height={frame.height} fill="none" vectorEffect="non-scaling-stroke" {...props} />
);

/** A: Ink and wash. Watercolour washes of the owners' colours on paper, soft pooled edges, one ink coastline. */
const Wash: React.FC<LookProps> = ({ layers, extras, size, frame }) => (
  <>
    <defs>
      <filter id="mm-wash-coast" {...region(size)}>
        <Smooth />
        <feMorphology in="smooth" operator="dilate" radius={4} />
      </filter>
      <filter id="mm-wash" {...region(size)}>
        <Smooth />
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves={2} seed={4} result="noise" />
        <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.3 0 0 0 0.72" result="grain" />
        <feComposite in="smooth" in2="grain" operator="in" result="washed" />
        <feMorphology in="smooth" operator="erode" radius={4} result="inner" />
        <feComposite in="smooth" in2="inner" operator="out" result="edge" />
        <feComponentTransfer in="edge" result="pool">
          <feFuncA type="linear" slope={0.45} />
        </feComponentTransfer>
        <feMerge>
          <feMergeNode in="washed" />
          <feMergeNode in="pool" />
        </feMerge>
      </filter>
      <filter id="mm-paper" {...region(size)}>
        <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves={3} seed={11} />
        <feColorMatrix type="matrix" values="0 0 0 0 0.35  0 0 0 0 0.28  0 0 0 0 0.18  0 0 0 0.55 -0.22" />
      </filter>
    </defs>
    <rect x={-600} y={-600} width={size.width + 1200} height={size.height + 1200} fill="#d5e3e6" />
    <path d={extras.land} fill={INK} filter="url(#mm-wash-coast)" />
    <g filter="url(#mm-wash)">
      <path d={extras.land} fill="#f3ecda" />
      {layers.map((l) => (
        <path key={l.countryId ?? "unheld"} d={l.path} style={{ fill: l.countryId ? `color-mix(in srgb, ${l.fill} 72%, #f3ecda)` : "#d9cdb2" }} />
      ))}
    </g>
    {extras.cities
      .filter((c) => c.capital)
      .map((c) => (
        <circle key={`${c.x}-${c.y}`} cx={c.x} cy={c.y} r={11} fill={INK} stroke="#f6efdc" strokeWidth={5} />
      ))}
    <rect x={0} y={0} width={size.width} height={size.height} filter="url(#mm-paper)" pointerEvents="none" />
    {frame && (
      <>
        {frameRect(frame, { stroke: "#f6efdc", strokeWidth: 5, strokeOpacity: 0.85, rx: 6 })}
        {frameRect(frame, { className: "hud-minimap-frame", "data-testid": "mini-map-frame", stroke: INK, strokeWidth: 2, rx: 6 } as React.SVGProps<SVGRectElement>)}
      </>
    )}
  </>
);

const TERRAIN_FILL: Record<string, string> = {
  plain: "var(--color-ground-grass)",
  farm: "#bdb26e",
  forest: "#7b8f5c",
  hills: "#b8a678",
  mountains: "#928879",
  desert: "var(--color-ground-desert)",
  tundra: "var(--color-ground-tundra)",
  swamp: "#8d9b78",
};

/** B: The main map in miniature. Its deep water, shallows, sand rim and ground, owners as coloured border lines, cities as dots. */
const Miniature: React.FC<LookProps> = ({ layers, extras, size, frame }) => (
  <>
    <defs>
      <filter id="mm-shallows" {...region(size)}>
        <Smooth />
        <feMorphology in="smooth" operator="dilate" radius={12} />
        <feGaussianBlur stdDeviation={6} />
      </filter>
      <filter id="mm-sand" {...region(size)}>
        <Smooth />
        <feMorphology in="smooth" operator="dilate" radius={4} />
      </filter>
      <filter id="mm-ground" {...region(size)}>
        <Smooth />
      </filter>
      <RingFilter id="mm-border" size={size} width={7} />
    </defs>
    <rect x={-600} y={-600} width={size.width + 1200} height={size.height + 1200} fill="var(--color-ground-water)" />
    <path d={extras.land} fill="var(--color-ground-shallows)" filter="url(#mm-shallows)" />
    <path d={extras.land} fill="var(--color-ground-sand)" filter="url(#mm-sand)" />
    <g filter="url(#mm-ground)">
      {extras.terrain.map((t) => (
        <path key={t.kind} d={t.path} fill={TERRAIN_FILL[t.kind] ?? TERRAIN_FILL.plain} />
      ))}
    </g>
    {layers.map((l) => (
      <path key={l.countryId ?? "unheld"} d={l.path} style={{ fill: l.countryId ? l.fill : "transparent" }} filter="url(#mm-border)" data-country={l.countryId} />
    ))}
    {extras.cities.map((c) =>
      c.capital ? (
        <rect key={`${c.x}-${c.y}`} x={c.x - 13} y={c.y - 13} width={26} height={26} style={{ fill: c.fill }} stroke={PALE} strokeWidth={5} />
      ) : (
        <circle key={`${c.x}-${c.y}`} cx={c.x} cy={c.y} r={7} fill={INK} stroke={PALE} strokeWidth={3} />
      )
    )}
    {frame && (
      <>
        {frameRect(frame, { stroke: "rgba(30,28,24,0.55)", strokeWidth: 4 })}
        {frameRect(frame, { className: "hud-minimap-frame", "data-testid": "mini-map-frame", stroke: PALE, strokeWidth: 2 } as React.SVGProps<SVGRectElement>)}
      </>
    )}
  </>
);

/** C: An engraved sea chart. Parchment, hatched sea, ripple lines along the coast, owners hatched in their colour. */
const Chart: React.FC<LookProps> = ({ layers, extras, size, frame }) => (
  <>
    <defs>
      <pattern id="mm-sea-hatch" patternUnits="userSpaceOnUse" width={12} height={12}>
        <path d="M0 6h12" stroke="#9db3b8" strokeWidth={2.4} />
      </pattern>
      {layers.map((l, i) => (
        <pattern key={l.countryId ?? "unheld"} id={`mm-hatch-${i}`} patternUnits="userSpaceOnUse" width={14} height={14} patternTransform="rotate(45)">
          <rect width={14} height={14} style={{ fill: l.countryId ? `color-mix(in srgb, ${l.fill} 30%, #efe4c6)` : "#e6dabb" }} />
          <path d="M0 0v14" style={{ stroke: l.countryId ? l.fill : "#b9a982" }} strokeWidth={6} strokeOpacity={0.9} />
        </pattern>
      ))}
      <RingFilter id="mm-ripple-1" size={size} width={2.5} dilate={10} />
      <RingFilter id="mm-ripple-2" size={size} width={2.5} dilate={20} />
      <RingFilter id="mm-ripple-3" size={size} width={2.5} dilate={30} />
      <RingFilter id="mm-coast-line" size={size} width={4} dilate={2} />
      <filter id="mm-chart-land" {...region(size)}>
        <Smooth />
      </filter>
      <RingFilter id="mm-chart-border" size={size} width={4} />
    </defs>
    <rect x={-600} y={-600} width={size.width + 1200} height={size.height + 1200} fill="#ece2c6" />
    <rect x={-600} y={-600} width={size.width + 1200} height={size.height + 1200} fill="url(#mm-sea-hatch)" />
    <path d={extras.land} fill={SEPIA} opacity={0.25} filter="url(#mm-ripple-3)" />
    <path d={extras.land} fill={SEPIA} opacity={0.4} filter="url(#mm-ripple-2)" />
    <path d={extras.land} fill={SEPIA} opacity={0.6} filter="url(#mm-ripple-1)" />
    <path d={extras.land} fill="#ece2c6" filter="url(#mm-chart-land)" />
    <mask id="mm-chart-mask" maskUnits="userSpaceOnUse" x={-120} y={-120} width={size.width + 240} height={size.height + 240}>
      <path d={extras.land} fill="#fff" filter="url(#mm-chart-land)" />
    </mask>
    <g mask="url(#mm-chart-mask)">
      {layers.map((l, i) => (
        <path key={l.countryId ?? "unheld"} d={l.path} fill={`url(#mm-hatch-${i})`} data-country={l.countryId} />
      ))}
    </g>
    {layers
      .filter((l) => l.countryId)
      .map((l) => (
        <path key={`b-${l.countryId}`} d={l.path} style={{ fill: l.fill }} filter="url(#mm-chart-border)" />
      ))}
    <path d={extras.land} fill={SEPIA} filter="url(#mm-coast-line)" />
    {extras.cities
      .filter((c) => c.capital)
      .map((c) => (
        <g key={`${c.x}-${c.y}`}>
          <circle cx={c.x} cy={c.y} r={12} fill="#ece2c6" stroke={SEPIA} strokeWidth={4} />
          <circle cx={c.x} cy={c.y} r={4} fill={SEPIA} />
        </g>
      ))}
    {frame && frameRect(frame, { className: "hud-minimap-frame", "data-testid": "mini-map-frame", stroke: "var(--color-bad)", strokeWidth: 2, strokeDasharray: "6 3" } as React.SVGProps<SVGRectElement>)}
  </>
);

const star = (cx: number, cy: number, r: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`;
  }).join(" ");

/** D: A cartouche. Calm flag-colour land under a ribbon title; outside the view dimmed, the view held by brass corners. */
const Cartouche: React.FC<LookProps> = ({ layers, extras, size, frame }) => {
  const arm = frame ? Math.min(frame.width, frame.height) * 0.22 : 0;
  const corners = frame
    ? [
        `M${frame.x} ${frame.y + arm}V${frame.y}H${frame.x + arm}`,
        `M${frame.x + frame.width - arm} ${frame.y}H${frame.x + frame.width}V${frame.y + arm}`,
        `M${frame.x + frame.width} ${frame.y + frame.height - arm}V${frame.y + frame.height}H${frame.x + frame.width - arm}`,
        `M${frame.x + arm} ${frame.y + frame.height}H${frame.x}V${frame.y + frame.height - arm}`,
      ].join("")
    : "";
  return (
    <>
      <defs>
        <filter id="mm-cart-coast" {...region(size)}>
          <Smooth />
          <feMorphology in="smooth" operator="dilate" radius={4} />
        </filter>
        <filter id="mm-cart-land" {...region(size)}>
          <Smooth />
        </filter>
      </defs>
      <rect x={-600} y={-600} width={size.width + 1200} height={size.height + 1200} fill="#cfdfe3" />
      <path d={extras.land} fill="#4d3429" filter="url(#mm-cart-coast)" />
      <g filter="url(#mm-cart-land)">
        {layers.map((l) => (
          <path key={l.countryId ?? "unheld"} d={l.path} style={{ fill: l.countryId ? `color-mix(in srgb, ${l.fill} 78%, #f3ecda)` : "#d9cdb2" }} data-country={l.countryId} />
        ))}
      </g>
      {extras.cities
        .filter((c) => c.capital)
        .map((c) => (
          <polygon key={`${c.x}-${c.y}`} points={star(c.x, c.y, c.human ? 30 : 22)} fill={c.human ? "var(--color-highlight)" : PALE} stroke="#4d3429" strokeWidth={4} />
        ))}
      {frame && (
        <>
          <path
            d={`M0 0H${size.width}V${size.height}H0Z M${frame.x} ${frame.y}V${frame.y + frame.height}H${frame.x + frame.width}V${frame.y}Z`}
            fill="rgba(43,36,29,0.42)"
            fillRule="evenodd"
            pointerEvents="none"
          />
          {frameRect(frame, { className: "hud-minimap-frame", "data-testid": "mini-map-frame", stroke: PALE, strokeWidth: 1, strokeOpacity: 0.7 } as React.SVGProps<SVGRectElement>)}
          <path d={corners} fill="none" stroke="#2b241d" strokeWidth={6} vectorEffect="non-scaling-stroke" strokeLinecap="square" />
          <path d={corners} fill="none" stroke={BRASS} strokeWidth={3.5} vectorEffect="non-scaling-stroke" strokeLinecap="square" />
        </>
      )}
    </>
  );
};

export const LOOKS: Record<Exclude<MiniMapLook, "current">, React.FC<LookProps>> = {
  wash: Wash,
  miniature: Miniature,
  chart: Chart,
  cartouche: Cartouche,
};

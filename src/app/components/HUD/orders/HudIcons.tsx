import React from "react";

/**
 * FR-1301 stand-ins for the original's unit buttons (docs/art/missing-art.md section 15): ink line drawings on the
 * button's paper, 26 px. Replace each with its PNG when the owner delivers it.
 */
export type HudIconName = "next" | "sleep" | "wake" | "skip" | "disband" | "details" | "map" | "defend" | "cancel" | "home" | "anchor";

const PATHS: Record<HudIconName, React.ReactNode> = {
  // An arrow into a ring: the next unit
  next: (
    <>
      <circle cx="16" cy="16" r="11" />
      <path d="M10 16 H21 M17 11.5 L21.5 16 L17 20.5" />
    </>
  ),
  // A crescent and a small "z": asleep until woken
  sleep: (
    <>
      <path d="M19 6.5 A10 10 0 1 0 25.5 20 A8 8 0 0 1 19 6.5 Z" />
      <path d="M21 9 H26 L21 14 H26" />
    </>
  ),
  // A sun: wake
  wake: (
    <>
      <circle cx="16" cy="16" r="5.5" />
      <path d="M16 4 V7.5 M16 24.5 V28 M4 16 H7.5 M24.5 16 H28 M7.5 7.5 L10 10 M22 22 L24.5 24.5 M24.5 7.5 L22 10 M10 22 L7.5 24.5" />
    </>
  ),
  // An hourglass with a stroke through: no orders this turn
  skip: (
    <>
      <path d="M10 5 H22 M10 27 H22 M11 5 C11 12 21 12 21 16 C21 20 11 20 11 27 M21 5 C21 12 11 12 11 16 C11 20 21 20 21 27" />
    </>
  ),
  // A cross in a box: disband
  disband: (
    <>
      <rect x="6" y="6" width="20" height="20" rx="2" />
      <path d="M11 11 L21 21 M21 11 L11 21" />
    </>
  ),
  // An open book: the details popup
  details: (
    <>
      <path d="M16 9 C12 6.5 8 6.5 4.5 8 V25 C8 23.5 12 23.5 16 26 C20 23.5 24 23.5 27.5 25 V8 C24 6.5 20 6.5 16 9 Z" />
      <path d="M16 9 V26" />
    </>
  ),
  // A pointer on a map pin: choose on the map
  map: (
    <>
      <path d="M16 28 C10 20 7.5 16 7.5 12.5 A8.5 8.5 0 0 1 24.5 12.5 C24.5 16 22 20 16 28 Z" />
      <circle cx="16" cy="12.5" r="3" />
    </>
  ),
  // A shield: set to defend
  defend: <path d="M16 4.5 L26 8 V15 C26 21 21.5 25.5 16 27.5 C10.5 25.5 6 21 6 15 V8 Z" />,
  // A curved arrow back: cancel this turn's order
  cancel: (
    <>
      <path d="M11 8 L6 13 L11 18" />
      <path d="M6.5 13 H19 A6.5 6.5 0 0 1 19 26 H14" />
    </>
  ),
  // A house: return to the home berth
  home: <path d="M5 16 L16 6 L27 16 M8.5 13.5 V26 H23.5 V13.5 M13.5 26 V19 H18.5 V26" />,
  // An anchor: set a landing site
  anchor: (
    <>
      <circle cx="16" cy="7.5" r="2.5" />
      <path d="M16 10 V27 M10.5 14 H21.5 M6.5 18.5 C7.5 24 12 27 16 27 C20 27 24.5 24 25.5 18.5" />
    </>
  ),
};

export const HudIcon: React.FC<{ name: HudIconName; size?: number }> = ({ name, size = 26 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false" data-art={`hud-${name}-standin`}
    fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {PATHS[name]}
  </svg>
);

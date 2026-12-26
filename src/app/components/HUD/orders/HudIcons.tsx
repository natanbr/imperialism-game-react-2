import React from "react";
import { InkPicture } from "../../art/ArtPicture";
import { MARK_ART, NOTICE_ART, UI_ART } from "../../art/inkArt";

/**
 * FR-1301, FR-1312 (owner 2026-12-12: "the icons not matching the theme"): the HUD's unit buttons wear the art pack's
 * painted objects. Five come from the pack itself (the compass, the ledger, the hourglass, the bell and the broken seal);
 * the rest are drawn here in the same manner, a brown ink outline over flat painted colour with one light and one shade,
 * and are logged in docs/art/missing-art.md section 15 for the owner to replace.
 */
export type HudIconName = "next" | "sleep" | "wake" | "skip" | "disband" | "details" | "map" | "defend" | "cancel" | "home" | "anchor" | "lens" | "gear";

/** The pack's pictures used as they are. */
const PACK: Partial<Record<HudIconName, string>> = {
  map: UI_ART.center,
  details: UI_ART.dealBook,
  skip: MARK_ART.development,
  wake: NOTICE_ART.warning,
  disband: NOTICE_ART.error,
};

/** The pack's palette: ink, brass, wood, iron, wax and night. */
const INK = "var(--color-art-ink)";
const BRASS = "var(--color-art-brass)";
const BRASS_LIGHT = "var(--color-art-brass-light)";
const BRASS_SHADE = "var(--color-art-brass-shade)";
const WOOD = "var(--color-art-wood)";
const WOOD_LIGHT = "var(--color-art-wood-light)";
const WOOD_SHADE = "var(--color-art-wood-shade)";
const IRON = "var(--color-art-iron)";
const IRON_LIGHT = "var(--color-art-iron-light)";
const IRON_SHADE = "var(--color-art-iron-shade)";
const WAX = "var(--color-art-wax)";
const WAX_LIGHT = "var(--color-art-wax-light)";
const PAPER = "var(--color-art-paper)";
const GLASS = "var(--color-art-glass)";
const GLINT = "var(--color-art-glint)";
const NIGHT = "var(--color-art-night)";

const OUTLINE: React.CSSProperties = { stroke: INK, strokeWidth: 2.4, strokeLinejoin: "round", strokeLinecap: "round" };

const DRAWN: Partial<Record<HudIconName, React.ReactNode>> = {
  // A wooden signpost arrow pointing on: the next unit
  next: (
    <>
      <rect x="29" y="34" width="6" height="25" rx="1.5" style={{ ...OUTLINE, fill: WOOD_SHADE }} />
      <path d="M8 16 H44 L56 26 L44 36 H8 Z" style={{ ...OUTLINE, fill: WOOD }} />
      <path d="M10.5 19 H43 L51.5 26" style={{ fill: "none", stroke: WOOD_LIGHT, strokeWidth: "2.6", strokeLinecap: "round" }} />
      <path d="M12 30 H26 M30 23 H40" style={{ stroke: WOOD_SHADE, strokeWidth: "1.6", strokeLinecap: "round", fill: "none" }} />
      <circle cx="13.5" cy="26" r="1.6" style={{ fill: INK }} />
      <path d="M22 61 H42" style={{ ...OUTLINE, fill: "none" }} />
    </>
  ),
  // A pale crescent moon with two stars and a sleeper's "z": asleep until woken
  sleep: (
    <>
      <path d="M34 8 A24 24 0 1 0 56 42 A19 19 0 0 1 34 8 Z" style={{ ...OUTLINE, fill: BRASS_LIGHT }} />
      <path d="M24 16 A19 19 0 0 0 22 48" style={{ fill: "none", stroke: GLINT, strokeWidth: "3", strokeLinecap: "round" }} />
      <path d="M30 52 A20 20 0 0 0 48 49" style={{ fill: "none", stroke: BRASS_SHADE, strokeWidth: "2.4", strokeLinecap: "round" }} />
      <path d="M42 8 H54 L42 20 H54" style={{ fill: "none", stroke: NIGHT, strokeWidth: "3.4", strokeLinejoin: "round", strokeLinecap: "round" }} />
      <path d="M50 28 L51.5 31.5 L55 33 L51.5 34.5 L50 38 L48.5 34.5 L45 33 L48.5 31.5 Z" style={{ fill: NIGHT }} />
    </>
  ),
  // An iron heater shield, brass rim and a red band: set to defend
  defend: (
    <>
      <path d="M32 5 L55 12 V30 C55 45 45 54 32 59 C19 54 9 45 9 30 V12 Z" style={{ ...OUTLINE, fill: BRASS }} />
      <path d="M32 11 L49 16 V30 C49 41.5 41.5 48.5 32 52.5 C22.5 48.5 15 41.5 15 30 V16 Z" style={{ fill: IRON, stroke: BRASS_SHADE, strokeWidth: "1.6" }} />
      <path d="M27 11.5 H37 V52 C35.5 52.6 33.8 53.3 32 54 C30.2 53.3 28.5 52.6 27 52 Z" style={{ fill: WAX }} />
      <path d="M17.5 18 V30 C17.5 37 20 42 24 45.5" style={{ fill: "none", stroke: IRON_LIGHT, strokeWidth: "2.6", strokeLinecap: "round" }} />
      <path d="M29 14 V30" style={{ stroke: WAX_LIGHT, strokeWidth: "2", strokeLinecap: "round", fill: "none" }} />
    </>
  ),
  // A red-lacquer arrow curling back over a slip of paper: cancel this turn's order
  cancel: (
    <>
      <path d="M14 20 H46 L50 24 V54 H14 Z" style={{ ...OUTLINE, fill: PAPER }} />
      <path d="M46 20 V24 H50" style={{ ...OUTLINE, fill: "none" }} />
      <path d="M20 44 H40 M20 49 H34" style={{ stroke: BRASS_SHADE, strokeWidth: "1.6", strokeLinecap: "round", fill: "none" }} />
      <path d="M44 38 C44 22 30 14 18 18 L19 10 L5 21 L20 30 L19 24 C27 22 36 26 36 38 Z" style={{ ...OUTLINE, fill: WAX }} />
      <path d="M21 21 C28 19.5 37 22 40 31" style={{ fill: "none", stroke: WAX_LIGHT, strokeWidth: "2.2", strokeLinecap: "round" }} />
    </>
  ),
  // A cottage, cream walls and a red roof: return to the home berth
  home: (
    <>
      <path d="M13 30 V56 H51 V30" style={{ ...OUTLINE, fill: PAPER }} />
      <path d="M5 32 L32 9 L59 32 L54 36 L32 17 L10 36 Z" style={{ ...OUTLINE, fill: WAX }} />
      <path d="M13 31 L32 14.5 L51 31" style={{ fill: "none", stroke: WAX_LIGHT, strokeWidth: "2", strokeLinecap: "round" }} />
      <rect x="27" y="38" width="10" height="18" style={{ ...OUTLINE, fill: WOOD }} />
      <rect x="17" y="37" width="7" height="7" style={{ ...OUTLINE, fill: GLASS, strokeWidth: "1.8" }} />
      <rect x="41" y="37" width="7" height="7" style={{ ...OUTLINE, fill: GLASS, strokeWidth: "1.8" }} />
    </>
  ),
  // An iron anchor with a rope ring: set a landing site
  anchor: (
    <>
      <circle cx="32" cy="11" r="6" style={{ fill: "none", stroke: WOOD, strokeWidth: "4.5" }} />
      <circle cx="32" cy="11" r="6" style={{ fill: "none", stroke: INK, strokeWidth: "1.2" }} />
      <rect x="18" y="20" width="28" height="6" rx="2" style={{ ...OUTLINE, fill: WOOD }} />
      <path d="M29 17 H35 V50 C35 50 33.5 52 32 52 C30.5 52 29 50 29 50 Z" style={{ ...OUTLINE, fill: IRON }} />
      <path d="M8 36 L14 32 C15 44 22 50 32 52 C42 50 49 44 50 32 L56 36 C54 50 44 58 32 58 C20 58 10 50 8 36 Z" style={{ ...OUTLINE, fill: IRON }} />
      <path d="M13 39 C16 48 23 53 31 54.5" style={{ fill: "none", stroke: IRON_LIGHT, strokeWidth: "2.2", strokeLinecap: "round" }} />
      <path d="M31 20 V48" style={{ stroke: IRON_SHADE, strokeWidth: "1.4", fill: "none" }} />
    </>
  ),
  // A brass magnifying glass, the original's view button: the world map in place of the terrain
  lens: (
    <>
      <path d="M39 39 L56 56" style={{ stroke: INK, strokeWidth: 11, strokeLinecap: "round" }} />
      <path d="M41 41 L55 55" style={{ stroke: WOOD, strokeWidth: 6.5, strokeLinecap: "round" }} />
      <circle cx="26" cy="26" r="19" style={{ ...OUTLINE, fill: BRASS }} />
      <circle cx="26" cy="26" r="13.5" style={{ ...OUTLINE, fill: GLASS, strokeWidth: 1.8 }} />
      <path d="M17.5 25 A9 9 0 0 1 26 17" style={{ fill: "none", stroke: GLINT, strokeWidth: 3, strokeLinecap: "round" }} />
    </>
  ),
  // An iron cog on a brass axle: technology
  gear: (
    <>
      <path d="M27 5 H37 L39 13 L45 16 L52 12 L59 21 L54 27 L55 34 L61 39 L56 49 L48 48 L42 52 L40 60 H29 L26 52 L20 49 L12 52 L5 43 L10 37 L9 30 L3 24 L9 14 L17 16 L24 12 Z" style={{ ...OUTLINE, fill: IRON }} />
      <path d="M13 19 L18 20 L26 15 L28.5 8.5" style={{ fill: "none", stroke: IRON_LIGHT, strokeWidth: 2.6, strokeLinecap: "round" }} />
      <circle cx="32" cy="32" r="12" style={{ ...OUTLINE, fill: BRASS }} />
      <circle cx="32" cy="32" r="5" style={{ fill: INK }} />
      <path d="M24.5 30 A8 8 0 0 1 31 24" style={{ fill: "none", stroke: BRASS_LIGHT, strokeWidth: 2.4, strokeLinecap: "round" }} />
    </>
  ),
};

/** True for the five buttons that wear a picture of the pack itself. */
export const hudIconFromPack = (name: HudIconName): boolean => PACK[name] !== undefined;

export const HudIcon: React.FC<{ name: HudIconName; size?: number }> = ({ name, size = 36 }) => {
  const pack = PACK[name];
  if (pack) return <InkPicture src={pack} alt="" size={size} className="hud-icon" />;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-art={`hud-${name}-standin`} className="hud-icon">
      {DRAWN[name]}
    </svg>
  );
};

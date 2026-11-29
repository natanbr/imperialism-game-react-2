// The Game Icons that stay (FR-084, narrowed by FR-335 in M11 and FR-664): Game Icons by game-icons.net contributors,
// CC BY 3.0 (credited in the HUD's About panel, FR-089), through react-icons/gi, only where the game draws no pack picture
// yet (Q60). Terrains, resources, goods, civilians, buildings, depot and port are the pack's (components/art/inkArt.ts);
// the top bar's and the dialogs' icons are the pack's interface sheet (FR-664, UI_ART). The map's marks below wait for
// their task (docs/art/missing-art.md: the pack has their pictures since 2026-11-28).
// Icons are named by their Game Icons export name, so the name survives minification and the DOM can carry it
// (`data-icon`).
import type { IconType } from "react-icons";
import { GiCampingTent, GiHammerNails, GiHourglass, GiMagnifyingGlass, GiMeepleGroup, GiPitchfork, GiRiver } from "react-icons/gi";

/** Every Game Icon the UI uses, by its export name: the `UI_ICONS` values and the river marker. */
export const GI = {
  GiCampingTent,
  GiHammerNails,
  GiHourglass,
  GiMagnifyingGlass,
  GiMeepleGroup,
  GiPitchfork,
  /** The river marker on a tile (FR-323): the pack draws rivers as paths from data the game does not have */
  GiRiver,
} satisfies Record<string, IconType>;

export type IconName = keyof typeof GI;

export const UI_ICONS = {
  /** The 10 px job markers on a tile */
  prospecting: "GiMagnifyingGlass",
  development: "GiHourglass",
  construction: "GiHammerNails",
  /** Several civilians on one tile: the stack button (FR-110) */
  civilians: "GiMeepleGroup",
  /** An army on the map and the Army screen (FR-210, FR-211): the Imp1 encampment tents */
  army: "GiCampingTent",
  /** Militia in an army marker (FR-210): the Minutemen's local levy */
  militia: "GiPitchfork",
} as const satisfies Record<string, IconName>;

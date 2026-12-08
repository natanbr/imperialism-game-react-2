// The City view (FR-726, the roadmap's Capital screen item): the capital drawn as its buildings, as in the original game, each a button that
// opens its screen. What each plot shows and opens is derived here from the game; no React, no store.
import { BUILDINGS } from "@/definisions/industryBuildings";
import { owns } from "@/engine/orders/queries";
import type { GameState } from "@/types/GameState";
import type { BuildingType, IndustryType } from "@/types/Industry";
import type { Nation } from "@/types/Nation";
import { OFFICE_ART, buildingArt } from "../art/inkArt";
import { BUILDING_TEXT } from "../gameText";

/** The Capital dialog's sections (FR-565, FR-572), in their order. */
export type CapitalSectionId = "industry" | "tradeSchool" | "transport" | "university" | "shipyard";

/** A building that opens its own popup (FR-729): a production building, the Power Plant, or one of the Capital's offices. */
export type CityBuildingId = BuildingType | "powerPlant" | "tradeSchool" | "railyard" | "university" | "shipyard";

/** What a plot's click opens: the Capitol the whole Capital, every other building its own popup or screen (FR-729). */
export type CityTarget =
  | { kind: "capital" }
  | { kind: "building"; building: CityBuildingId }
  | { kind: "warehouse" }
  | { kind: "armoury" }
  | { kind: "market" }
  | { kind: "diplomacy" };

export interface CityPlot {
  /** The plot's id: an `IndustryType`, or "boardOfTrade" and "foreignOffice", the two offices (OFFICE_ART, FR-934). */
  id: IndustryType | "boardOfTrade" | "foreignOffice";
  /** The visible name, which is also the button's accessible name. */
  name: string;
  /** One short line under the name: what the building does or its size. */
  note: string;
  /** The table's building picture (FR-318), standing on the plot's bottom. */
  art: string;
  target: CityTarget;
  /** Why the plot is an empty lot that cannot be opened, or null when it opens. */
  emptyReason: string | null;
}

const capped = (nation: Nation, building: BuildingType): number => {
  const { capacity = 0, pendingCapacity = 0 } = nation.industry.buildings[building] ?? {};
  return capacity + pendingCapacity;
};

/** A production building's plot: open when the Capital shows its card (capitalView's `isShown`), else an empty lot. */
function productionPlot(state: GameState, nation: Nation, building: BuildingType): CityPlot {
  const def = BUILDINGS[building];
  const size = capped(nation, building);
  const oilReady = !def.needsOilDrilling || owns(state, nation.id, "oilDrilling");
  const shown = def.needsOilDrilling ? oilReady : def.unlimited || size > 0;
  const emptyReason = shown ? null : !oilReady ? "Needs Oil Drilling" : "Not built";
  const note = emptyReason ?? (def.unlimited ? "No limit" : size > 0 ? `Capacity ${size}` : "Not built yet");
  return {
    id: building,
    name: BUILDING_TEXT[building],
    note,
    art: buildingArt(building),
    target: { kind: "building", building },
    emptyReason,
  };
}

const building = (id: IndustryType, name: string, note: string, target: CityTarget, emptyReason: string | null = null): CityPlot => ({
  id,
  name,
  note,
  art: buildingArt(id),
  target,
  emptyReason,
});

const office = (id: "boardOfTrade" | "foreignOffice", name: string, note: string, target: CityTarget): CityPlot => ({
  id,
  name,
  note,
  art: OFFICE_ART[id],
  target,
  emptyReason: null,
});

/**
 * Every plot of the City, in reading order (the Tab order): the government quarter, the industry, then the railyard and the
 * shipyard on the waterfront. A building the nation has not built is an empty lot with its reason; the Armoury is one on a
 * world with no provinces (no regiments there, FR-212); the Refinery and the Power Plant before Oil Drilling (FR-683, FR-687).
 */
export function cityPlots(state: GameState, nation: Nation): CityPlot[] {
  const hasProvinces = state.provinces.length > 0;
  const oilDrilling = state.technologyState?.oilDrillingTechUnlocked ?? owns(state, nation.id, "oilDrilling");
  const plant = nation.industry.powerPlant;
  const plantSize = (plant?.capacity ?? 0) + (plant?.pendingCapacity ?? 0);
  const plantOpen = plant !== undefined || oilDrilling;
  return [
    building("university", "University", "Train civilians", { kind: "building", building: "university" }),
    building("tradeSchool", "Trade School", "Workers and migrants", { kind: "building", building: "tradeSchool" }),
    building("capitol", "Capitol", "Industry and labour", { kind: "capital" }),
    building("warehouse", "Warehouse", "What we hold", { kind: "warehouse" }),
    building(
      "armoury",
      "Armoury",
      hasProvinces ? "Raise regiments" : "No army on this map",
      { kind: "armoury" },
      hasProvinces ? null : "No army on this map"
    ),
    productionPlot(state, nation, "steelMill"),
    productionPlot(state, nation, "lumberMill"),
    productionPlot(state, nation, "textileMill"),
    productionPlot(state, nation, "foodProcessing"),
    productionPlot(state, nation, "refinery"),
    building(
      "powerPlant",
      "Power Plant",
      plantOpen ? (plantSize > 0 ? `Capacity ${plantSize}` : "Not built yet") : "Needs Oil Drilling",
      { kind: "building", building: "powerPlant" },
      plantOpen ? null : "Needs Oil Drilling"
    ),
    productionPlot(state, nation, "metalWorks"),
    productionPlot(state, nation, "furnitureFactory"),
    productionPlot(state, nation, "clothingFactory"),
    office("boardOfTrade", "Board of Trade", "Buy and sell", { kind: "market" }),
    office("foreignOffice", "Foreign Office", "Diplomacy", { kind: "diplomacy" }),
    building("railyard", "Railyard", "Freight cars", { kind: "building", building: "railyard" }),
    building("shipyard", "Shipyard", "Build ships", { kind: "building", building: "shipyard" }),
  ];
}

/**
 * FR-731, FR-935: where each plot stands on the painted capital (`CITY_GROUND_ART`), in percent of the picture: `x` the
 * centre, `y` the line the building stands on, `w` its width (`ar` its width over height, 1 for a square sprite). The
 * picture's 18 empty lots lie in four rows, and the plots fill them in reading order (the Tab order): the government
 * quarter in the top row (the Capitol in its double lot), the mills in the second, the factories and the two offices in
 * the third; the railyard stands on the railway, the shipyard on the quay. The third row's last lot and the bottom row's
 * one lot stay empty. Each building stands 2.3 points above its lot's bottom edge, so its label hangs inside the lot; the rows grow towards the viewer (9, 9.3, then 10.5 wide), and no plot's box reaches into another's.
 */
export interface CitySpot {
  x: number;
  y: number;
  w: number;
  ar?: number;
}

/** The lines the rows stand on: the lots' bottom edges (29.8, 43.8 and 74.3 % of the picture's height) less the label. */
const ROW_1 = 27.5;
const ROW_2 = 41.5;
const ROW_3 = 72;

export const CITY_SPOTS: Record<CityPlot["id"], CitySpot> = {
  university: { x: 17, y: ROW_1, w: 9 },
  tradeSchool: { x: 29.3, y: ROW_1, w: 9 },
  capitol: { x: 50.1, y: ROW_1, w: 14 },
  warehouse: { x: 70.9, y: ROW_1, w: 9 },
  armoury: { x: 82.8, y: ROW_1, w: 9 },
  steelMill: { x: 16.1, y: ROW_2, w: 9.3 },
  lumberMill: { x: 29.8, y: ROW_2, w: 9.3 },
  textileMill: { x: 43.3, y: ROW_2, w: 9.3 },
  foodProcessing: { x: 57, y: ROW_2, w: 9.3 },
  refinery: { x: 70.5, y: ROW_2, w: 9.3 },
  powerPlant: { x: 84.2, y: ROW_2, w: 9.3 },
  metalWorks: { x: 14.4, y: ROW_3, w: 10.5 },
  furnitureFactory: { x: 28.9, y: ROW_3, w: 10.5 },
  clothingFactory: { x: 43.2, y: ROW_3, w: 10.5 },
  boardOfTrade: { x: 58.2, y: ROW_3, w: 10.5 },
  foreignOffice: { x: 72.7, y: ROW_3, w: 10.5 },
  railyard: { x: 22, y: 88, w: 9.3 },
  shipyard: { x: 81, y: 87, w: 9.3 },
};

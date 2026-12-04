// The City view (FR-726, the roadmap's Capital screen item): the capital drawn as its buildings, as in the original game, each a button that
// opens its screen. What each plot shows and opens is derived here from the game; no React, no store.
import { BUILDINGS } from "@/definisions/industryBuildings";
import { owns } from "@/engine/orders/queries";
import type { GameState } from "@/types/GameState";
import type { BuildingType, IndustryType } from "@/types/Industry";
import type { Nation } from "@/types/Nation";
import { UI_ART, buildingArt } from "../art/inkArt";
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
  /** The plot's id: an `IndustryType`, or "boardOfTrade" and "foreignOffice", the two offices the pack draws no building for. */
  id: IndustryType | "boardOfTrade" | "foreignOffice";
  /** The visible name, which is also the button's accessible name. */
  name: string;
  /** One short line under the name: what the building does or its size. */
  note: string;
  /** The table's picture (FR-318); the offices draw their interface icon. */
  art: string;
  /** "building" pictures stand on the plot's bottom; an "icon" is centred and smaller. */
  artKind: "building" | "icon";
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
    artKind: "building",
    target: { kind: "building", building },
    emptyReason,
  };
}

const building = (id: IndustryType, name: string, note: string, target: CityTarget, emptyReason: string | null = null): CityPlot => ({
  id,
  name,
  note,
  art: buildingArt(id),
  artKind: "building",
  target,
  emptyReason,
});

const office = (id: "boardOfTrade" | "foreignOffice", name: string, note: string, art: string, target: CityTarget): CityPlot => ({
  id,
  name,
  note,
  art,
  artKind: "icon",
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
    office("boardOfTrade", "Board of Trade", "Buy and sell", UI_ART.market, { kind: "market" }),
    office("foreignOffice", "Foreign Office", "Diplomacy", UI_ART.diplomacy, { kind: "diplomacy" }),
    building("railyard", "Railyard", "Freight cars", { kind: "building", building: "railyard" }),
    building("shipyard", "Shipyard", "Build ships", { kind: "building", building: "shipyard" }),
  ];
}

/**
 * FR-731: where each plot stands on the painted capital (`CITY_GROUND_ART`), in percent of the picture: `x` the centre,
 * `y` the line the building stands on, `w` its width (`ar` its width over height, 1 for a square sprite). The government
 * quarter fills the lot at the top left, the mills the lot at the top right and the factories the lot at the bottom; the
 * railyard stands by the river, the shipyard on its bank, the offices either side of the plaza, and the Capitol is the
 * one the picture draws. `stagger` drops a label one line so neighbours' labels do not overlap.
 */
export interface CitySpot {
  x: number;
  y: number;
  w: number;
  ar?: number;
  stagger?: boolean;
}

const SPRITE = 6.6;
const OFFICE = 4.7;

export const CITY_SPOTS: Record<CityPlot["id"], CitySpot> = {
  university: { x: 15.8, y: 39, w: SPRITE },
  tradeSchool: { x: 22.7, y: 39, w: SPRITE, stagger: true },
  capitol: { x: 50.8, y: 45.6, w: 18, ar: 1.6 },
  warehouse: { x: 29.5, y: 39, w: SPRITE },
  armoury: { x: 36.3, y: 39, w: SPRITE, stagger: true },
  steelMill: { x: 65.4, y: 39, w: SPRITE },
  lumberMill: { x: 72.1, y: 39, w: SPRITE, stagger: true },
  textileMill: { x: 78.8, y: 39, w: SPRITE },
  foodProcessing: { x: 85.4, y: 39, w: SPRITE, stagger: true },
  refinery: { x: 59.7, y: 80, w: SPRITE, stagger: true },
  powerPlant: { x: 68.1, y: 80, w: SPRITE },
  metalWorks: { x: 34.5, y: 80, w: SPRITE },
  furnitureFactory: { x: 42.9, y: 80, w: SPRITE, stagger: true },
  clothingFactory: { x: 51.3, y: 80, w: SPRITE },
  boardOfTrade: { x: 37.5, y: 58.5, w: OFFICE },
  foreignOffice: { x: 64.6, y: 58.5, w: OFFICE },
  railyard: { x: 18.3, y: 75, w: SPRITE + 0.8 },
  shipyard: { x: 7.9, y: 88, w: SPRITE },
};

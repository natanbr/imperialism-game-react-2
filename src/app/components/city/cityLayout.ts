// The City view (FR-726, the roadmap's Capital screen item): the capital drawn as its buildings, as in the original game, each a button that
// opens its screen. What each plot says and opens is derived here from the game; what the scene draws is cityDevelopment.ts
// (FR-958 to FR-962). No React, no store.
import { BUILDINGS } from "@/definisions/industryBuildings";
import { owns } from "@/engine/orders/queries";
import type { GameState } from "@/types/GameState";
import type { BuildingType, IndustryType } from "@/types/Industry";
import type { Nation } from "@/types/Nation";
import { BUILDING_TEXT } from "../gameText";

/** The Capital dialog's sections (FR-565, FR-572), in their order. */
export type CapitalSectionId = "industry" | "tradeSchool" | "transport" | "university" | "shipyard";

/** A building that opens its own popup (FR-729): a production building, the Power Plant, or one of the Capital's offices. */
export type CityBuildingId = BuildingType | "powerPlant" | "tradeSchool" | "railyard" | "university" | "shipyard";

/**
 * What a plot's click opens: every building its own popup or screen (FR-729); the Foreign Office Diplomacy (FR-1048); the
 * Transport Office Transport Orders (FR-1075). The whole Capital opens from the top bar, the Board of Trade from the City
 * HUD's button (FR-1047, FR-1050).
 */
export type CityTarget =
  | { kind: "building"; building: CityBuildingId }
  | { kind: "warehouse" }
  | { kind: "armoury" }
  | { kind: "diplomacy" }
  | { kind: "transport" };

export interface CityPlot {
  /** The plot's id: an `IndustryType` but the Capitol (FR-1047), "foreignOffice" or "transportOffice" (FR-1075). */
  id: Exclude<IndustryType, "capitol"> | "foreignOffice" | "transportOffice";
  /** The visible name, which is also the button's accessible name. */
  name: string;
  /** One short line under the name: what the building does or its size. */
  note: string;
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
    target: { kind: "building", building },
    emptyReason,
  };
}

const building = (id: Exclude<IndustryType, "capitol">, name: string, note: string, target: CityTarget, emptyReason: string | null = null): CityPlot => ({
  id,
  name,
  note,
  target,
  emptyReason,
});

/**
 * Every plot of the City, in reading order (the Tab order): the government quarter left to right (the Armoury, the
 * Capitol's two halves, FR-1048, the University) and the Warehouse, the industry, then the Transport Office (the station,
 * FR-1075), the Railyard (the train, FR-1076) and the shipyard on the waterfront. A building the nation has not built is an
 * empty lot with its reason; the Armoury is one on a world with no provinces (no regiments there, FR-212); the Refinery
 * and the Power Plant before Oil Drilling (FR-683, FR-687).
 */
export function cityPlots(state: GameState, nation: Nation): CityPlot[] {
  const hasProvinces = state.provinces.length > 0;
  const oilDrilling = state.technologyState?.oilDrillingTechUnlocked ?? owns(state, nation.id, "oilDrilling");
  const plant = nation.industry.powerPlant;
  const plantSize = (plant?.capacity ?? 0) + (plant?.pendingCapacity ?? 0);
  const plantOpen = plant !== undefined || oilDrilling;
  return [
    building(
      "armoury",
      "Armoury",
      hasProvinces ? "Raise regiments" : "No army on this map",
      { kind: "armoury" },
      hasProvinces ? null : "No army on this map"
    ),
    building("tradeSchool", "Trade School", "Workers and migrants", { kind: "building", building: "tradeSchool" }),
    { id: "foreignOffice", name: "Foreign Office", note: "Diplomacy", target: { kind: "diplomacy" }, emptyReason: null },
    building("university", "University", "Train civilians", { kind: "building", building: "university" }),
    building("warehouse", "Warehouse", "What we hold", { kind: "warehouse" }),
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
    { id: "transportOffice", name: "Transport Office", note: "Transport orders", target: { kind: "transport" }, emptyReason: null },
    building("railyard", "Railyard", "Freight cars", { kind: "building", building: "railyard" }),
    building("shipyard", "Shipyard", "Build ships", { kind: "building", building: "shipyard" }),
  ];
}

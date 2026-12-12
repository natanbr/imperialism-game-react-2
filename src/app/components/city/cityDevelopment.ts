// FR-958 to FR-962: the City's centered development set (handoff of 2026-12-07, public/assets/city-development/): one
// painted base and, for each of its 16 sites, a registered building-and-yard patch per size, all on one 1536 x 1024 canvas.
// A patch keeps the manifest's box and z-index and scales only with the whole scene (the handoff's rule): it is never moved
// or resized on its own. This table copies the manifest's layers; tests/ui/cityDevelopment.test.ts checks every entry
// against the shipped manifest.json and the files on disk. No React, no store.
import { BUILDINGS, capacitySteps } from "@/definisions/industryBuildings";
import { POWER_PLANT_STEPS } from "@/definisions/powerPlant";
import type { BuildingType } from "@/types/Industry";
import type { Nation } from "@/types/Nation";
import type { CityPlot } from "./cityLayout";

/** Where the set is served from (Next serves public/ at the root); only this module names it. */
export const CITY_DEVELOPMENT_BASE = "/assets/city-development/";

/** The common canvas every layer is placed on, in source px. */
export const CITY_CANVAS = { width: 1536, height: 1024 } as const;

/** The painted base: the streets, river, quay and every site's empty lot. 1536 x 1024, about 3.9 MB. */
export const CITY_BASE_ART = `${CITY_DEVELOPMENT_BASE}base.png`;

export type CityLayerId =
  | "capitol"
  | "army"
  | "training-campus"
  | "farm"
  | "station"
  | "lumber-mill"
  | "steel-mill"
  | "textile-mill"
  | "refinery"
  | "furniture-factory"
  | "metal-works"
  | "clothing-factory"
  | "power-plant"
  | "shipyard"
  | "warehouse"
  | "incoming-train";

/** One site of the set: the manifest's layer without its notes. */
export interface CityLayer {
  readonly id: CityLayerId;
  /** The patch's box on the canvas, in source px from its top left. */
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly zIndex: number;
  /** Its patches are overlays/<id>-l1.png to overlays/<id>-l<maxLevel>.png. */
  readonly maxLevel: number;
  /** The City plots it shows (the manifest's runtimeIds but for FR-1048, FR-1049, FR-1075 and FR-1076), in cityPlots order. */
  readonly plots: readonly CityPlot["id"][];
  /** The picture's outline in the patch's own px (the manifest's hitPolygon): the mouse's click area (FR-962). */
  readonly hit: readonly (readonly [number, number])[];
}

/** The manifest's 16 layers, in its order. */
export const CITY_LAYERS: readonly CityLayer[] = [
  {
    // FR-1048 (owner 2026-12-09): the Capitol's picture is the Trade School's left half and the Foreign Office's right half
    // (the manifest's runtimeIds: capitol, boardOfTrade, foreignOffice)
    id: "capitol", x: 364, y: 0, width: 395, height: 199, zIndex: 10, maxLevel: 1, plots: ["tradeSchool", "foreignOffice"],
    hit: [[0, 38], [151, 32], [184, 0], [220, 0], [250, 37], [383, 37], [395, 102], [389, 169], [357, 187], [260, 190], [257, 199], [161, 199], [158, 190], [25, 184], [1, 165]],
  },
  {
    id: "army", x: 0, y: 62, width: 366, height: 264, zIndex: 20, maxLevel: 1, plots: ["armoury"],
    hit: [[0, 232], [5, 201], [43, 59], [84, 50], [97, 42], [198, 42], [209, 61], [266, 41], [292, 17], [305, 0], [321, 30], [348, 48], [359, 95], [366, 124], [353, 164], [327, 207], [289, 238], [251, 262], [142, 264], [132, 250], [0, 250]],
  },
  {
    // FR-1049: the University alone (the manifest's runtimeIds: university, tradeSchool; the Trade School moved to the Capitol)
    id: "training-campus", x: 775, y: 56, width: 370, height: 270, zIndex: 30, maxLevel: 1, plots: ["university"],
    hit: [[0, 36], [169, 31], [196, 4], [220, 0], [238, 66], [275, 60], [295, 60], [303, 80], [342, 94], [348, 208], [370, 246], [343, 265], [147, 270], [121, 245], [64, 212], [0, 184]],
  },
  {
    id: "farm", x: 1125, y: 60, width: 410, height: 268, zIndex: 40, maxLevel: 4, plots: ["foodProcessing"],
    hit: [[7, 34], [158, 21], [170, 0], [228, 0], [249, 44], [314, 69], [331, 134], [410, 191], [410, 251], [80, 268], [30, 250], [14, 213], [0, 167]],
  },
  {
    // FR-1075 (G11): the station is the Transport Office (the manifest's runtimeIds: railyard; the Railyard is the train)
    id: "station", x: 15, y: 377, width: 346, height: 238, zIndex: 50, maxLevel: 2, plots: ["transportOffice"],
    hit: [[16, 39], [110, 0], [193, 1], [292, 2], [299, 57], [305, 101], [323, 125], [330, 146], [337, 168], [346, 191], [133, 232], [67, 238], [11, 216], [0, 173]],
  },
  {
    id: "lumber-mill", x: 309, y: 350, width: 304, height: 233, zIndex: 60, maxLevel: 4, plots: ["lumberMill"],
    hit: [[4, 27], [82, 15], [261, 0], [281, 47], [294, 147], [304, 233], [56, 233], [43, 201], [36, 155], [7, 136], [0, 100]],
  },
  {
    id: "steel-mill", x: 604, y: 351, width: 307, height: 231, zIndex: 70, maxLevel: 4, plots: ["steelMill"],
    hit: [[4, 32], [83, 10], [107, 0], [144, 0], [148, 33], [186, 32], [186, 2], [218, 2], [220, 38], [270, 68], [283, 142], [307, 218], [306, 231], [31, 231], [12, 167], [0, 91]],
  },
  {
    id: "textile-mill", x: 890, y: 323, width: 343, height: 260, zIndex: 80, maxLevel: 4, plots: ["textileMill"],
    hit: [[24, 66], [166, 63], [184, 41], [180, 27], [207, 9], [258, 0], [275, 11], [268, 29], [228, 44], [212, 59], [288, 73], [305, 154], [331, 228], [343, 256], [44, 260], [26, 170], [7, 157], [0, 123], [14, 102]],
  },
  {
    id: "refinery", x: 1244, y: 340, width: 291, height: 239, zIndex: 90, maxLevel: 4, plots: ["refinery"],
    hit: [[13, 40], [91, 31], [111, 0], [158, 0], [161, 32], [215, 35], [226, 56], [264, 57], [287, 102], [291, 209], [291, 233], [37, 239], [13, 191], [0, 121]],
  },
  {
    id: "furniture-factory", x: 18, y: 647, width: 557, height: 174, zIndex: 100, maxLevel: 4, plots: ["furnitureFactory"],
    hit: [[16, 42], [108, 39], [273, 17], [452, 0], [545, 37], [557, 128], [552, 174], [31, 174], [15, 135], [0, 85]],
  },
  {
    id: "metal-works", x: 573, y: 636, width: 303, height: 178, zIndex: 110, maxLevel: 4, plots: ["metalWorks"],
    hit: [[18, 31], [65, 0], [165, 2], [300, 39], [303, 165], [297, 178], [10, 177], [0, 98]],
  },
  {
    id: "clothing-factory", x: 880, y: 627, width: 313, height: 186, zIndex: 120, maxLevel: 4, plots: ["clothingFactory"],
    hit: [[11, 15], [58, 0], [148, 0], [169, 21], [301, 37], [313, 95], [306, 180], [135, 186], [12, 186], [0, 120]],
  },
  {
    id: "power-plant", x: 1229, y: 616, width: 306, height: 197, zIndex: 130, maxLevel: 4, plots: ["powerPlant"],
    hit: [[15, 49], [104, 22], [150, 24], [151, 0], [179, 0], [191, 31], [292, 26], [306, 185], [290, 197], [11, 196], [0, 165], [8, 118]],
  },
  {
    id: "shipyard", x: 0, y: 801, width: 581, height: 202, zIndex: 140, maxLevel: 2, plots: ["shipyard"],
    hit: [[0, 83], [31, 67], [32, 45], [170, 37], [204, 31], [207, 0], [234, 0], [324, 22], [350, 29], [397, 30], [485, 58], [510, 104], [566, 103], [581, 131], [564, 164], [469, 179], [402, 202], [240, 194], [21, 174], [0, 157]],
  },
  {
    id: "warehouse", x: 596, y: 816, width: 650, height: 171, zIndex: 150, maxLevel: 4, plots: ["warehouse"],
    hit: [[22, 50], [70, 9], [520, 0], [624, 9], [650, 61], [650, 124], [636, 166], [486, 171], [120, 171], [53, 151], [41, 137], [4, 124], [0, 96], [18, 86]],
  },
  {
    // FR-1076 (G11): the train is the Railyard (the manifest's runtimeIds: none); its click area is TRAIN_OUTLINE, not this
    id: "incoming-train", x: 0, y: 540, width: 580, height: 141, zIndex: 100, maxLevel: 1, plots: ["railyard"],
    hit: [[0, 74], [130, 67], [218, 59], [296, 49], [330, 44], [353, 10], [369, 2], [400, 2], [434, 0], [464, 4], [493, 8], [522, 10], [540, 24], [566, 31], [580, 88], [565, 102], [480, 110], [310, 119], [0, 141]],
  },
];

/** A layer's patch at a level (1 to its maxLevel). */
export const layerArt = (layer: CityLayer, level: number): string => `${CITY_DEVELOPMENT_BASE}overlays/${layer.id}-l${level}.png`;

/** The civic sites and the train: one fixed picture each. */
const FIXED: ReadonlySet<CityLayerId> = new Set(["capitol", "army", "training-campus", "incoming-train"]);

/** How many steps of a capacity ladder a built capacity has reached: 0 below the first step. */
export const stepsReached = (steps: readonly number[], capacity: number): number => steps.filter((step) => step <= capacity).length;

/**
 * FR-959: the level a layer draws, 0 for none (the base's empty lot shows). A fixed site draws its one picture. A capped
 * production building draws the number of its ladder's steps its BUILT capacity has reached (mills 2, 4, 8, 16, 24;
 * factories 1, 2, 4, 8, 12; a build ordered this turn counts from next turn, as its capacity does), the Power Plant the
 * same on the factories' ladder, both capped at the layer's top level. Food processing has no size (it is unlimited and
 * cannot be expanded): its largest picture while its plot is open. The warehouse, the railyard and the shipyard have no
 * size in the game: their largest picture. `open`: the layer's plot opens (its `emptyReason` is null).
 */
export function layerLevel(nation: Nation, layer: CityLayer, open: boolean): number {
  if (FIXED.has(layer.id)) return 1;
  const sized = (steps: readonly number[], capacity: number) => Math.min(layer.maxLevel, stepsReached(steps, capacity));
  const [plot] = layer.plots;
  if (plot === "powerPlant") return sized(POWER_PLANT_STEPS, nation.industry.powerPlant?.capacity ?? 0);
  if (plot !== undefined && Object.hasOwn(BUILDINGS, plot)) {
    const building = plot as BuildingType;
    const def = BUILDINGS[building];
    if (def.unlimited) return open ? layer.maxLevel : 0;
    // A closed plot (the refinery before Oil Drilling, from a fixture or an old save) draws no patch under its disabled label
    return open ? sized(capacitySteps(def.kind), nation.industry.buildings[building]?.capacity ?? 0) : 0;
  }
  // [OPEN QUESTION] FR-959: the warehouse, railyard and shipyard have no size yet
  return layer.maxLevel;
}

/** One drawn patch: its layer, the level it shows and its picture. */
export interface CityPatch {
  readonly layer: CityLayer;
  readonly level: number;
  readonly src: string;
}

const isOpen = (plots: readonly CityPlot[], id: CityPlot["id"] | undefined) => plots.find((p) => p.id === id)?.emptyReason === null;

/** FR-960: the patches the scene draws for the nation's plots, in the manifest's order; a level-0 layer draws none. */
export function cityPatches(nation: Nation, plots: readonly CityPlot[]): CityPatch[] {
  return CITY_LAYERS.flatMap((layer) => {
    const level = layerLevel(nation, layer, isOpen(plots, layer.plots[0]));
    return level > 0 ? [{ layer, level, src: layerArt(layer, level) }] : [];
  });
}

/** Each plot's layer. */
export const LAYER_OF: Readonly<Record<CityPlot["id"], CityLayer>> = Object.fromEntries(
  CITY_LAYERS.flatMap((layer) => layer.plots.map((plot) => [plot, layer]))
) as Record<CityPlot["id"], CityLayer>;

/** FR-1076: the plot the train opens. */
const TRAIN_PLOT: CityPlot["id"] = "railyard";

/** Source px from the layer's bottom edge up to its labels' bottom. */
const LABEL_LIFT = 8;

/**
 * FR-1047: a plot has a label on the scene when it is alone on its layer; the Capitol's two halves (FR-1048) and the train
 * (the Railyard, FR-1076) have none, their pictures are their controls.
 */
export const labelledPlot = (plot: CityPlot["id"]): boolean => LAYER_OF[plot].plots.length === 1 && plot !== TRAIN_PLOT;

/** FR-961: where a plot's label stands, its bottom centre in source px: centred near the bottom of its layer's box. */
export function labelAnchor(plot: CityPlot["id"]): { x: number; y: number } {
  const layer = LAYER_OF[plot];
  return { x: layer.x + layer.width / 2, y: layer.y + layer.height - LABEL_LIFT };
}

/** A box on the canvas, in source px from its top left. */
export interface CityBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** One plot's share of a layer with several (FR-1048): its box on the canvas and its outline in the box's own px. */
export interface CityArea extends CityBox {
  readonly plot: CityPlot["id"];
  readonly hit: readonly (readonly [number, number])[];
}

/** The part of a polygon on one side of the vertical line x = cut (Sutherland-Hodgman against one edge). */
function clipAtX(poly: readonly (readonly [number, number])[], cut: number, keepLeft: boolean): [number, number][] {
  const inside = ([x]: readonly [number, number]) => (keepLeft ? x <= cut : x >= cut);
  const out: [number, number][] = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length];
    if (inside(p)) out.push([p[0], p[1]]);
    if (inside(p) !== inside(q)) out.push([cut, p[1] + ((cut - p[0]) * (q[1] - p[1])) / (q[0] - p[0])]);
  });
  return out;
}

/**
 * FR-1048: the Capitol's two click areas, its box and outline cut at the middle: the left half its first plot's (the Trade
 * School), the right half its second's (the Foreign Office). Each outline is in its half's own px.
 */
export function capitolHalves(): CityArea[] {
  const layer = CITY_LAYERS.find((l) => l.id === "capitol")!;
  const mid = layer.width / 2;
  const [left, right] = layer.plots;
  return [
    { plot: left, x: layer.x, y: layer.y, width: mid, height: layer.height, hit: clipAtX(layer.hit, mid, true) },
    { plot: right, x: layer.x + mid, y: layer.y, width: mid, height: layer.height, hit: clipAtX(layer.hit, mid, false).map(([x, y]) => [x - mid, y] as [number, number]) },
  ];
}

/**
 * FR-1076: the train's outline in the incoming-train patch's own px (580 x 141): the engine, its tender and the three
 * wagons, traced on overlays/incoming-train-l1.png. Tighter than the manifest's hitPolygon, which takes in the rails' ground
 * up to the lumber mill's yard and the station's platform; the train's area stands over both (the manifest's note on the
 * station: the train's mask takes precedence).
 */
export const TRAIN_OUTLINE: readonly (readonly [number, number])[] = [
  [20, 104], [24, 80], [132, 74], [150, 68], [218, 58], [294, 57], [297, 52], [310, 48], [358, 44], [395, 40], [438, 34],
  [454, 34], [466, 50], [484, 72], [484, 84], [472, 96], [380, 99], [300, 104], [210, 112], [125, 120], [50, 124], [20, 114],
];

/**
 * FR-1076: the Railyard's click area: the train outline's bounding box on the canvas (so a keyboard focus outlines the
 * train, not the patch's whole strip of rails) and the outline in that box's own px.
 */
export function trainArea(): CityArea {
  const layer = CITY_LAYERS.find((l) => l.id === "incoming-train")!;
  const xs = TRAIN_OUTLINE.map(([x]) => x);
  const ys = TRAIN_OUTLINE.map(([, y]) => y);
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  return {
    plot: TRAIN_PLOT,
    x: layer.x + left,
    y: layer.y + top,
    width: Math.max(...xs) - left,
    height: Math.max(...ys) - top,
    hit: TRAIN_OUTLINE.map(([x, y]) => [x - left, y - top] as const),
  };
}

/** The plots whose control is their picture's area, with no label (FR-1048, FR-1076), in cityPlots order. */
export const cityAreas = (): CityArea[] => [...capitolHalves(), trainArea()];

/** A box on the canvas in percent of it, for CSS left/top/width/height. */
export const percentBox = (layer: CityBox) => ({
  left: `${(layer.x / CITY_CANVAS.width) * 100}%`,
  top: `${(layer.y / CITY_CANVAS.height) * 100}%`,
  width: `${(layer.width / CITY_CANVAS.width) * 100}%`,
  height: `${(layer.height / CITY_CANVAS.height) * 100}%`,
});

/** FR-962: the layer's outline as a CSS clip-path, in percent of its box. */
export const hitClipPath = (layer: CityLayer): string =>
  `polygon(${layer.hit.map(([x, y]) => `${round((x / layer.width) * 100)}% ${round((y / layer.height) * 100)}%`).join(", ")})`;

/** FR-1048: an area's outline as a CSS clip-path, in percent of its box. */
export const areaClipPath = (area: CityArea): string =>
  `polygon(${area.hit.map(([x, y]) => `${round((x / area.width) * 100)}% ${round((y / area.height) * 100)}%`).join(", ")})`;

const round = (n: number) => Math.round(n * 100) / 100;

/** FR-1052: every picture of the City, the base first, then each layer's patches in the manifest's order. */
export const allCityArt = (): string[] => [CITY_BASE_ART, ...CITY_LAYERS.flatMap((l) => Array.from({ length: l.maxLevel }, (_, i) => layerArt(l, i + 1)))];

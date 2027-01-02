// What the army markers (FR-210) and the Army screen (FR-211) show, derived from the engine's army reads. No React, no
// store: the components render these views and send orders; the engine stays the judge of every order (validateOrder).
import {
  armyAt,
  armyMarkers,
  countryName,
  forceSize,
  isGameOver,
  isMilitia,
  marchTargets,
  pendingArmyIntent,
  pendingArmyOrders,
  provinceById,
  RegimentCategory,
  REGIMENTS,
  regimentStatus,
  UPKEEP_PER_ARMS,
  upgradeOf,
  upkeepForecast,
  upkeepIn,
  validateOrder,
  type ArmyMarker,
  type Order,
  type RegimentType,
  type RejectReason,
} from "@/engine";
import type { GameState } from "@/types/GameState";
import { TerrainType } from "@/types/Tile";
import { THEME, TILE_PX } from "@/styles/theme";
import { nationMark, type NationMark } from "../nationMark";
import { money, REFUSAL_TEXT, upkeepDueText, upkeepWarningText } from "../gameText";
import { namesText } from "../market/dealBookView";
import { ATTACK_ARROW_ART, MOVE_KIND_ART } from "../art/inkArt";
import { farTargets, warTargets, type MoveKind } from "./moveChoice";

// --- the map markers (FR-210) ------------------------------------------------------------------

export interface MarkerView {
  provinceId: string;
  ownerId: string;
  /** "Testland army: force size 4, 3 regiments, 4 militia", "Arvelia militia: 3": its accessible name and title. */
  label: string;
  /** The owner's one colour (FR-564): a Great Power's slot colour, a minor's own colour. */
  color: string;
  /** FR-1620: the owner's flag, flown over each tent. */
  flag: NationMark;
  /** FR-1625: which of the four camps stands for the army, 1 the smallest. */
  camp: number;
  /** FR-1660: a commander leads it: it has a regiment that can march. Militia, and our regiments on guard, only defend. */
  led: boolean;
  forceSize: number;
  /** Its non-militia regiments. */
  regiments: number;
  militia: number;
  /** The player's own: a button that opens the Army screen (FR-211); any other is an image. */
  own: boolean;
  /** FR-263, the player's own orders this turn: regiments ordered to disband here, shown as "−1" on the marker. */
  disbanding: number;
  /** FR-230: how many of its regiments the player has selected (ticked in the Army screen); 0 for none. */
  selected: number;
  /** FR-1782: outlined on the map: regiments of it are selected, or the pane shows it (militia and guards too). */
  outlined: boolean;
}

/** FR-263: what the player ordered this turn for the regiments of a marker's province. */
export interface MarkerOrders {
  marchingOut: number;
  marchingIn: number;
  /** FR-273: regiments ordered to attack out of the province. */
  attacking?: number;
  disbanding: number;
  /** FR-230: regiments of it the player has selected. */
  selected?: number;
}

/** FR-1620: units a camp grows by (the original draws one tent for 3 units and two for 6), and the largest camp. */
const UNITS_A_CAMP = 4;
const LARGEST_CAMP = 4;

/** FR-1625: the camp of an army of `units` regiments and militia: 1 to 4 the first, 5 to 8 the second, 9 to 12 the third, then the fourth. */
export const campFor = (units: number): number => Math.min(LARGEST_CAMP, Math.max(1, Math.ceil(units / UNITS_A_CAMP)));

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * "Testland army: force size 4, 3 regiments, 4 militia"; "Arvelia militia: 3" when it has militia only (FR-210); with
 * this turn's orders of the player "..., 1 marching out, 1 marching in, 1 attacking, 1 to disband" (FR-263, FR-273) and
 * its selection ", 3 selected" (FR-230).
 */
export function markerLabel(marker: Pick<ArmyMarker, "forceSize" | "regiments" | "militia">, ownerName: string, orders?: MarkerOrders): string {
  const pending = orders
    ? [
        ...(orders.marchingOut > 0 ? [`${orders.marchingOut} marching out`] : []),
        ...(orders.marchingIn > 0 ? [`${orders.marchingIn} marching in`] : []),
        ...((orders.attacking ?? 0) > 0 ? [`${orders.attacking} attacking`] : []),
        ...(orders.disbanding > 0 ? [`${orders.disbanding} to disband`] : []),
        ...((orders.selected ?? 0) > 0 ? [`${orders.selected} selected`] : []),
      ]
    : [];
  if (marker.regiments === 0) return [`${ownerName} militia: ${marker.militia}`, ...pending].join(", ");
  const parts = [`force size ${marker.forceSize}`, count(marker.regiments, "regiment")];
  if (marker.militia > 0) parts.push(`${marker.militia} militia`);
  return `${ownerName} army: ${[...parts, ...pending].join(", ")}`;
}

/** The owner's one colour (FR-564): a Great Power's slot colour (FR-097), a minor's own colour. */
export const ownerColor = (state: GameState, ownerId: string): string => nationMark(state, ownerId).colour;

/** The regiments of the selection still Available in its province, in the army's order (FR-230). */
export function selectedRegimentIds(
  state: GameState,
  nationId: string,
  selection: { provinceId: string; regimentIds: readonly string[] } | null | undefined
): string[] {
  if (!selection) return [];
  const regiments = armyAt(state, nationId, selection.provinceId)?.regiments ?? [];
  return regiments.filter((r) => selection.regimentIds.includes(r.id) && regimentStatus(state, r.id)?.kind === "available").map((r) => r.id);
}

/**
 * The markers of each seat tile, the province's owner first (the engine's `armyMarkers` order). The player's own carry
 * this turn's march, attack and disband orders (FR-263, FR-273), the player's selection (FR-230) and the army in the pane
 * (`paneProvinceId`, FR-1782); another country's orders are not known before End Turn.
 */
export function markersBySeat(
  state: GameState,
  playerId: string,
  selection?: { provinceId: string; regimentIds: readonly string[] } | null,
  paneProvinceId?: string | null
): ReadonlyMap<string, MarkerView[]> {
  const pending = pendingArmyOrders(state, playerId);
  const selected = selectedRegimentIds(state, playerId, selection);
  const sum = (list: readonly { count: number }[]) => list.reduce((total, m) => total + m.count, 0);
  const ordersIn = (provinceId: string): MarkerOrders => ({
    marchingOut: sum(pending.marches.filter((m) => m.fromProvinceId === provinceId)),
    marchingIn: sum(pending.marches.filter((m) => m.toProvinceId === provinceId)),
    attacking: sum(pending.attacks.filter((m) => m.fromProvinceId === provinceId)),
    disbanding: pending.disbands[provinceId] ?? 0,
    selected: selection?.provinceId === provinceId ? selected.length : 0,
  });
  const bySeat = new Map<string, MarkerView[]>();
  for (const m of armyMarkers(state)) {
    const own = m.ownerId === playerId;
    const orders = own ? ordersIn(m.provinceId) : undefined;
    const view: MarkerView = {
      provinceId: m.provinceId,
      ownerId: m.ownerId,
      label: markerLabel(m, countryName(state, m.ownerId) ?? m.ownerId, orders),
      color: ownerColor(state, m.ownerId),
      flag: nationMark(state, m.ownerId),
      camp: campFor(m.regiments + m.militia),
      led: own ? (armyAt(state, m.ownerId, m.provinceId)?.regiments ?? []).some((r) => !isMilitia(r.type) && r.stance !== "defend") : m.regiments > 0,
      forceSize: m.forceSize,
      regiments: m.regiments,
      militia: m.militia,
      own,
      disbanding: orders?.disbanding ?? 0,
      selected: orders?.selected ?? 0,
      outlined: (orders?.selected ?? 0) > 0 || (own && m.provinceId === paneProvinceId),
    };
    bySeat.set(m.seatTileId, [...(bySeat.get(m.seatTileId) ?? []), view]);
  }
  return bySeat;
}

// --- the march arrows (FR-263) ------------------------------------------------------------------

/**
 * Where the province owner's marker centre lies from its seat tile's top left corner (Tile.module.css `.armies`: the
 * chip ends 13 px into the tile, 24 px wide, 9 px down; 1 px down on a minor's capital, above its name tag; 16 px down on
 * a capital or town holding civilians, below its large picture, FR-346). A copy of the CSS: e2e/m8-armies.spec.ts
 * measures the arrow ends against the markers as drawn (FR-271), so keep them together.
 */
const MARKER_CENTRE = { dx: 1, dxOut: -4, dy: 21, dyHigh: 13, dyLow: 28 };
/** The line stays this far from each marker's centre (a chip's half width and a little). */
const MARKER_CLEARANCE = 15;
const HEAD_LENGTH = 8;
/**
 * FR-270: marches both ways between two provinces would share one line and one count spot, so each keeps this far to
 * its own right: the two count badges (r 8, a 1.5 px outline) and arrow heads then lie side by side, apart.
 */
const OPPOSED_OFFSET = 10;

export interface MarchArrowView {
  fromProvinceId: string;
  toProvinceId: string;
  count: number;
  /** "Testland North-West: 1 regiment marching in from Testland South-West": its accessible name. */
  label: string;
  /** FR-273 (replaces FR-263's nation colour): the art pack's movement green, and its dark ink for the outline. */
  color: string;
  ink: string;
  /**
   * FR-771 (owner 2026-12-02, replaces FR-263's straight line and head): the attack arrow's own shape
   * (ATTACK_ARROW_ART) in the movement green, placed as an attack arrow is, so a march and an attack read alike.
   */
  matrix: ArrowMatrix;
  /** Where the count sits: the middle of the arrow's body. */
  countAt: { x: number; y: number };
  /** FR-773: on foot, by rail or by sea, and its mark beside the count. */
  kind: Exclude<MoveKind, "attack">;
  kindArt: string;
}

/** The SVG matrix (a b c d e f) from the arrow file's units to map pixels. */
export type ArrowMatrix = [number, number, number, number, number, number];

/** FR-263, FR-270: the line between the two marker centres, cut short at each marker, moved `offset` px to its right. */
function arrowPoints(a: { x: number; y: number }, b: { x: number; y: number }, offset: number) {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  if (length <= 2 * MARKER_CLEARANCE + HEAD_LENGTH) return undefined;
  const ux = (b.x - a.x) / length;
  const uy = (b.y - a.y) / length;
  // On screen (y down) the right of the way (ux, uy) is (-uy, ux)
  const right = { x: -uy * offset, y: ux * offset };
  const start = { x: a.x + ux * MARKER_CLEARANCE + right.x, y: a.y + uy * MARKER_CLEARANCE + right.y };
  const tip = { x: b.x - ux * MARKER_CLEARANCE + right.x, y: b.y - uy * MARKER_CLEARANCE + right.y };
  return { start, tip };
}

/** The marker centre of a seat tile in map pixels (odd rows shifted half a tile, as MapView draws them). */
function markerCentre(state: GameState, seatTileId: string): { x: number; y: number } | undefined {
  const tile = state.map.tiles.flat().find((t) => t.id === seatTileId);
  if (!tile) return undefined;
  const high = state.minorNations.some((m) => m.capitalTileId === seatTileId);
  // Tile.tsx's `crowded` without a name tag: a capital or town holding civilians (FR-346)
  const low = !high && (tile.terrain === TerrainType.Capital || tile.terrain === TerrainType.Town) && tile.workers.length > 0;
  return {
    x: tile.x * TILE_PX + (tile.y % 2 === 1 ? TILE_PX / 2 : 0) + (high || low ? MARKER_CENTRE.dxOut : MARKER_CENTRE.dx),
    y: tile.y * TILE_PX + (high ? MARKER_CENTRE.dyHigh : low ? MARKER_CENTRE.dyLow : MARKER_CENTRE.dy),
  };
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * FR-778 (owner 2026-12-05, replaces FR-774's 56 px by the source): a move's or an attack's arrow is at most this long,
 * half again FR-774's, and drawn by the city it goes to.
 */
export const ARROW_MAX_PX = 84;

/** The middle of the arrow's body, in the file's units (between its two curved edges, halfway along). */
const ARROW_MIDDLE = { x: 58, y: 38 };

/**
 * FR-273: one scale and one turn from the arrow file's units to map pixels, so the arrow keeps the pack's proportions,
 * its tail's middle on `start` and its tip on `end`; and the count's place, the middle of its body.
 */
function placeArrow(near: { x: number; y: number }, end: { x: number; y: number }): { matrix: ArrowMatrix; countAt: { x: number; y: number } } {
  // FR-778 (owner 2026-12-05: "green arrow should be closer to the destination city and larger"): the tip stays where
  // FR-273 puts it, 15 px short of the destination's marker, and the arrow reaches back at most ARROW_MAX_PX towards
  // the source (to `near`, 15 px on from the source's marker, on a shorter way)
  const way = Math.hypot(end.x - near.x, end.y - near.y);
  const cut = Math.min(1, ARROW_MAX_PX / way);
  const start = { x: end.x + (near.x - end.x) * cut, y: end.y + (near.y - end.y) * cut };
  const { tail, tip } = ATTACK_ARROW_ART;
  const artAngle = Math.atan2(tip.y - tail.y, tip.x - tail.x);
  const artLength = Math.hypot(tip.x - tail.x, tip.y - tail.y);
  const scale = Math.hypot(end.x - start.x, end.y - start.y) / artLength;
  const turn = Math.atan2(end.y - start.y, end.x - start.x) - artAngle;
  const [ma, mb] = [scale * Math.cos(turn), scale * Math.sin(turn)];
  const [mc, md] = [-mb, ma];
  const matrix: ArrowMatrix = [ma, mb, mc, md, start.x - (ma * tail.x + mc * tail.y), start.y - (mb * tail.x + md * tail.y)];
  const p = ARROW_MIDDLE;
  return { matrix, countAt: { x: round1(ma * p.x + mc * p.y + matrix[4]), y: round1(mb * p.x + md * p.y + matrix[5]) } };
}

/**
 * One arrow per pair of provinces the player ordered regiments to march between this turn (FR-263); marches both ways
 * between two provinces each keep to their own right (FR-270).
 */
export function marchArrows(state: GameState, playerId: string): MarchArrowView[] {
  const { marches } = pendingArmyOrders(state, playerId);
  return marches.flatMap((m): MarchArrowView[] => {
    const from = provinceById(state, m.fromProvinceId);
    const to = provinceById(state, m.toProvinceId);
    const a = from && markerCentre(state, from.seatTileId);
    const b = to && markerCentre(state, to.seatTileId);
    if (!from || !to || !a || !b) return [];
    // FR-270: marches both ways keep to their own right; FR-773: so do two ways of going between the same provinces
    const opposed = marches.some((o) => (o.fromProvinceId === m.toProvinceId && o.toProvinceId === m.fromProvinceId) ||
      (o !== m && o.fromProvinceId === m.fromProvinceId && o.toProvinceId === m.toProvinceId && (o.via ?? "") < (m.via ?? "")));
    const points = arrowPoints(a, b, opposed ? OPPOSED_OFFSET : 0);
    if (!points) return [];
    return [
      {
        fromProvinceId: m.fromProvinceId,
        toProvinceId: m.toProvinceId,
        count: m.count,
        label: `${to.name}: ${count(m.count, "regiment")} ${m.via === "rail" ? "coming by rail" : m.via === "sea" ? "coming by sea" : "marching in"} from ${from.name}`,
        kind: m.via === "rail" ? "rail" : m.via === "sea" ? "sea" : "walk",
        kindArt: MOVE_KIND_ART[m.via === "rail" ? "rail" : m.via === "sea" ? "sea" : "walk"],
        color: THEME.armyMove,
        ink: THEME.armyMoveInk,
        ...placeArrow(points.start, points.tip),
      },
    ];
  });
}

// --- the attack arrows (FR-273) -----------------------------------------------------------------

export interface AttackArrowView {
  fromProvinceId: string;
  toProvinceId: string;
  count: number;
  /** "Arvelia: 3 regiments attacking from Testland North-East": its accessible name. */
  label: string;
  /** The art pack's red arrow (ATTACK_ARROW_ART), drawn in its own 120 x 56 units. */
  href: string;
  width: number;
  height: number;
  /**
   * The SVG matrix (a b c d e f) from the arrow file's units to map pixels: one scale and one turn, so the arrow keeps
   * the pack's proportions, with its tip 15 px short of the target marker's centre and its tail's middle ARROW_MAX_PX
   * back towards the source's, or 15 px on from it when nearer (as a march arrow's ends, FR-271, FR-778).
   */
  matrix: ArrowMatrix;
  /** Where the count sits: the middle of the arrow's body. */
  countAt: { x: number; y: number };
  /** FR-773: the attack mark beside the count. */
  kindArt: string;
}

/** One red arrow per pair of provinces the player ordered an attack between this turn (FR-273). */
export function attackArrows(state: GameState, playerId: string): AttackArrowView[] {
  const { attacks } = pendingArmyOrders(state, playerId);
  const { url, width, height } = ATTACK_ARROW_ART;
  return attacks.flatMap((m): AttackArrowView[] => {
    const from = provinceById(state, m.fromProvinceId);
    const to = provinceById(state, m.toProvinceId);
    const a = from && markerCentre(state, from.seatTileId);
    const b = to && markerCentre(state, to.seatTileId);
    const points = a && b ? arrowPoints(a, b, 0) : undefined;
    if (!from || !to || !points) return [];
    return [
      {
        fromProvinceId: m.fromProvinceId,
        toProvinceId: m.toProvinceId,
        count: m.count,
        label: `${to.name}: ${count(m.count, "regiment")} attacking from ${from.name}`,
        href: url,
        width,
        height,
        kindArt: MOVE_KIND_ART.attack,
        ...placeArrow(points.start, points.tip),
      },
    ];
  });
}

// --- the Army screen (FR-211) ----------------------------------------------------------------

/** The Imp1 category names (rules 08 section 1). */
export const CATEGORY_TEXT: Record<RegimentCategory, string> = {
  [RegimentCategory.Militia]: "Militia",
  [RegimentCategory.LightInfantry]: "Light Infantry",
  [RegimentCategory.RegularInfantry]: "Regular Infantry",
  [RegimentCategory.HeavyInfantry]: "Heavy Infantry",
  [RegimentCategory.LightCavalry]: "Light Cavalry",
  [RegimentCategory.HeavyCavalry]: "Heavy Cavalry",
  [RegimentCategory.LightArtillery]: "Light Artillery",
  [RegimentCategory.HeavyArtillery]: "Heavy Artillery",
  [RegimentCategory.CombatEngineers]: "Combat Engineers",
};

/**
 * Why a control is disabled before the engine is asked: no regiment here can be ticked (militia only, or every regiment
 * already marching or to be disbanded; review F1), nowhere to go, nothing ticked.
 */
export const ARMY_REASON = {
  militiaStay: "Militia defend their province: they cannot march or be disbanded.",
  allOrdered: "Every regiment here already has an order this turn.",
  tickToMarch: "Tick the regiments to march first.",
  tickToDisband: "Tick the regiments to disband first.",
  noTarget: "No province of ours borders this one.",
  tickToAttack: "Tick the regiments to attack with first.",
  allGuarding: "Every regiment here defends it: make some active in the Defend tab first.",
  tickToDefend: "Tick the regiments to set to defend first.",
  tickToActivate: "Tick the regiments to make active first.",
} as const;

/** Why no regiment of the nation's army in the province can be ticked, or undefined when one can (FR-211, review F1). */
export function noneToTick(state: GameState, nationId: string, provinceId: string): string | undefined {
  const regiments = armyAt(state, nationId, provinceId)?.regiments ?? [];
  if (regiments.some((r) => regimentStatus(state, r.id)?.kind === "available")) return undefined;
  if (!regiments.some((r) => !isMilitia(r.type))) return ARMY_REASON.militiaStay;
  // FR-717: only guards are free
  return regiments.some((r) => regimentStatus(state, r.id)?.kind === "guarding") ? ARMY_REASON.allGuarding : ARMY_REASON.allOrdered;
}

/** An engine refusal as a sentence: "The game is over." */
export const refusalSentence = (reason: RejectReason): string => {
  const words = REFUSAL_TEXT[reason];
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}.`;
};

/** One order a control would send, and why `validateOrder` refuses it now (absent: the control is enabled). */
export interface ArmyControl {
  order: Order;
  refusal?: string;
}

const control = (state: GameState, order: Order): ArmyControl => {
  const result = validateOrder(state, order);
  return result.ok ? { order } : { order, refusal: refusalSentence(result.reason) };
};

export interface RegimentRowView {
  id: string;
  name: string;
  /** Its type: the picture beside its name (FR-272). */
  type: RegimentType;
  /** "Regular Infantry", "Militia" */
  category: string;
  /** ARMS: its armaments cost, its force size and upkeep (FR-202, FR-204); 0 for militia. */
  arms: number;
  health: number;
  /** "Defending", "Available", "Marching to Testland North-East", "Attacking Arvelia" (FR-230), "Disband ordered" */
  status: string;
  /** Available: it may be ticked to march or to disband. */
  selectable: boolean;
  /**
   * FR-718: the Army screen's tab it is listed on: "defend" for militia and the regiments set to defend (FR-717), else
   * "active" (free, or with an order this turn).
   */
  tab: "active" | "defend";
  /** FR-718: set to defend and free: it may be ticked in the Defend tab to be made active. */
  guard?: boolean;
  /**
   * Marching: its "Cancel march"; attacking: its "Cancel attack" (both `cancelArmyMove`, FR-230); disband ordered: its
   * "Cancel disband" (`cancelDisband`, review F4).
   */
  cancel?: ArmyControl & { label: "Cancel march" | "Cancel attack" | "Cancel disband" | "Cancel deployment" | "Cancel landing" };
  /**
   * FR-712: "Upgrade to Rifle Infantry ($3,000, 2 armaments)" (`setUpgrade`) when a technology of ours unlocks a newer type
   * of its category, or "Cancel upgrade to Rifle Infantry" once ordered; absent otherwise and for militia (free, FR-711).
   */
  upgrade?: ArmyControl & { label: string };
  /** FR-713: its medals (1 to 4), shown as "2 medals" beside its name; absent with none. */
  medals?: number;
}

/**
 * FR-715: one of our Generals on the Army screen of a province: "1st General commands here", or, when he is elsewhere,
 * "Bring the 1st General here (now in Testland North-East)" (`moveGeneral`).
 */
export interface GeneralRowView {
  id: string;
  name: string;
  text: string;
  bring?: ArmyControl & { label: string };
}

/**
 * FR-420: "Cancel attack on Arvelia", one per planned attack out of the province: one `cancelArmyMove` a regiment of that
 * attack, sent together; refused (with the first refusal) when any of them would be.
 */
export interface AttackCancelView {
  toProvinceId: string;
  label: string;
  orders: Order[];
  refusal?: string;
}

export interface ArmyView {
  provinceName: string;
  /** "Army in Testland South-West": the dialog's name. */
  title: string;
  forceSize: number;
  /** "Upkeep here: $100 a turn" (FR-266): the regiments in this province, $0 for militia only. */
  upkeepHere: string;
  /** "Army upkeep at End Turn: $100 for all provinces" (FR-261, FR-266): the whole army's. */
  upkeep: string;
  /** FR-265: "Arms: armaments per regiment; ...", under the table and the Arms column head's description. */
  armsLegend: string;
  /** FR-267: the army here is militia only, so no regiment can ever march or be disbanded: no controls, one line why. */
  militiaOnly: boolean;
  /** FR-261: the cash End Turn will find is below the upkeep (`upkeepWarningText`); absent otherwise. */
  upkeepWarning?: string;
  /** The regiments that may march first, then the militia, each group by id (the army's order). */
  rows: RegimentRowView[];
  /** FR-420: one whole-attack cancel per province attacked from here, in the order of the rows. */
  attackCancels: AttackCancelView[];
  /**
   * "March to": the bordering provinces of ours, in state order, then the bordering provinces of other countries as
   * "Attack Arvelia" (FR-230), at war or not: the Attack screen says when no attack can be ordered yet.
   */
  targets: ArmyTarget[];
  /** FR-715: our Generals, the ones here first; empty when we have none. */
  generals: GeneralRowView[];
}

/** One entry of "March to": a march into a province of ours, or an attack on another country's (FR-230). */
export interface ArmyTarget {
  id: string;
  name: string;
  /** FR-773: on foot, by rail or by sea into a province of ours, or an attack. */
  kind: "march" | "rail" | "sea" | "attack";
  /** The option's text: "Testland North-East", "Testland South-East (by rail)", "Attack Arvelia". */
  text: string;
}

const provinceName = (state: GameState, provinceId: string) => provinceById(state, provinceId)?.name ?? provinceId;

/** FR-265: what the Arms column holds (FR-199 ARMS, FR-202 upkeep, FR-204 force size). */
export const ARMS_LEGEND = `Arms: armaments per regiment; each costs ${money(UPKEEP_PER_ARMS)} a turn and counts toward force size`;

/** FR-645: the Garrison Book's line under the roster, so Force Size 0 above militia reads as intended (FR-204). */
export const FORCE_SIZE_NOTE = "Force Size adds up the armaments of our regiments here. Militia carry none, so they add 0.";

export function armyRoster(state: GameState, nationId: string, provinceId: string) {
  const army = armyAt(state, nationId, provinceId);
  const regiments = army ? [...army.regiments.filter((r) => !isMilitia(r.type)), ...army.regiments.filter((r) => isMilitia(r.type))] : [];
  const rows = regiments.map((r): RegimentRowView => {
    const def = REGIMENTS[r.type];
    const status = regimentStatus(state, r.id);
    const intent = pendingArmyIntent(state, r.id);
    const via = intent?.kind === "army-move" || intent?.kind === "attack" ? intent.via : undefined;
    const ordered = state.nations.find((n) => n.id === nationId)?.upgrading?.[r.id];
    const target = ordered ?? (isMilitia(r.type) ? undefined : upgradeOf(r.type, state.nations.find((n) => n.id === nationId)?.technologies));
    const upgrade = target && {
      ...control(state, { kind: "setUpgrade", nationId, regimentId: r.id, upgrade: !ordered }),
      label: ordered
        ? `Cancel upgrade to ${REGIMENTS[target].name}`
        : `Upgrade to ${REGIMENTS[target].name} (${money(REGIMENTS[target].cash)}, ${REGIMENTS[target].stats.armamentsCost} armaments${
            REGIMENTS[target].fuel ? `, ${REGIMENTS[target].fuel} fuel` : "" // FR-864
          })`,
    };
    const base = { id: r.id, name: r.name, type: r.type, category: CATEGORY_TEXT[def.category], arms: def.stats.armamentsCost, health: r.health,
      ...(upgrade && { upgrade }), ...(r.medals && { medals: r.medals }) };
    switch (status?.kind) {
      case "available":
        return { ...base, status: "Available", selectable: true, tab: "active" };
      case "guarding":
        return { ...base, status: "On guard", selectable: false, tab: "defend", guard: true };
      case "marching":
        return {
          ...base,
          status: `${via === "rail" ? "Deploying by rail" : via === "sea" ? "Reinforcing by sea" : "Marching"} to ${provinceName(state, status.toProvinceId)}`,
          selectable: false,
          tab: "active",
          cancel: { ...control(state, { kind: "cancelArmyMove", nationId, regimentIds: [r.id] }), label: via ? "Cancel deployment" : "Cancel march" },
        };
      case "attacking":
        return {
          ...base,
          status: `${via === "sea" ? "Landing at" : "Attacking"} ${provinceName(state, status.toProvinceId)}`,
          selectable: false,
          tab: "active",
          cancel: { ...control(state, { kind: "cancelArmyMove", nationId, regimentIds: [r.id] }), label: via === "sea" ? "Cancel landing" : "Cancel attack" },
        };
      case "disband-ordered":
        return {
          ...base,
          status: "Disband ordered",
          selectable: false,
          tab: "active",
          cancel: { ...control(state, { kind: "cancelDisband", nationId, regimentIds: [r.id] }), label: "Cancel disband" },
        };
      default:
        return { ...base, status: "Defending", selectable: false, tab: "defend" };
    }
  });
  return { rows, forceSize: army ? forceSize(army) : 0 };
}

export function armyView(state: GameState, nationId: string, provinceId: string): ArmyView {
  const roster = armyRoster(state, nationId, provinceId);
  const attacks = new Map<string, string[]>();
  for (const r of roster.rows) {
    const status = regimentStatus(state, r.id);
    if (status?.kind === "attacking") attacks.set(status.toProvinceId, [...(attacks.get(status.toProvinceId) ?? []), r.id]);
  }
  const attackCancels = [...attacks].map(([toProvinceId, ids]): AttackCancelView => {
    const controls = ids.map((id) => control(state, { kind: "cancelArmyMove", nationId, regimentIds: [id] }));
    const refusal = controls.find((c) => c.refusal)?.refusal;
    return { toProvinceId, label: `Cancel attack on ${provinceName(state, toProvinceId)}`, orders: controls.map((c) => c.order), ...(refusal ? { refusal } : {}) };
  });
  const name = provinceName(state, provinceId);
  const forecast = upkeepForecast(state, nationId);
  const warning = upkeepWarningText(forecast);
  return {
    provinceName: name,
    title: `Army in ${name}`,
    ...roster,
    upkeepHere: `Upkeep here: ${money(upkeepIn(state, nationId, provinceId))} a turn`,
    upkeep: `${upkeepDueText(forecast)} for all provinces`,
    armsLegend: ARMS_LEGEND,
    militiaOnly: roster.rows.length > 0 && roster.rows.every((r) => isMilitia(r.type)),
    ...(warning ? { upkeepWarning: warning } : {}),
    attackCancels,
    generals: generalRows(state, nationId, provinceId),
    targets: [
      ...marchTargets(state, nationId, provinceId).map((p): ArmyTarget => ({ id: p.id, name: p.name, kind: "march", text: p.name })),
      ...farTargets(state, nationId, provinceId).map((p): ArmyTarget => ({ ...p, text: `${p.name} (by ${p.kind})` })),
      ...warTargets(state, nationId, provinceId).map((p): ArmyTarget => ({ id: p.id, name: p.name, kind: "attack", text: `Attack ${p.name}` })),
    ],
  };
}

/** FR-715: our Generals for the Army screen of `provinceId`, the ones commanding here first, each group in award order. */
export function generalRows(state: GameState, nationId: string, provinceId: string): GeneralRowView[] {
  const generals = state.nations.find((n) => n.id === nationId)?.generals ?? [];
  const here = generals.filter((g) => g.provinceId === provinceId);
  const away = generals.filter((g) => g.provinceId !== provinceId);
  return [
    ...here.map((g): GeneralRowView => ({ id: g.id, name: g.name, text: `${g.name} commands here: our regiments fight with one more medal.` })),
    ...away.map((g): GeneralRowView => ({
      id: g.id,
      name: g.name,
      text: `${g.name} is in ${provinceName(state, g.provinceId)}.`,
      bring: { ...control(state, { kind: "moveGeneral", nationId, generalId: g.id, provinceId }), label: `Bring the ${g.name} here` },
    })),
  ];
}

/**
 * "March": the ticked regiments to the chosen province (`moveArmy`). Game over first, then no regiment that can be
 * ticked, then nowhere to go, then nothing ticked.
 */
export function marchControl(state: GameState, nationId: string, fromProvinceId: string, regimentIds: readonly string[], toProvinceId: string | undefined): ArmyControl {
  const order: Order = { kind: "moveArmy", nationId, fromProvinceId, regimentIds: [...regimentIds], toProvinceId: toProvinceId ?? "" };
  const result = validateOrder(state, order);
  if (result.ok) return { order };
  if (result.reason !== "game-over") {
    const none = noneToTick(state, nationId, fromProvinceId);
    if (none) return { order, refusal: none };
    if (!toProvinceId) return { order, refusal: ARMY_REASON.noTarget };
    if (regimentIds.length === 0) return { order, refusal: ARMY_REASON.tickToMarch };
  }
  return { order, refusal: refusalSentence(result.reason) };
}

/**
 * "Attack…" beside "March to" (FR-230): opens the Attack screen for the ticked regiments. Not refused for want of a war:
 * the Attack screen says so and offers no Attack. Game over first, then no regiment that can be ticked, then nothing ticked.
 */
export function attackScreenControl(state: GameState, nationId: string, fromProvinceId: string, regimentIds: readonly string[], toProvinceId: string): ArmyControl {
  const order: Order = { kind: "moveArmy", nationId, fromProvinceId, regimentIds: [...regimentIds], toProvinceId };
  if (isGameOver(state)) return { order, refusal: refusalSentence("game-over") };
  const none = noneToTick(state, nationId, fromProvinceId);
  if (none) return { order, refusal: none };
  if (regimentIds.length === 0) return { order, refusal: ARMY_REASON.tickToAttack };
  return { order };
}

/** "Disband": the ticked regiments (`disbandRegiments`). Game over first, then no regiment that can be ticked, then nothing ticked. */
export function disbandControl(state: GameState, nationId: string, provinceId: string, regimentIds: readonly string[]): ArmyControl {
  const order: Order = { kind: "disbandRegiments", nationId, provinceId, regimentIds: [...regimentIds], atOnce: true };
  const result = validateOrder(state, order);
  if (result.ok) return { order };
  if (result.reason !== "game-over") {
    const none = noneToTick(state, nationId, provinceId);
    if (none) return { order, refusal: none };
    if (regimentIds.length === 0) return { order, refusal: ARMY_REASON.tickToDisband };
  }
  return { order, refusal: refusalSentence(result.reason) };
}

/**
 * FR-718: "Set to defend" (the ticked Active regiments) or "Make active" (the ticked guards): one `setStance` for all of
 * them. Game over first, then nothing ticked.
 */
export function stanceControl(state: GameState, nationId: string, provinceId: string, regimentIds: readonly string[], stance: "active" | "defend"): ArmyControl {
  const order: Order = { kind: "setStance", nationId, provinceId, regimentIds: [...regimentIds], stance };
  const result = validateOrder(state, order);
  if (result.ok) return { order };
  if (result.reason !== "game-over" && regimentIds.length === 0) return { order, refusal: stance === "defend" ? ARMY_REASON.tickToDefend : ARMY_REASON.tickToActivate };
  return { order, refusal: refusalSentence(result.reason) };
}

/** FR-718: the regiments of ours in the province that are free and active (not on guard, no order this turn), in the army's order. */
export function activeGroupIds(state: GameState, nationId: string, provinceId: string): string[] {
  return (armyAt(state, nationId, provinceId)?.regiments ?? []).filter((r) => regimentStatus(state, r.id)?.kind === "available").map((r) => r.id);
}

/** FR-719: an army group "Next army" selects: its province, the seat tile it is drawn on and its free active regiments. */
export interface ArmyGroup {
  provinceId: string;
  provinceName: string;
  seatTileId: string;
  regimentIds: string[];
}

/**
 * FR-719: the next province, in the state's province order after `afterProvinceId` (from the first without one, wrapping
 * round), that holds free active regiments of ours; undefined when none does.
 */
export function nextArmyGroup(state: GameState, nationId: string, afterProvinceId?: string): ArmyGroup | undefined {
  const groups = state.provinces.flatMap((p): ArmyGroup[] => {
    const ids = activeGroupIds(state, nationId, p.id);
    return ids.length > 0 ? [{ provinceId: p.id, provinceName: p.name, seatTileId: p.seatTileId, regimentIds: ids }] : [];
  });
  if (groups.length === 0) return undefined;
  const at = afterProvinceId ? state.provinces.findIndex((p) => p.id === afterProvinceId) : -1;
  const order = (id: string) => state.provinces.findIndex((p) => p.id === id);
  return groups.find((g) => order(g.provinceId) > at) ?? groups[0];
}

/** FR-719: the map's line once "Next army" selected a group: "Testland South-West: 3 regiments selected. Click where to send them." */
export const groupSelectedText = (group: ArmyGroup): string =>
  `${group.provinceName}: ${count(group.regimentIds.length, "regiment")} selected. Click where to send them; Next unit for the next, Escape to drop them.`;

/** FR-719: no free active regiment of ours anywhere. */
export const NO_ARMY_TEXT = "Every active regiment of ours has its orders this turn.";

/** "Disband 2nd Regulars and 1st Artillery? They leave at once; no money, armaments or workers come back." (FR-207, FR-1662) */
export const disbandQuestion = (names: readonly string[]): string =>
  `Disband ${namesText(names)}? They leave at once; no money, armaments or workers come back.`;

/** FR-1218 (J12, OC-34): one category's line on the Active tab: how many of its tickable regiments are ticked. */
export interface CategoryCount {
  category: string;
  ticked: number;
  total: number;
}

type CategoryRow = Pick<RegimentRowView, "id" | "category" | "selectable">;

/** FR-1218: the categories of the regiments that may be ticked, in the order they first come in the list. */
export function categoryCounts(rows: readonly CategoryRow[], ticked: readonly string[]): CategoryCount[] {
  const counts = new Map<string, CategoryCount>();
  for (const row of rows) {
    if (!row.selectable) continue;
    const line = counts.get(row.category) ?? { category: row.category, ticked: 0, total: 0 };
    counts.set(row.category, { ...line, total: line.total + 1, ticked: line.ticked + (ticked.includes(row.id) ? 1 : 0) });
  }
  return [...counts.values()];
}

/**
 * FR-1218: the ticks after one step of a category's arrows: +1 ticks its first unticked regiment in the list's order,
 * -1 unticks its last ticked one; at either end the ticks stay as they are.
 */
export function stepCategory(rows: readonly CategoryRow[], ticked: readonly string[], category: string, step: 1 | -1): string[] {
  const ofCategory = rows.filter((r) => r.selectable && r.category === category);
  if (step === 1) {
    const next = ofCategory.find((r) => !ticked.includes(r.id));
    return next ? [...ticked, next.id] : [...ticked];
  }
  const last = [...ofCategory].reverse().find((r) => ticked.includes(r.id));
  return last ? ticked.filter((id) => id !== last.id) : [...ticked];
}

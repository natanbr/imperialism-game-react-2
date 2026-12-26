// FR-1055 to FR-1059, FR-1061 (roadmap G3 to G6): the data of the one unit grid the Armoury, the University, the Trade School
// and the Shipyard share: per item its picture, stats, cost inputs as "need (left)", price, the count ordered this turn and the Orders its
// "+" and "−" send. No React, no store: `UnitGrid.tsx` renders it and submits the Orders; the engine judges them.
import { MIGRANT_COST, LABOUR_PER_WORKER, TRAINED_TO, TRAINING_COST } from "@/definisions/ResourceConversions";
import { shipCost, shipTechnology, SHIPS, SHIP_TYPES, WARSHIPS, WARSHIP_TYPES, type MerchantShipType, type ShipMaterial, type WarshipType } from "@/definisions/ships";
import { technologyById } from "@/definisions/technologies";
import { UNIVERSITY_FEES, UNIVERSITY_PAPER_COST, type UniversityCivilian } from "@/definisions/universityFees";
import { freeWorkersOf, migrantCap, validateOrder, type Order, type ValidationResult } from "@/engine";
import { buyingPower } from "@/engine/credit/account";
import { healthyWorkers } from "@/engine/industry/labour";
import { refinesOil } from "@/engine/industry/productionPlan";
import { owns } from "@/engine/orders/queries";
import type { GameState } from "@/types/GameState";
import type { WorkerGrade } from "@/types/Industry";
import type { Nation } from "@/types/Nation";
import { GoodsType, MaterialType, ResourceType, type WarehouseCommodities } from "@/types/Resource";
import { WorkerType } from "@/types/Workers";
import { civilianArt, goodsArt, gradeArt, LABOUR_ART, regimentArt, shipArt } from "../art/inkArt";
import { workerShortText, type ArmouryCardView, type ArmouryInput } from "../army/armouryView";
import { labourOf } from "@/engine/industry/productionPlan";
import { commodityName, fundsNeededText, money, REFUSAL_TEXT } from "../gameText";

/** FR-1056: one cost input, shown once as "need (left)"; short when what is left cannot pay one more. */
export interface UnitInput {
  key: string;
  /** "Untrained worker", "Armaments", "Paper" */
  label: string;
  picture: string;
  need: number;
  /** What is left after this turn's orders. */
  left: number;
}

export interface UnitStat {
  label: string;
  value: string;
  /** Shown but not used by the game yet (FR-647: a regiment's Move and Range). */
  muted?: boolean;
}

/** One button's Order: absent when the engine would refuse it, with the reason for "+". */
export interface UnitAction {
  /** The button's accessible name: "Recruit one more Regulars", "Train an untrained worker". */
  label: string;
  order?: Order;
  /** Why the order would be refused, in words (the tooltip and description). */
  refusal?: string;
}

export interface UnitGridItem {
  key: string;
  name: string;
  picture: string;
  /** Under the name: the regiment's category, "Civilian", "From an untrained worker". */
  subtitle: string;
  stats: UnitStat[];
  /** The note under the stats: "Move and Range are not used in battle yet." */
  statsNote?: string;
  /** A sentence of what it does. */
  description?: string;
  inputs: UnitInput[];
  /** The cash one costs; absent for a migrant. */
  price?: number;
  /** Less buying power than the price. */
  priceShort?: boolean;
  /** Ordered this turn. */
  ordered: number;
  /** "Training" (or "Arriving" for migrants): the label of the ordered count beside the price. */
  orderedLabel: string;
  /** Lines under the price: "Horses: +1 a turn". */
  notes: string[];
  /** "recruit" or "train": the refusal line's verb. */
  verb: string;
  more: UnitAction;
  less: UnitAction;
}

export interface UnitGridView {
  /** The tiles' list name: "Regiments", "Civilians", "Workers". */
  label: string;
  items: UnitGridItem[];
  /** FR-1209: the tiles in labelled groups (the Shipyard's Cargo ships and Warships), by item key; one list without. */
  groups?: { label: string; keys: string[] }[];
}

const sentence = (words: string) => `${words.charAt(0).toUpperCase()}${words.slice(1)}`;
const NONE_ORDERED = "None ordered this turn";

// --- the Armoury (FR-1057) -------------------------------------------------------------------

const armouryPicture = (input: ArmouryInput): string => {
  switch (input.key) {
    case "worker":
      return gradeArt(input.grade ?? "untrained");
    case "labour":
      return LABOUR_ART;
    case "armaments":
      return goodsArt(GoodsType.Armaments);
    case "horses":
      return goodsArt(ResourceType.Horses);
    case "fuel":
      return goodsArt(MaterialType.Fuel);
  }
};

/** FR-1057: the Armoury's regiments (FR-212's view) as unit grid items; "+" and "−" send `setRecruitment` one up or down, each disabled with the engine's reason when refused. */
export function armouryGrid(cards: readonly ArmouryCardView[], nationId: string): UnitGridView {
  return {
    label: "Regiments",
    items: cards.map((card) => ({
      key: card.type,
      name: card.name,
      picture: regimentArt(card.type),
      subtitle: card.category,
      stats: [
        { label: "Firepower", value: `${card.firepower}` },
        { label: "Move", value: `${card.move}`, muted: true },
        { label: "Range", value: `${card.range}`, muted: true },
        { label: "Entrench", value: card.entrench ? "Yes" : "No" },
      ],
      statsNote: "Move and Range are not used in battle yet.",
      inputs: card.inputs.map((input) => ({ key: input.key, label: input.label, picture: armouryPicture(input), need: input.need, left: input.left })),
      price: card.price,
      priceShort: card.priceShort,
      ordered: card.count,
      orderedLabel: "Training",
      notes: card.horseSupply !== undefined ? [`Horses: +${card.horseSupply} a turn`] : [],
      verb: "recruit",
      more: {
        label: `Recruit one more ${card.name}`,
        ...(card.moreRefusal
          ? { refusal: card.moreRefusal }
          : { order: { kind: "setRecruitment", nationId, regiment: card.type, count: card.count + 1 } }),
      },
      less: {
        label: `Recruit one less ${card.name}`,
        ...(card.count === 0
          ? { refusal: NONE_ORDERED }
          : card.lessRefusal
            ? { refusal: card.lessRefusal }
            : { order: { kind: "setRecruitment", nationId, regiment: card.type, count: card.count - 1 } }),
      },
    })),
  };
}

// --- the University (FR-1058) ----------------------------------------------------------------

/** What each civilian does and where (rules 03 section 1); new civilians appear at the capital next turn. */
const CIVILIAN_TEXT: Record<UniversityCivilian, { worksOn: string; does: string }> = {
  [WorkerType.Prospector]: { worksOn: "Hills, mountains", does: "Searches a hill or mountain for coal, iron ore, gold and gems; after Oil Drilling, swamp, desert and tundra for oil. Also in a Minor Nation where we have an embassy." },
  [WorkerType.Miner]: { worksOn: "Hills, mountains", does: "Opens a mine where a Prospector found minerals and raises it to levels 2 and 3." },
  [WorkerType.Engineer]: { worksOn: "Own land", does: "Builds rail, depots, ports and forts in your own land." },
  [WorkerType.Farmer]: { worksOn: "Farmland", does: "Raises grain farms, orchards and cotton plantations." },
  [WorkerType.Rancher]: { worksOn: "Range, hills", does: "Raises livestock on open range and wool on fertile hills." },
  [WorkerType.Forester]: { worksOn: "Forest", does: "Raises the timber of hardwood forests." },
  [WorkerType.Driller]: { worksOn: "Oil land", does: "Builds derricks where a Prospector found oil and raises them." },
};

/** FR-683, FR-1058: the University's "+" refusal in words. */
export function universityRefusal(result: Extract<ValidationResult, { ok: false }>, nation: Nation, fee: number, oil = false): string {
  if (result.reason === "no-expert") return workerShortText(nation, "expert", oil); // FR-1084
  const paper = nation.warehouse[MaterialType.Paper] ?? 0;
  if (result.reason === "insufficient-resources") return `Needs ${UNIVERSITY_PAPER_COST} paper (${paper})`;
  if ("cost" in result) return fundsNeededText(result.cost, result.buyingPower);
  if (result.reason === "insufficient-funds") return `Needs ${money(fee)} (${money(nation.treasury)})`;
  if (result.reason === "missing-technology") return `Needs ${technologyById(result.techId)!.name}`;
  return REFUSAL_TEXT[result.reason];
}

/** FR-683: the civilians the University trains: the Driller only with Oil Drilling, or one already ordered. */
export const universityCivilians = (game: GameState, nation: Nation): UniversityCivilian[] =>
  (Object.keys(UNIVERSITY_FEES) as UniversityCivilian[]).filter(
    (type) => type !== WorkerType.Driller || owns(game, nation.id, "oilDrilling") || (nation.university?.[type] ?? 0) > 0
  );

/** FR-1058: one tile per civilian; "+" and "−" send `setUniversity` one up or down. */
export function universityGrid(game: GameState, nation: Nation): UnitGridView {
  const paper = nation.warehouse[MaterialType.Paper] ?? 0;
  const experts = freeWorkersOf(nation, "expert", refinesOil(game));
  const freeLabour = Math.max(0, labourOf(nation, refinesOil(game)).free);
  const cash = buyingPower(nation);
  return {
    label: "Civilians",
    items: universityCivilians(game, nation).map((type): UnitGridItem => {
      const name = sentence(type);
      const fee = UNIVERSITY_FEES[type];
      const count = nation.university?.[type] ?? 0;
      const order = (n: number): Order => ({ kind: "setUniversity", civilianType: type, nationId: nation.id, count: n });
      const result = validateOrder(game, order(count + 1));
      return {
        key: type,
        name,
        picture: civilianArt(type),
        subtitle: "Civilian",
        stats: [
          { label: "Works on", value: CIVILIAN_TEXT[type].worksOn },
          { label: "Appears", value: "Next turn" },
        ],
        description: CIVILIAN_TEXT[type].does,
        inputs: [
          { key: "paper", label: "Paper", picture: goodsArt(MaterialType.Paper), need: UNIVERSITY_PAPER_COST, left: paper },
          { key: "worker", label: "Expert worker", picture: gradeArt("expert"), need: 1, left: experts },
          // FR-1085: the expert's labour must be free too
          { key: "labour", label: "Labour", picture: LABOUR_ART, need: LABOUR_PER_WORKER.expert, left: freeLabour },
        ],
        price: fee,
        priceShort: cash < fee,
        ordered: count,
        orderedLabel: "Training",
        notes: [],
        verb: "train",
        more: { label: `Train one more ${name}`, ...(result.ok ? { order: order(count + 1) } : { refusal: universityRefusal(result, nation, fee, refinesOil(game)) }) },
        less: { label: `Train one less ${name}`, ...(count > 0 ? { order: order(count - 1) } : { refusal: NONE_ORDERED }) },
      };
    }),
  };
}

// --- the Trade School (FR-1059) --------------------------------------------------------------

const TRAINING = [
  { from: "untrained", article: "an untrained", name: "Trained worker", does: "Trains one untrained worker this turn; from next turn it works as a trained worker, whom several regiments need." },
  { from: "trained", article: "a trained", name: "Expert worker", does: "Trains one trained worker this turn; from next turn it works as an expert, whom the University's civilians need." },
] as const;

const workerLabel = (grade: WorkerGrade) => `${sentence(grade)} worker`;
const labourText = (grade: WorkerGrade) => `${LABOUR_PER_WORKER[grade]} a turn`;

function trainingRefusal(result: Extract<ValidationResult, { ok: false }>, from: "untrained" | "trained", nation: Nation, oil: boolean): string {
  switch (result.reason) {
    case "invalid-amount":
      // FR-1084: say why the HUD's count has none to train (sick or already training)
      return `${workerShortText(nation, from, oil)} to train`;
    case "insufficient-funds":
      return "cost" in result ? fundsNeededText(result.cost, result.buyingPower) : "Not enough money";
    case "insufficient-resources":
      return "Not enough paper";
    case "insufficient-labour":
      // FR-1084: rules 05 section 4, at least 1 labour free to start, in the HUD's terms
      return `Training needs 1 free labour; ${Math.max(0, labourOf(nation, oil).free)} free`;
    default:
      return sentence(REFUSAL_TEXT[result.reason]);
  }
}

/** FR-1059: training (FR-047) and a migrant (FR-572) as three tiles; "+" and "−" send delta 1 and -1. */
export function tradeSchoolGrid(game: GameState, nation: Nation): UnitGridView {
  const nationId = nation.id;
  const stock = nation.warehouse as Partial<Record<WarehouseCommodities, number>>;
  const paper = stock[MaterialType.Paper] ?? 0;
  const cash = buyingPower(nation);
  const { training, recruits } = nation.industry;
  const freeLabour = Math.max(0, labourOf(nation, refinesOil(game)).free);
  const trainingItems = TRAINING.map(({ from, article, name, does }): UnitGridItem => {
    const to = TRAINED_TO[from];
    const cost = TRAINING_COST[from];
    const more: Order = { kind: "trainWorkers", nationId, from, delta: 1 };
    const result = validateOrder(game, more);
    return {
      key: to,
      name,
      picture: gradeArt(to),
      subtitle: `From ${article} worker`,
      stats: [
        { label: "Labour", value: labourText(to) },
        { label: "Ready", value: "Next turn" },
      ],
      description: does,
      inputs: [
        { key: "worker", label: workerLabel(from), picture: gradeArt(from), need: 1, left: healthyWorkers(nation.industry, from) },
        { key: "paper", label: "Paper", picture: goodsArt(MaterialType.Paper), need: cost.paper, left: paper },
        // FR-1085: rules 05 section 4, 1 labour free to start training
        { key: "labour", label: "Labour", picture: LABOUR_ART, need: 1, left: freeLabour },
      ],
      price: cost.cash,
      priceShort: cash < cost.cash,
      ordered: training[from],
      orderedLabel: "Training",
      notes: [],
      verb: "train",
      more: { label: `Train ${article} worker`, ...(result.ok ? { order: more } : { refusal: trainingRefusal(result, from, nation, refinesOil(game)) }) },
      less: {
        label: `Cancel ${article} trainee`,
        ...(training[from] > 0 ? { order: { kind: "trainWorkers", nationId, from, delta: -1 } } : { refusal: NONE_ORDERED }),
      },
    };
  });
  const cap = migrantCap(game, nationId);
  const goods = Object.entries(MIGRANT_COST) as [WarehouseCommodities, number][];
  const recruit: Order = { kind: "recruitWorkers", nationId, delta: 1 };
  const result = validateOrder(game, recruit);
  const migrantRefusal = (r: Extract<ValidationResult, { ok: false }>) =>
    r.reason === "limit-reached"
      ? `No more migrants this turn (${recruits} of ${cap})`
      : r.reason === "insufficient-resources"
        ? `Needs ${goods
            .filter(([key, n]) => (stock[key] ?? 0) < n)
            .map(([key, n]) => `${n} ${commodityName(key).toLowerCase()}`)
            .join(", ")}`
        : sentence(REFUSAL_TEXT[r.reason]);
  const migrant: UnitGridItem = {
    key: "migrant",
    name: "Migrant",
    picture: gradeArt("untrained"),
    subtitle: "A new untrained worker",
    stats: [
      { label: "Labour", value: labourText("untrained") },
      { label: "This turn", value: `${recruits} of ${cap} migrants` },
    ],
    description: "Brings a migrant to the capital, paid in goods; from next turn it works as an untrained worker.",
    inputs: goods.map(([key, n]) => ({ key, label: commodityName(key), picture: goodsArt(key), need: n, left: stock[key] ?? 0 })),
    ordered: recruits,
    orderedLabel: "Arriving",
    notes: [],
    verb: "recruit",
    more: { label: "Recruit a migrant", ...(result.ok ? { order: recruit } : { refusal: migrantRefusal(result) }) },
    less: { label: "Cancel a migrant", ...(recruits > 0 ? { order: { kind: "recruitWorkers", nationId, delta: -1 } } : { refusal: NONE_ORDERED }) },
  };
  return { label: "Workers", items: [...trainingItems, migrant] };
}

// --- the Shipyard (FR-1061) ------------------------------------------------------------------

/** A warship's class (rules 08 section 6): fast ships escort, intercept and blockade; battleships rule a sea zone. */
const WARSHIP_CLASS: Record<WarshipType, "fast" | "battle"> = {
  frigate: "fast", shipOfTheLine: "battle", raider: "fast", ironclad: "battle", armouredCruiser: "fast", advancedIronclad: "battle",
  battleCruiser: "fast", dreadnought: "battle",
};

const FAST_TEXT = "A fast ship: it escorts, intercepts enemy merchants and blockades ports.";
const BATTLE_TEXT = "A battleship: slower, but it carries the heaviest guns and the thickest hull.";
const WARSHIP_TEXT: Record<WarshipType, string> = {
  frigate: FAST_TEXT,
  shipOfTheLine: BATTLE_TEXT,
  raider: "A fast steamship: it escorts, intercepts enemy merchants and blockades ports, outrunning every sailing ship.",
  ironclad: "An armoured steam battleship: its iron plates turn most shot that sailing ships fire.",
  armouredCruiser: "A fast armoured steamship: it escorts, intercepts enemy merchants and blockades ports.",
  advancedIronclad: "A steel-armoured battleship with long-range guns.",
  battleCruiser: "The fastest heavy ship: battleship guns on a cruiser's hull, for escort, interception and blockade.",
  dreadnought: "The all-big-gun battleship: the heaviest guns and the thickest armour afloat.",
};

/** FR-1175, FR-1177: each material's word, in the Shipyard's order (armaments, lumber, fabric, steel, coal). */
const SHIP_MATERIAL_NAMES: Record<ShipMaterial, string> = {
  armaments: "armaments", lumber: "lumber", fabric: "fabric", steel: "steel", coal: "coal",
};

/** FR-1061: a refused `setShipyard` in words: the materials short ("Needs 4 lumber (3 on hand)"), the invention, the berth. */
function shipyardRefusal(result: Extract<ValidationResult, { ok: false }>, missing: string[]): string {
  if (result.reason === "insufficient-resources" && missing.length > 0) return `Needs ${missing.join(", ")}`;
  if (result.reason === "missing-technology") return `Needs ${technologyById(result.techId)!.name}`;
  if (result.reason === "invalid-site") return "No home berth: the capital has no coast";
  return sentence(REFUSAL_TEXT[result.reason]);
}

/**
 * FR-1061 (roadmap G3, the original Shipyard): one tile per ship the Shipyard builds: the merchant ships (the Clipper only
 * with Streamlined Hulls, or one ordered), then the warships where the world has provinces (as the old panel). Ships cost
 * materials only, taken from the warehouse when ordered, so "left" is the warehouse. "+" and "−" send `setShipyard` one
 * up or down, each checked with `validateOrder`.
 */
export function shipyardGrid(game: GameState, nation: Nation): UnitGridView {
  const stock = nation.warehouse as Partial<Record<WarehouseCommodities, number>>;
  const have = (key: WarehouseCommodities) => stock[key] ?? 0;
  const item = (
    ship: MerchantShipType | WarshipType,
    name: string,
    count: number,
    cost: { key: WarehouseCommodities; label: string; name: string; need: number }[],
    rest: Pick<UnitGridItem, "subtitle" | "stats" | "description">
  ): UnitGridItem => {
    const order = (n: number): Order => ({ kind: "setShipyard", nationId: nation.id, ship, count: n });
    const missing = cost.filter((c) => have(c.key) < c.need).map((c) => `${c.need} ${c.name} (${have(c.key)} on hand)`);
    const action = (n: number, label: string, zero?: string): UnitAction => {
      if (zero) return { label, refusal: zero };
      const result = validateOrder(game, order(n));
      return { label, ...(result.ok ? { order: order(n) } : { refusal: shipyardRefusal(result, missing) }) };
    };
    return {
      key: ship,
      name,
      picture: shipArt(ship),
      ...rest,
      inputs: cost.map((c) => ({ key: c.key, label: c.label, picture: goodsArt(c.key), need: c.need, left: have(c.key) })),
      ordered: count,
      orderedLabel: "Building",
      notes: [],
      verb: "build",
      more: action(count + 1, `Build one more ${name}`),
      less: action(count - 1, `Build one less ${name}`, count === 0 ? NONE_ORDERED : undefined),
    };
  };
  /** FR-1177: only the materials the ship needs. */
  const materials = (ship: MerchantShipType | WarshipType) =>
    Object.entries(shipCost(ship)).map(([key, need]) => {
      const name = SHIP_MATERIAL_NAMES[key as ShipMaterial];
      return { key: key as ShipMaterial, label: sentence(name), name, need: need! };
    });
  const offered = (ship: MerchantShipType | WarshipType, count: number) => {
    const technology = shipTechnology(ship);
    return !technology || owns(game, nation.id, technology) || count > 0;
  };

  const merchants = SHIP_TYPES.flatMap((ship) => {
    const def = SHIPS[ship];
    const count = nation.merchantMarine.pendingShips?.[ship] ?? 0;
    if (!offered(ship, count)) return [];
    return [
      item(ship, def.name, count, materials(ship), {
        subtitle: "Merchant ship",
        stats: [
          { label: "Cargo", value: `${def.holds} holds` },
          { label: "Firepower", value: "0" },
          { label: "Ready", value: "Next turn" },
        ],
        description: `Adds ${def.holds} cargo holds to the merchant marine, carrying goods overseas from next turn. It carries no guns.`,
      }),
    ];
  });
  const warships =
    game.provinces.length === 0
      ? []
      : WARSHIP_TYPES.flatMap((ship) => {
          const def = WARSHIPS[ship];
          const count = nation.pendingWarships?.[ship] ?? 0;
          if (!offered(ship, count)) return [];
          return [item(
            ship,
            def.name,
            count,
            materials(ship),
            {
              subtitle: `Warship, ${WARSHIP_CLASS[ship]}`,
              stats: [
                { label: "Firepower", value: `${def.firepower}` },
                { label: "Range", value: `${def.range}` },
                { label: "Armour", value: `${def.armour}` },
                { label: "Hull", value: `${def.hull}` },
                { label: "Speed", value: `${def.battleMove}` },
                { label: "Sea speed", value: `${def.speed} zones` },
                { label: "Landing force", value: `${def.armaments}` },
              ],
              description: `${WARSHIP_TEXT[ship]} It joins the home squadron at the capital's berth next turn; its ${def.armaments} armaments carry a landing force of size ${def.armaments}.`,
            }
          )];
        });
  // FR-1118, FR-1209: the original Shipyard keeps the cargo ships and the warships apart
  const groups = [
    { label: "Cargo ships", keys: merchants.map((m) => m.key) },
    ...(warships.length > 0 ? [{ label: "Warships", keys: warships.map((w) => w.key) }] : []),
  ];
  return { label: "Ships", items: [...merchants, ...warships], groups };
}

// The era-1 regiments (FR-199): stats from the Imp1 manual p91, costs from rules 08 sections 1 and 7.1 (Armoury
// screens [08:W20]; derived costs marked). [NEEDS CLARIFICATION] Q31: the derived costs stand until a screen shows them.
// Also the M8 rule numbers: upkeep (FR-202), start forces (FR-203), healing (FR-208), the scripted garrison (FR-213).
import type { WorkerGrade } from "../types/Industry";
import { RegimentCategory, type RegimentType, type UnitStats } from "../types/Unit";

/** How a regiment fights (M9's firing order, FR-218): Minutemen are militia but fire with the infantry. */
export type RegimentArm = "infantry" | "cavalry" | "artillery" | "engineers";

export interface RegimentDefinition {
  /** The Imp1 display name, a plural noun: "Regulars", "Light Artillery". */
  name: string;
  category: RegimentCategory;
  arm: RegimentArm;
  stats: UnitStats;
  /** The grade of the worker a recruit takes out of the workforce for good; none for militia. */
  worker?: WorkerGrade;
  horses: number;
  cash: number;
  /** FR-708, FR-860: 1 (from the start), 2 or 3; the technology that unlocks a later type (rules 08 section 1, manual p37). */
  era: 1 | 2 | 3;
  unlockedBy?: string;
  /** FR-861 (inferred, rules 08 section 7.1): the Fuel a recruit of this type, or an upgrade to it, takes; none before era 3. */
  fuel?: number;
}

const stats = (
  fpNormal: number,
  fpMelee: number,
  [range, rangeEntrenched]: [number, number?],
  [defense, defenseEntrenched]: [number, number?],
  move: number,
  armamentsCost: number
): UnitStats => ({
  fpNormal,
  fpMelee,
  range,
  ...(rangeEntrenched === undefined ? {} : { rangeEntrenched }),
  defense,
  ...(defenseEntrenched === undefined ? {} : { defenseEntrenched }),
  move,
  armamentsCost,
});

/** FR-861 (inferred): both era-3 Armoury screens show 4 Fuel; the rules assume 4 for every era-3 unit (rules 08 section 7.1). */
export const ERA3_FUEL = 4;

/** FPN / FPM / RNG / DEF (entrenched) / MVR, ARMS, worker grade, horses and cash (FR-199). */
export const REGIMENTS: Readonly<Record<RegimentType, RegimentDefinition>> = {
  minutemen: { name: "Minutemen", category: RegimentCategory.Militia, arm: "infantry", stats: stats(5, 5, [5], [4, 5], 4, 0), horses: 0, cash: 0, era: 1 },
  // Imp1 Armoury screen
  skirmishers: { name: "Skirmishers", category: RegimentCategory.LightInfantry, arm: "infantry", stats: stats(5, 5, [5], [7, 8], 6, 1), worker: "untrained", horses: 0, cash: 200, era: 1 },
  // Imp1 wiki [?]
  regulars: { name: "Regulars", category: RegimentCategory.RegularInfantry, arm: "infantry", stats: stats(10, 10, [5], [5, 6], 4, 1), worker: "untrained", horses: 0, cash: 500, era: 1 },
  // Imp1 screen, by subtraction [?]
  grenadiers: { name: "Grenadiers", category: RegimentCategory.HeavyInfantry, arm: "infantry", stats: stats(12, 12, [5], [5, 6], 4, 1), worker: "trained", horses: 0, cash: 1000, era: 1 },
  // derived from the 1998 guide, low [?]
  hussars: { name: "Hussars", category: RegimentCategory.LightCavalry, arm: "cavalry", stats: stats(7, 10, [3], [7], 11, 1), worker: "untrained", horses: 1, cash: 100, era: 1 },
  // derived, medium
  cuirassiers: { name: "Cuirassiers", category: RegimentCategory.HeavyCavalry, arm: "cavalry", stats: stats(15, 19, [3], [5], 9, 1), worker: "trained", horses: 1, cash: 500, era: 1 },
  // derived, low [?]
  lightArtillery: { name: "Light Artillery", category: RegimentCategory.LightArtillery, arm: "artillery", stats: stats(10, 3, [9, 10], [3, 4], 5, 2), worker: "trained", horses: 1, cash: 1000, era: 1 },
  // Imp1 screen
  artillery: { name: "Artillery", category: RegimentCategory.HeavyArtillery, arm: "artillery", stats: stats(16, 4, [11, 12], [2, 3], 3, 2), worker: "trained", horses: 0, cash: 1000, era: 1 },
  // derived, medium; not recruitable in v2 (Q31: Sappers dig walls, which v2 does not model)
  sappers: { name: "Sappers", category: RegimentCategory.CombatEngineers, arm: "engineers", stats: stats(0, 0, [5], [3, 4], 4, 2), worker: "expert", horses: 0, cash: 5000, era: 1 },
  // FR-708, era 2: manual p91 stats, wiki cash [08:W1]; Imp1 display names (demo strings [08:W27])
  militia: { name: "Militia", category: RegimentCategory.Militia, arm: "infantry", stats: stats(7, 7, [8], [4, 5], 4, 0), horses: 0, cash: 0, era: 2, unlockedBy: "breechLoadingRifles" },
  sharpshooters: { name: "Sharpshooters", category: RegimentCategory.LightInfantry, arm: "infantry", stats: stats(10, 10, [8], [7, 8], 6, 2), worker: "untrained", horses: 0, cash: 3000, era: 2, unlockedBy: "bessemerConverter" },
  rifleInfantry: { name: "Rifle Infantry", category: RegimentCategory.RegularInfantry, arm: "infantry", stats: stats(15, 15, [8], [7, 8], 4, 2), worker: "untrained", horses: 0, cash: 3000, era: 2, unlockedBy: "breechLoadingRifles" },
  guards: { name: "Guards", category: RegimentCategory.HeavyInfantry, arm: "infantry", stats: stats(17, 17, [8], [7, 8], 4, 2), worker: "trained", horses: 0, cash: 4000, era: 2, unlockedBy: "breechLoadingRifles" },
  scouts: { name: "Scouts", category: RegimentCategory.LightCavalry, arm: "cavalry", stats: stats(10, 13, [5], [7], 11, 2), worker: "untrained", horses: 1, cash: 2000, era: 2, unlockedBy: "bessemerConverter" },
  carbineers: { name: "Carbine Cavalry", category: RegimentCategory.HeavyCavalry, arm: "cavalry", stats: stats(20, 26, [5], [5], 9, 2), worker: "trained", horses: 1, cash: 3500, era: 2, unlockedBy: "breechLoadingRifles" },
  fieldArtillery: { name: "Field Artillery", category: RegimentCategory.LightArtillery, arm: "artillery", stats: stats(17, 5, [12, 13], [3, 4], 6, 4), worker: "trained", horses: 1, cash: 5000, era: 2, unlockedBy: "rifledArtillery" },
  siegeArtillery: { name: "Siege Artillery", category: RegimentCategory.HeavyArtillery, arm: "artillery", stats: stats(30, 8, [14, 15], [3, 4], 3, 4), worker: "trained", horses: 0, cash: 5000, era: 2, unlockedBy: "rifledArtillery" },
  // not recruitable, like the Sappers (Q31)
  combatEngineers: { name: "Combat Engineers", category: RegimentCategory.CombatEngineers, arm: "engineers", stats: stats(0, 0, [8], [4, 5], 4, 2), worker: "expert", horses: 0, cash: 7000, era: 2, unlockedBy: "bessemerConverter" },
  // FR-860, era 3: manual p91 stats; in-game display names [08:W27]. Fuel 4 each is the rules' hypothesis (FR-861, inferred).
  conscripts: { name: "Conscripts", category: RegimentCategory.Militia, arm: "infantry", stats: stats(10, 10, [10], [10, 12], 5, 0), horses: 0, cash: 0, era: 3, unlockedBy: "machineGuns" },
  // derived from the 1998 guide, low [?] (rules 08 section 7.1)
  rangers: { name: "Rangers", category: RegimentCategory.LightInfantry, arm: "infantry", stats: stats(15, 15, [10], [20, 25], 7, 4), worker: "trained", horses: 0, cash: 3000, era: 3, unlockedBy: "machineGuns", fuel: ERA3_FUEL },
  infantry: { name: "Infantry", category: RegimentCategory.RegularInfantry, arm: "infantry", stats: stats(22, 22, [10], [20, 25], 5, 4), worker: "trained", horses: 0, cash: 3000, era: 3, unlockedBy: "machineGuns", fuel: ERA3_FUEL },
  machineGunners: { name: "Machine Gunners", category: RegimentCategory.HeavyInfantry, arm: "infantry", stats: stats(25, 25, [10], [20, 25], 4, 4), worker: "trained", horses: 0, cash: 5000, era: 3, unlockedBy: "machineGuns", fuel: ERA3_FUEL },
  mechInfantry: { name: "Mech. Infantry", category: RegimentCategory.LightCavalry, arm: "cavalry", stats: stats(22, 28, [10], [10, 12], 11, 4), worker: "trained", horses: 0, cash: 5000, era: 3, unlockedBy: "internalCombustion", fuel: ERA3_FUEL },
  // Imp1 Armoury screens: Armor (Fall 1885), Mech. Artillery (the retail card's Mobile Artillery, Winter 1879)
  armor: { name: "Armor", category: RegimentCategory.HeavyCavalry, arm: "cavalry", stats: stats(45, 60, [12], [20, 25], 9, 10), worker: "trained", horses: 0, cash: 9000, era: 3, unlockedBy: "internalCombustion", fuel: ERA3_FUEL },
  mechArtillery: { name: "Mech. Artillery", category: RegimentCategory.LightArtillery, arm: "artillery", stats: stats(25, 8, [15, 16], [20, 25], 8, 6), worker: "trained", horses: 0, cash: 5000, era: 3, unlockedBy: "largeArtillery", fuel: ERA3_FUEL },
  // derived from the guide, low [?]
  railroadGuns: { name: "Railroad Guns", category: RegimentCategory.HeavyArtillery, arm: "artillery", stats: stats(50, 12, [17, 18], [20, 25], 3, 8), worker: "trained", horses: 0, cash: 7000, era: 3, unlockedBy: "largeArtillery", fuel: ERA3_FUEL },
  // inferred, no source: cash and worker follow the engineers' line ($5,000, $7,000); not recruitable (Q31)
  saboteurs: { name: "Saboteurs", category: RegimentCategory.CombatEngineers, arm: "engineers", stats: stats(0, 0, [10], [10, 12], 5, 3), worker: "expert", horses: 0, cash: 9000, era: 3, unlockedBy: "dynamite", fuel: ERA3_FUEL },
};

/**
 * FR-725 (roadmap IS-10, M18l open question 5): the name of one regiment where it differs from the plural name.
 * Names that are already collective ("Artillery", "Militia", "Guards", "Rifle Infantry") stay as they are (inferred).
 */
const ONE_REGIMENT: Partial<Record<RegimentType, string>> = {
  minutemen: "Minuteman",
  skirmishers: "Skirmisher",
  regulars: "Regular",
  grenadiers: "Grenadier",
  hussars: "Hussar",
  cuirassiers: "Cuirassier",
  sappers: "Sapper",
  sharpshooters: "Sharpshooter",
  scouts: "Scout",
  combatEngineers: "Combat Engineer",
  conscripts: "Conscript",
  rangers: "Ranger",
  machineGunners: "Machine Gunner",
  railroadGuns: "Railroad Gun",
  saboteurs: "Saboteur",
};

/** FR-725: "1 Regular", "2 Regulars", "1 Artillery": a count of one type, the noun agreeing with the count. */
export const regimentCountText = (type: RegimentType, count: number): string =>
  `${count} ${count === 1 ? (ONE_REGIMENT[type] ?? REGIMENTS[type].name) : REGIMENTS[type].name}`;

/** The 27 types in the Imp1 table's order (era 1, then 2, then 3); recruits of one turn are raised in this order (FR-201). */
export const REGIMENT_TYPES: readonly RegimentType[] = [
  "minutemen",
  "skirmishers",
  "regulars",
  "grenadiers",
  "hussars",
  "cuirassiers",
  "lightArtillery",
  "artillery",
  "sappers",
  // FR-708: era 2, after era 1, in the same table order
  "militia",
  "sharpshooters",
  "rifleInfantry",
  "guards",
  "scouts",
  "carbineers",
  "fieldArtillery",
  "siegeArtillery",
  "combatEngineers",
  // FR-860: era 3, after era 2, in the same table order
  "conscripts",
  "rangers",
  "infantry",
  "machineGunners",
  "mechInfantry",
  "armor",
  "mechArtillery",
  "railroadGuns",
  "saboteurs",
];

export const isRegimentType = (type: unknown): type is RegimentType => typeof type === "string" && Object.hasOwn(REGIMENTS, type);

export const isMilitia = (type: RegimentType): boolean => REGIMENTS[type].category === RegimentCategory.Militia;

const NOT_RECRUITABLE: ReadonlySet<RegimentType> = new Set(["sappers", "combatEngineers", "saboteurs"]);

/** The era-1 Armoury types (FR-200, FR-212): neither militia nor Sappers. A nation's own list is `recruitableFor` (FR-709). */
export const RECRUITABLE_REGIMENTS: readonly RegimentType[] = REGIMENT_TYPES.filter((t) => !isMilitia(t) && !NOT_RECRUITABLE.has(t) && REGIMENTS[t].era === 1);

/** FR-708: whether the owner of these technologies may field the type (era 1 always). */
const unlocked = (type: RegimentType, technologies: readonly string[]): boolean =>
  REGIMENTS[type].unlockedBy === undefined || technologies.includes(REGIMENTS[type].unlockedBy!);

/**
 * FR-709 (rules 08 section 1: each category holds the best available type only): the newest type of the category the
 * technologies unlock.
 */
export function bestTypeOf(category: RegimentCategory, technologies: readonly string[]): RegimentType {
  const types = REGIMENT_TYPES.filter((t) => REGIMENTS[t].category === category && unlocked(t, technologies));
  return types.reduce((best, t) => (REGIMENTS[t].era > REGIMENTS[best].era ? t : best));
}

/** FR-709: the Armoury types for a nation with these technologies: per category its best type, in the table's category order, neither militia nor engineers. */
export const recruitableFor = (technologies: readonly string[] = []): RegimentType[] =>
  RECRUITABLE_REGIMENTS.map((t) => bestTypeOf(REGIMENTS[t].category, technologies));

/** FR-710: the type a regiment of this type becomes on an upgrade; undefined when it is already its category's best. */
export function upgradeOf(type: RegimentType, technologies: readonly string[] = []): RegimentType | undefined {
  const best = bestTypeOf(REGIMENTS[type].category, technologies);
  return REGIMENTS[best].era > REGIMENTS[type].era ? best : undefined;
}

/**
 * A type entrenches (takes 20% less damage when defending, M9) only if it has an entrenched DEF and is neither artillery
 * (Imp1 manual p37-38, v1.0 readme) nor heavy cavalry (FR-863: "heavy cavalry cannot entrench", the Armor card reads
 * "Entrench no"): Minutemen, Skirmishers, Regulars, Grenadiers, Sappers (FR-199) and their later types.
 */
export const entrenches = (type: RegimentType): boolean =>
  REGIMENTS[type].stats.defenseEntrenched !== undefined && REGIMENTS[type].arm !== "artillery" &&
  REGIMENTS[type].category !== RegimentCategory.HeavyCavalry;

/** Upkeep: $25 a turn per arms point of each non-militia regiment (Imp1 ledgers 1815 to 1836, FR-202). */
export const UPKEEP_PER_ARMS = 25;

/** Health a regiment that neither moved nor fought gains at the end of the combat phase, up to 100 (FR-208, Q32: remake). */
export const HEALING_PER_TURN = 10;
export const FULL_HEALTH = 100;

/**
 * The start forces of a new game with provinces (FR-203, Q30; the composition is remake): each Great Power's field army
 * in its capital province (force size 4, upkeep $100), Minutemen in each of its provinces and in each minor's, a fort
 * on each Great Power capital tile, and horses in its warehouse.
 */
export const START_FORCES = {
  field: [
    ["regulars", 2],
    ["artillery", 1],
  ] as readonly (readonly [RegimentType, number])[],
  militiaPerGreatPowerProvince: 4,
  militiaPerMinorProvince: 3,
  capitalFortLevel: 1,
  extraHorses: 4,
  /**
   * FR-1147 (J3, OC-02; rules 07 §3 "fortified capital"; the original's minor capital seen live on Easy, 2026-12-11): on
   * the original's world a minor's capital province also holds 4 Regulars and 1 Artillery, and its capital a level-1 fort.
   */
  minorCapital: [
    ["regulars", 4],
    ["artillery", 1],
  ] as readonly (readonly [RegimentType, number])[],
  minorCapitalFortLevel: 1,
} as const;

/**
 * The scripted garrison (FR-213; Imp1 Defense Minister, rule remake): it recruits 1 regiment a turn (FR-482's lists,
 * combatRules.ts) while its treasury after the order stays at `treasuryFloor` or more, under a threat at its upkeep
 * reserve instead (FR-483); its run first makes armaments up to `armaments` in stock; its orders keep `upkeepTurns`
 * turns of its upkeep, and in the last `endgameTurns` turns the upkeep of every turn left; its capital province keeps
 * the start army's `capitalArms` (asserted by the FR-213, FR-247 and FR-260 tests).
 */
export const SCRIPTED_GARRISON = {
  treasuryFloor: 2500,
  armaments: 2,
  upkeepTurns: 2,
  disruptedTradeUpkeepTurns: 6,
  endgameTurns: 8,
  capitalArms: 4,
} as const;

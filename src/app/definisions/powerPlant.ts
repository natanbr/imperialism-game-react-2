// The Power Plant (FR-685 to FR-687; rules 05 sections 1, 3 and 6; gaps.md A9 and F8).
import { capacitySteps, nextCapacity } from "./industryBuildings";

/**
 * Labour one unit of fuel gives, the same turn, before the workers' labour is spent (rules 05 section 6).
 * ASSUMPTION (roadmap, gaps.md A9): the rate is not documented; 1 fuel -> 1 labour, the gaps file's default.
 */
export const LABOUR_PER_FUEL = 1;

/**
 * Capacity steps: rules 05 section 3 lists the Power Plant with the factories (1, 2, 4, 8, 12, then +4). Its start
 * size is not documented; it is built from nothing like the refinery. Paid with lumber and steel like any expansion
 * (gaps.md F8 takes the wiki over the single $5,000 report).
 */
export const nextPowerPlantCapacity = (capacity: number): number => nextCapacity("factory", capacity);

/** The sizes the plant grows through, smallest first: the factories' ladder, as `nextPowerPlantCapacity` (FR-939). */
export const POWER_PLANT_STEPS: readonly number[] = capacitySteps("factory");

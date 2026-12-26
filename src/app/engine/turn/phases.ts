import { settlesUnder, type GameState } from "@/types/GameState";
import type { TurnContext, TurnSystem } from "./context";
import { developmentSystem } from "../systems/developmentSystem";
import { landPurchaseSystem } from "../overseas/holdings";
import { diplomacySystem } from "../systems/diplomacySystem";
import { tradeSystem } from "../systems/tradeSystem";
import { creditSettlementSystem, reportClosingCredit } from "../credit/settlement";
import { disbandSystem, generalSystem, militiaSystem, recruitSystem, upgradeSystem, upkeepSystem } from "../systems/armySystem";
import { productionSystem } from "../systems/productionSystem";
import { combatSystem } from "../systems/combatSystem";
import { interceptionsSystem } from "../systems/interceptionsSystem";
import { transportConnectivitySystem } from "../systems/transportConnectivitySystem";
import { townDevelopmentSystem } from "../systems/townDevelopmentSystem";
import { logisticsSystem } from "../systems/logisticsSystem";
import { tradeDeliverySystem } from "../systems/tradeDeliverySystem";
import { foodSystem } from "../systems/foodSystem";
import { universitySystem } from "../systems/universitySystem";
import { developerSystem } from "../systems/developerSystem";
import { admiralSystem, shipyardSystem } from "../systems/shipyardSystem";
import { technologySystem } from "../systems/technologySystem";
import { peasantsSystem } from "../systems/randomEventsSystem";
import { capitalRingSystem } from "../systems/capitalRingSystem";

/**
 * The turn phases in manual order: jobs first, and the Developers' land purchases (FR-633), then diplomacy, trade (the world-market deals and
 * the price step), the ordered disbands and the army upkeep (FR-207, FR-202), credit interest and forced sales, production (which also
 * builds the freight cars ordered this turn), naval movements and contact, then combat (the marches
 * and the healing, FR-206, FR-208), the new regiments and ships, internal transport, the delivery of the units bought,
 * and the workers' meal once the shipments have arrived, then the graduates and the Developer granted by diplomacy
 * (FR-629). resolveTurn wraps them with the order phase,
 * the worker reset and the clock.
 */
export const TURN_PHASES: readonly TurnSystem[] = [
  developmentSystem,
  // FR-633: right after the jobs, on the settled record, before this turn's diplomacy changes it
  landPurchaseSystem,
  diplomacySystem,
  tradeSystem,
  disbandSystem,
  upkeepSystem,
  creditSettlementSystem,
  productionSystem,
  interceptionsSystem,
  combatSystem,
  recruitSystem,
  // FR-710, FR-711: paid upgrades and free militia, after the recruits join
  upgradeSystem,
  // FR-714: Generals kept in held provinces, and awarded for the army's growth
  generalSystem,
  // FR-1191: militia regrow every two years, after the upgrades so they are the owner's best type
  militiaSystem,
  shipyardSystem,
  // FR-1194: five Ships-of-the-Line earn an Admiral, counting the ships commissioned this turn
  admiralSystem,
  transportConnectivitySystem,
  townDevelopmentSystem,
  logisticsSystem,
  tradeDeliverySystem,
  foodSystem,
  // Disbanded civilians join the workforce healthy for the following turn, after this turn's meal.
  universitySystem,
  // FR-629: reads the settled record, after the trade phase's relation gains; Available next turn like a graduate.
  developerSystem,
  // FR-1566: free peasants, after the meal like the returned civilians
  peasantsSystem,
  technologySystem,
  // FR-1564: on the inventions this turn's purchases gave
  capitalRingSystem,
  reportClosingCredit,
];

/** FR-641: the phases M18j added, which a replayed turn settled under older rules did not run. */
const M18J_PHASES: ReadonlySet<TurnSystem> = new Set([landPurchaseSystem, developerSystem]);
const BEFORE_M18J = TURN_PHASES.filter((system) => !M18J_PHASES.has(system));

/** Every phase in order; a trade phase that met an offer to ask about ends the run there (FR-1521: the caller drops it). */
export function runTurnPhases(state: GameState, ctx: TurnContext): GameState {
  let s = state;
  for (const system of settlesUnder(ctx.rulesRevision, "m18j") ? TURN_PHASES : BEFORE_M18J) {
    s = system(s, ctx);
    if (ctx.asking?.sheet) break;
  }
  return s;
}

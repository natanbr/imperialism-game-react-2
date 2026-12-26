// FR-1566 ("random-events", OC-36): transport accidents and free peasants, in a game begun with the rule.
import { PEASANTS_CHANCE, PEASANTS_JOINING, TRANSPORT_ACCIDENT_CHANCE } from "@/definisions/randomEvents";
import type { NationId } from "@/types/Common";
import { playsRule, type GameState } from "@/types/GameState";
import { ResourceType } from "@/types/Resource";
import type { TurnContext, TurnSystem } from "../turn/context";

/** The Great Powers the event strikes this turn: one draw each of the "events" stream, in id order (not the state's). */
function struck(state: GameState, ctx: TurnContext, chance: number): ReadonlySet<NationId> {
  if (!playsRule(state, "random-events")) return new Set();
  const rng = ctx.rngFor("events");
  return new Set(state.nations.map((n) => n.id).sort().filter(() => rng.next() < chance));
}

/** The nations whose freight has an accident this turn; the logistics phase takes the loss (`afterAccident`). */
export const accidentsOf = (state: GameState, ctx: TurnContext): ReadonlySet<NationId> => struck(state, ctx, TRANSPORT_ACCIDENT_CHANCE);

/** The shipments less one unit of each resource (rules 04: "1 less of each resource received"); a town's goods all arrive. */
export function afterAccident(shipments: Readonly<Record<string, number>>): { shipments: Record<string, number>; lost: ResourceType[] } {
  const lost = Object.values(ResourceType).filter((type) => (shipments[type] ?? 0) > 0);
  const left = { ...shipments };
  for (const type of lost) left[type] = Math.max(0, left[type] - 1);
  return { shipments: left, lost };
}

/** After the turn's meal, so the new workers first eat, and work, next turn. */
export const peasantsSystem: TurnSystem = (state, ctx) => {
  const joined = struck(state, ctx, PEASANTS_CHANCE);
  if (joined.size === 0) return state;
  return {
    ...state,
    nations: state.nations.map((nation) => {
      if (!joined.has(nation.id)) return nation;
      ctx.emit({ type: "peasants-joined", nationId: nation.id, count: PEASANTS_JOINING });
      const workers = { ...nation.industry.workers, untrained: nation.industry.workers.untrained + PEASANTS_JOINING };
      return { ...nation, industry: { ...nation.industry, workers } };
    }),
  };
};

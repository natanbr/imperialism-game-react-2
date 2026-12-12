import { inventionNews } from "../technology";
import type { TurnSystem } from "../turn/context";
import { turnLimitOf } from "../turn/gameOver";

/** Last phase: purchases become usable for the coming turn, after all current-turn work. */
export const technologySystem: TurnSystem = (state, ctx) => {
  if (state.technologyState) return state;
  if (state.turn < turnLimitOf(state)) {
    for (const event of inventionNews(state, state.turn + 1)) ctx.emit(event);
  }
  if (!state.nations.some(nation => nation.pendingTechnologies?.length)) return state;
  // FR-1257: each one's turn of purchase, the turn now ending, in which its order was paid
  const nations = state.nations.map(nation => nation.pendingTechnologies?.length ? {
    ...nation, technologies: [...(nation.technologies ?? []), ...nation.pendingTechnologies], pendingTechnologies: [],
    technologyTurns: { ...nation.technologyTurns, ...Object.fromEntries(nation.pendingTechnologies.map(id => [id, state.turn])) },
  } : nation);
  return { ...state, nations };
};

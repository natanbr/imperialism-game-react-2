import type { GameEvent } from "@/engine";

/**
 * The events that make a reward card (FR-721). Today only the Developer earned by relations (FR-629); the first-colony
 * Clippers and the other rewards of the original join this list when the game grants them.
 */
export type RewardEvent = Extract<GameEvent, { type: "developer-arrived" }>;

/** FR-722: a reward is private to its nation, so only the viewer's own make a card. */
export const isRewardFor = (viewerId: string) => (e: GameEvent): e is RewardEvent =>
  e.type === "developer-arrived" && e.nationId === viewerId;

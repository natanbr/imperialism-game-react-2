import type { GameEvent } from "@/engine";

/**
 * The events that make a reward card (FR-721): the Developer earned by relations (FR-629) and a General earned by the
 * army's growth (FR-716), the Admiral earned by five Ships-of-the-Line (FR-1194); the first-colony Clippers and the other rewards of the original join this list when the game
 * grants them.
 */
export type RewardEvent = Extract<GameEvent, { type: "developer-arrived" | "general-awarded" | "admiral-awarded" }>;

/** FR-722: a reward is private to its nation, so only the viewer's own make a card. */
export const isRewardFor = (viewerId: string) => (e: GameEvent): e is RewardEvent =>
  (e.type === "developer-arrived" || e.type === "general-awarded" || e.type === "admiral-awarded") && e.nationId === viewerId;

/** A key per reward, to refocus its card (FR-721). */
export const rewardKey = (e: RewardEvent): string =>
  e.type === "developer-arrived" ? `${e.type}-${e.workerId}` : e.type === "admiral-awarded" ? `${e.type}-${e.fleetId}` : `${e.type}-${e.generalId}`;

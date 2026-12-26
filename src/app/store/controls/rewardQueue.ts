import type { GameEvent } from "@/engine";

/**
 * The events that make a reward card (FR-721): the Developer earned by relations (FR-629) and a General earned by the
 * army's growth (FR-716), the Admiral earned by five Ships-of-the-Line (FR-1194); the first-colony Clippers and the other rewards of the original join this list when the game
 * grants them. FR-1585: the bank's warnings and its auction are told on the same cards.
 */
export type RewardEvent = Extract<GameEvent, { type: "developer-arrived" | "general-awarded" | "admiral-awarded" | "bank-warning" | "bank-auction" }>;

const REWARD_TYPES: ReadonlySet<GameEvent["type"]> = new Set<RewardEvent["type"]>(["developer-arrived", "general-awarded", "admiral-awarded", "bank-warning", "bank-auction"]);

/** FR-722: a reward is private to its nation, so only the viewer's own make a card. */
export const isRewardFor = (viewerId: string) => (e: GameEvent): e is RewardEvent =>
  REWARD_TYPES.has(e.type) && "nationId" in e && e.nationId === viewerId;

/** A key per reward, to refocus its card (FR-721). */
export function rewardKey(e: RewardEvent): string {
  switch (e.type) {
    case "developer-arrived":
      return `${e.type}-${e.workerId}`;
    case "admiral-awarded":
      return `${e.type}-${e.fleetId}`;
    case "general-awarded":
      return `${e.type}-${e.generalId}`;
    // At most one a turn
    case "bank-warning":
    case "bank-auction":
      return e.type;
  }
}

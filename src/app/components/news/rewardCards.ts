import { WorkerType } from "@/types/Workers";
import type { RewardEvent } from "../../store/controls/rewardQueue";

/** One reward card (rules 11 §9: "card over the Imperial Times: minister portrait, picture, crest, text, OK"). */
export interface RewardCard {
  minister: "Foreign Minister";
  title: string;
  text: string;
  /** The pack's figure of the civilian the reward brings. */
  picture: { kind: "civilian"; civilian: WorkerType };
}

/** FR-721: the card of one reward. `nameOf` names a Minor Nation. */
export function rewardCard(event: RewardEvent, nameOf: (countryId: string) => string): RewardCard {
  return {
    minister: "Foreign Minister",
    title: "A Developer for the Empire",
    text: `Our good relations with ${nameOf(event.minorId)} have earned us a Developer. He waits in the capital, ready to buy land in Minor Nations where we keep an embassy.`,
    picture: { kind: "civilian", civilian: WorkerType.Developer },
  };
}

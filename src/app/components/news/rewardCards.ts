import { WorkerType } from "@/types/Workers";
import type { RewardEvent } from "../../store/controls/rewardQueue";
import type { Minister } from "./ministerAdvice";

/** One reward card (rules 11 §9: "card over the Imperial Times: minister portrait, picture, crest, text, OK"). */
export interface RewardCard {
  minister: Minister;
  title: string;
  text: string;
  /** The pack's figure of the civilian the reward brings, or the mounted General (rules 11 §9: "rider, statue"; FR-951). */
  picture: { kind: "civilian"; civilian: WorkerType } | { kind: "general" };
}

/** FR-721: the card of one reward. `nameOf` names a Minor Nation or a province. */
export function rewardCard(event: RewardEvent, nameOf: (countryId: string) => string): RewardCard {
  // FR-716: the General card names the province he waits in
  if (event.type === "general-awarded") {
    return {
      minister: "Defense Minister",
      title: "A General for the Army",
      text: `The growth of our army has earned us a General. The ${event.name} waits in ${nameOf(event.provinceId)}. The regiments he commands, defending his province or attacking from it, fight with one more medal. Move him from the Army screen.`,
      picture: { kind: "general" },
    };
  }
  return {
    minister: "Foreign Minister",
    title: "A Developer for the Empire",
    text: `Our good relations with ${nameOf(event.minorId)} have earned us a Developer. He waits in the capital, ready to buy land in Minor Nations where we keep an embassy.`,
    picture: { kind: "civilian", civilian: WorkerType.Developer },
  };
}

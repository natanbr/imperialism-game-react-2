import { WorkerType } from "@/types/Workers";
import type { RewardEvent } from "../../store/controls/rewardQueue";
import { commodityName, money } from "../gameText";
import type { Minister } from "./ministerAdvice";

/** One reward card (rules 11 §9: "card over the Imperial Times: minister portrait, picture, crest, text, OK"). */
export interface RewardCard {
  /** FR-1585: the bank writes through the Interior Minister, who has no portrait yet (missing-art). */
  minister: Minister | "Interior Minister";
  title: string;
  text: string;
  /** The pack's figure of the civilian the reward brings, or the mounted General (rules 11 §9: "rider, statue"; FR-951). */
  picture: { kind: "civilian"; civilian: WorkerType } | { kind: "general" } | { kind: "admiral" } | { kind: "bank" };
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
  // FR-1194: the Admiral and his flagship (stand-in picture: the squadron mark; missing-art)
  if (event.type === "admiral-awarded") {
    return {
      minister: "Defense Minister",
      title: "An Admiral for the Fleet",
      text: `Five Ships-of-the-Line have earned us an Admiral and a new Ship-of-the-Line as his flagship. The ${event.name} commands our squadron at the home berth; in a sea battle his squadron fires first when the ranges are equal. Set its aggression on the map's Fleet operations.`,
      picture: { kind: "admiral" },
    };
  }
  // FR-1585, the original's two warnings and its auction, in our words
  if (event.type === "bank-warning") {
    const over = `We owe the bank ${money(event.debt)}, more than our limit of ${money(event.limit)}.`;
    return {
      minister: "Interior Minister",
      title: event.last ? "The Bank's Last Warning" : "A Warning from the Bank",
      text: event.last ? `${over} Unless we bring the debt within the limit by next season, the bank will sell our goods.`
        : `${over} Unless we bring the debt within the limit within two seasons, the bank will seize our goods.`,
      picture: { kind: "bank" },
    };
  }
  if (event.type === "bank-auction") {
    const goods = event.sold.map(({ commodity, amount }) => `${amount} ${commodityName(commodity)}`).join(", ");
    return {
      minister: "Interior Minister",
      title: "The Bank Sells Our Goods",
      text: event.sold.length > 0 ? `We did not pay our debt of ${money(event.debt)}, so the bank has seized goods from our warehouse. It sold them for ${money(event.proceeds)}: ${goods}.`
        : `We did not pay our debt of ${money(event.debt)}. The bank came to seize our goods and found none in our warehouse. It will be back next season.`,
      picture: { kind: "bank" },
    };
  }
  return {
    minister: "Foreign Minister",
    title: "A Developer for the Empire",
    text: `Our good relations with ${nameOf(event.minorId)} have earned us a Developer. He waits in the capital, ready to buy land in Minor Nations where we keep an embassy.`,
    picture: { kind: "civilian", civilian: WorkerType.Developer },
  };
}

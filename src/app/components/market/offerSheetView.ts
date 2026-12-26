// What the Offer Sheet screen says (FR-1525; rules 06 section 7.4, 11 section 1.1), from the sheet the trade phase asks with.
// No React, no store.
import type { OfferAdvice, OfferSheet } from "@/engine";
import { commodityName, money } from "../gameText";

const units = (n: number): string => `${n} ${n === 1 ? "unit" : "units"}`;

export interface OfferSheetView {
  /** "Arvelia offers 3 units of Coal @ $110 / unit": the sheet's lines, as the original prints them. */
  lines: [string, string, string];
  /** Why "+" stops before the units offered; absent when all of them can be taken. */
  limitText?: string;
  /** "Purchase Recommended", "Our industry needs Coal", "Purchase Not Recommended". */
  headline: string;
  reason: string;
  figures: { label: string; value: number }[];
  /** "Arvelia is a Minor Nation. Its favourite trade partner is Valdoria." */
  about: string;
}

export function offerSheetView(sheet: OfferSheet, advice: OfferAdvice, nameOf: (id: string) => string, isMinor: boolean): OfferSheetView {
  const goods = commodityName(sheet.commodity);
  const seller = nameOf(sheet.sellerId);
  const favourite = sheet.favouriteId === undefined ? undefined : sheet.favouriteId === sheet.nationId ? `${nameOf(sheet.favouriteId)} (us)` : nameOf(sheet.favouriteId);
  const said: Record<OfferAdvice["verdict"], [string, string]> = {
    needed: [`Our industry needs ${goods}`, "It uses more a turn than we bring in and have in store."],
    "good-will": ["Purchase Recommended", `Our industry does not need it, but buying even one unit improves our relations with ${seller}.`],
    "not-recommended": ["Purchase Not Recommended", `Our industry does not need it, and buying will not improve our relations with ${seller}.`],
  };
  const [headline, reason] = said[advice.verdict];
  return {
    lines: [`${seller} offers`, `${units(sheet.units)} of ${goods}`, `@ ${money(sheet.unitPrice)} / unit`],
    ...(sheet.limit === "holds" && { limitText: `Only ${sheet.holds} free ${sheet.holds === 1 ? "hold" : "holds"} to carry it` }),
    ...(sheet.limit === "cash" && { limitText: `Our money buys ${sheet.most}${Math.floor(sheet.cash / sheet.unitPrice) > sheet.most ? "; the rest is kept for our other bids" : ""}` }),
    headline,
    reason,
    figures: [
      { label: "Industry uses a turn", value: advice.need },
      { label: "In the warehouse", value: advice.warehouse },
      { label: "Transported a turn", value: advice.transport },
      { label: "Already bought", value: advice.bought },
    ],
    about: isMinor
      ? `${seller} is a Minor Nation.${favourite ? ` Its favourite trade partner is ${favourite}.` : ""}`
      : `${seller} is a Great Power.`,
  };
}

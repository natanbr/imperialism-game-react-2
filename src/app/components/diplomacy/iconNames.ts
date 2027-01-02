// FR-1681, FR-1760: the names of the Diplomacy screens' pictures (the pack's, in DiplomacyIcons.tsx), for the views that choose them.
// No React, no store.
import type { DiplomacyIntent, Overture, SubsidyPercent } from "@/engine";

export type DiplomacyIconName =
  | Overture
  | "grant" | "grantLocked" | "grantStop"
  | `subsidy${0 | SubsidyPercent}`
  | "boycott" | "colonyBoycott" | "totalBoycott"
  | "province" | "army" | "regiments" | "industry" | "ship" | "exports" | "imports" | "favoured" | "vote" | "offer"
  // the tabs (FR-1760)
  | "world" | "treaties" | "trade" | "swords";

const STEPS: readonly SubsidyPercent[] = [5, 10, 25, 50, 75, 100];

/** A subsidy's picture: the coins, barred at none; the step stands beside it. */
export const subsidyIcon = (percent: number): DiplomacyIconName => `subsidy${STEPS.find((s) => s >= percent && percent > 0) ?? 0}`;

/** A trade policy's picture: its boycott, the stronger one, else its subsidy's token. */
export const policyIcon = ({ subsidyPercent, boycott, colonyBoycott }: { subsidyPercent: number; boycott: boolean; colonyBoycott?: boolean }): DiplomacyIconName =>
  boycott && colonyBoycott ? "totalBoycott" : boycott ? "boycott" : colonyBoycott ? "colonyBoycott" : subsidyIcon(subsidyPercent);

/** The picture of one of this turn's diplomacy orders. */
export function intentIcon(intent: DiplomacyIntent): DiplomacyIconName {
  switch (intent.kind) {
    case "grant":
      return intent.locked ? "grantLocked" : "grant";
    case "grant-stop":
      return "grantStop";
    case "trade-policy":
      return policyIcon(intent);
    case "answer":
      return "offer";
    default:
      return intent.kind;
  }
}

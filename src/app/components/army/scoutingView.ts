// What Tile Info's Scouting report shows (FR-650; Imp1 rules 11 section 5.3), in words: availability from the engine's
// `scoutingReport`, the forces from its fogged `scoutingEstimate` (FR-903, roadmap C2, owner decision Q-04). No React,
// no store: the dialog renders this view and builds no Order.
import { countryName, provinceById, regimentCountText, scoutingEstimate, scoutingReport, type ScoutingEstimate, type ScoutingObserver } from "@/engine";
import type { GameState } from "@/types/GameState";

export const SCOUTING_REFUSAL = "We cannot scout this province without a nearby ship or neighboring armies.";
export const NO_FORCES_SEEN = "No army forces seen.";

export interface ScoutingView {
  /** "Report on the army forces of Arvelia in the province of Arvelia": the dialog's name. */
  title: string;
  /** Why the report is unavailable (the button is disabled); absent when it can be read. */
  refusal?: string;
  /**
   * "3 Minutemen", one line per regiment type made out, then the units of unknown type ("Up to 2 units of unknown
   * type"); empty when unavailable or when an exact count finds no regiment.
   */
  forces: string[];
  /** "Estimated by our garrison in Testland North-East"; absent when unavailable. */
  estimator?: string;
  /** How sharp the estimate is and what sharpens it (FR-903); absent when unavailable. */
  accuracy?: string;
}

const units = (n: number) => (n === 1 ? "unit" : "units");

/** FR-903: the units of unknown type as a range; undefined when none can be there. */
export function unknownUnitsText(low: number, high: number): string | undefined {
  if (high <= 0) return undefined;
  if (low === high) return `${high} ${units(high)} of unknown type`;
  if (low === 0) return `Up to ${high} ${units(high)} of unknown type`;
  return `${low} to ${high} units of unknown type`;
}

/**
 * FR-903: "Rough estimate. A consulate in X ... would sharpen it.", "Good estimate, helped by ...", "Exact count, from ...".
 * FR-1107: "Exact count on the Demo level." when the Demo level alone makes it exact.
 */
export function accuracyText(estimate: ScoutingEstimate, ownerName: string, provinceName: string): string {
  if (estimate.demo) return "Exact count on the Demo level.";
  const { mission, squadron } = estimate.helpers;
  const helped = [
    ...(mission ? [`our ${mission} in ${ownerName}`] : []),
    ...(squadron ? [`our squadron off ${provinceName}`] : []),
  ].join(" and ");
  switch (estimate.grade) {
    case "exact":
      return `Exact count, from ${helped}.`;
    case "good":
      return `Good estimate, helped by ${helped}.`;
    case "rough": {
      const hints = [
        ...(mission ? [] : [`a consulate in ${ownerName}`]),
        ...(!squadron && estimate.coastal ? [`a squadron of ours off ${provinceName}`] : []),
      ].join(" or ");
      return hints ? `Rough estimate. ${hints.charAt(0).toUpperCase()}${hints.slice(1)} would sharpen it.` : "Rough estimate.";
    }
  }
}

function estimatorText(state: GameState, observer: ScoutingObserver): string {
  const name = provinceById(state, observer.provinceId)?.name ?? observer.provinceId;
  switch (observer.kind) {
    case "garrison":
      return `Estimated by our garrison in ${name}`;
    case "army":
      return `Estimated by our army in ${name}`;
    case "fleet":
      return `Estimated by our fleet off ${name}`;
  }
}

/** The viewer's report on another country's province; undefined on the viewer's own, an unknown or no province. */
export function scoutingView(state: GameState, viewerId: string, provinceId: string): ScoutingView | undefined {
  const report = scoutingReport(state, viewerId, provinceId);
  if (!report) return undefined;
  const province = provinceById(state, provinceId)!;
  const ownerName = countryName(state, report.ownerId) ?? report.ownerId;
  const title = `Report on the army forces of ${ownerName} in the province of ${province.name}`;
  const estimate = scoutingEstimate(state, viewerId, provinceId);
  if (!estimate) return { title, refusal: SCOUTING_REFUSAL, forces: [] };
  const unknown = unknownUnitsText(estimate.unknown.low, estimate.unknown.high);
  return {
    title,
    forces: [...estimate.identified.map((f) => regimentCountText(f.type, f.count)), ...(unknown ? [unknown] : [])],
    estimator: estimatorText(state, estimate.observer),
    accuracy: accuracyText(estimate, ownerName, province.name),
  };
}

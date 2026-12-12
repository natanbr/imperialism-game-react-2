// J19 (FR-1248 to FR-1250, OC-15): the original's shared transport sliders. Rules 04 §4: wool and cotton share one
// slider, being interchangeable in the textile mill [M p51]; the live pass (OC-15, screen `original/16`) showed fish and
// livestock sharing another, interchangeable in the workers' meal ("1 livestock-or-fish", rules 04 §4, 05).
import { ResourceType } from "@/types/Resource";

/** A transport plan key that caps two commodities together, first member first. */
export const TRANSPORT_PAIRS = {
  "cotton+wool": [ResourceType.Cotton, ResourceType.Wool],
  "livestock+fish": [ResourceType.Livestock, ResourceType.Fish],
} as const satisfies Record<string, readonly [ResourceType, ResourceType]>;

export type TransportPairKey = keyof typeof TRANSPORT_PAIRS;

/** The members of a pair key, or undefined for any other key. */
export const pairMembers = (key: string): readonly [ResourceType, ResourceType] | undefined =>
  Object.hasOwn(TRANSPORT_PAIRS, key) ? TRANSPORT_PAIRS[key as TransportPairKey] : undefined;

/** The pair key a commodity belongs to, or undefined. */
export const pairOf = (commodity: string): TransportPairKey | undefined =>
  (Object.keys(TRANSPORT_PAIRS) as TransportPairKey[]).find((key) => (TRANSPORT_PAIRS[key] as readonly string[]).includes(commodity));

/** The commodities a plan key stands for: a pair's two members, any other key itself. */
export const commoditiesOf = (key: string): readonly string[] => pairMembers(key) ?? [key];

/**
 * FR-1249 [?] inferred: the rules say only that the pair shares one slider. The pair's haul splits in proportion to what
 * is left to ship of each member (largest remainder; a tie goes to the first member, cotton or livestock), so a slider
 * over both draws on both as the network collects them. Each share is at most its member's `left`; the shares add up to
 * `amount` when `amount` is at most the sum of `left`.
 */
export function splitPairHaul(amount: number, left: readonly number[]): number[] {
  const avail = left.map((n) => Math.max(0, Math.floor(n) || 0));
  const total = avail.reduce((sum, n) => sum + n, 0);
  const take = Math.max(0, Math.min(Math.floor(amount) || 0, total));
  if (take <= 0) return avail.map(() => 0);
  const exact = avail.map((n) => (take * n) / total);
  const shares = exact.map(Math.floor);
  let rest = take - shares.reduce((sum, n) => sum + n, 0);
  const byRemainder = exact.map((x, i) => [x - Math.floor(x), i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (const [, i] of byRemainder) {
    if (rest <= 0) break;
    if (shares[i] < avail[i]) {
      shares[i] += 1;
      rest -= 1;
    }
  }
  return shares;
}

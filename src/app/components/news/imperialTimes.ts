import type { GameEvent } from "@/engine";

/**
 * FR-656: the Imperial Times headlines of a resolved turn (rules 11 section 3.5: "headlines for treaties and war",
 * "Alliance Formed with Yakakkie", "Mone Declares War!"). Only public events make a headline: a war declared, a peace,
 * alliance or pact signed, a province taken, a minor made a colony, a Great Power fallen and the Council's result. Each
 * of these is already in every player's News (FR-107) and on the map, so the paper adds no fact a player could not
 * see (NR-042, FR-497). A treaty reported for both of its sides is one headline. Event order is kept.
 */
export function imperialTimesHeadlines(events: readonly GameEvent[], nameOf: (countryId: string) => string): string[] {
  const headlines: string[] = [];
  const add = (line: string | undefined) => {
    if (line !== undefined && !headlines.includes(line)) headlines.push(line);
  };
  for (const event of events) add(headline(event, nameOf, headlines));
  return headlines;
}

function headline(event: GameEvent, nameOf: (countryId: string) => string, seen: readonly string[]): string | undefined {
  switch (event.type) {
    case "war-declared":
      return `${nameOf(event.nationId)} Declares War on ${nameOf(event.targetId)}!`;
    case "overture-done": {
      const words = TREATY[event.overture as keyof typeof TREATY];
      if (!words) return undefined;
      // The first reported side names the pair first; its other side's copy is the same headline in reverse
      const [a, b] = [nameOf(event.nationId), nameOf(event.targetId)];
      const reverse = words(b, a);
      if (seen.includes(reverse)) return undefined;
      return words(a, b);
    }
    case "province-taken": {
      const [province, from] = [nameOf(event.provinceId), nameOf(event.fromId)];
      // A minor's one province bears its name: "Valdoria Takes Arvelia"
      return province === from ? `${nameOf(event.nationId)} Takes ${province}` : `${nameOf(event.nationId)} Takes ${province} from ${from}`;
    }
    case "minor-colonised":
      return `${nameOf(event.minorId)} Becomes a Colony of ${nameOf(event.nationId)}`;
    case "nation-fallen":
      return `${nameOf(event.fallenId)} Has Fallen`;
    case "council-met":
      return event.winnerId ? `Council of Governors Elects ${nameOf(event.winnerId)}` : "Council of Governors Elects No One";
    default:
      return undefined;
  }
}

const TREATY = {
  peace: (a: string, b: string) => `Peace Between ${a} and ${b}`,
  alliance: (a: string, b: string) => `Alliance Formed Between ${a} and ${b}`,
  pact: (a: string, b: string) => `${a} and ${b} Sign a Pact`,
} as const;

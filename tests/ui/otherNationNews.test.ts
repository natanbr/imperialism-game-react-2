// FR-654 (play-test 2026-11-28, P3): another nation's news line speaks of that nation, not of us. The play-test read
// "Valdoria: Nobody sold us 1 Steel; the money is back." in Testland's news, where "us" reads as Testland. The player's
// own lines keep the first person.
import { describe, expect, it } from 'vitest';
import { newsLines } from '@/components/gameText';
import type { GameEvent } from '@/engine';
import { MaterialType, ResourceType } from '@/types/Resource';


const N1 = 'nation-1';
const N2 = 'nation-2';
const NAMES: Record<string, string> = { [N1]: 'Testland', [N2]: 'Valdoria', 'minor-1': 'Arvelia', 'minor-3': 'Lorran' };
const nameOf = (id: string) => NAMES[id] ?? id;

describe('FR-654 other nations\' news in the third person', () => {
  it('each line that says "us", "our" or "we" for its own nation names it "it" or "its" under another nation', () => {
    const theirs: GameEvent[] = [
      { type: 'bid-unfilled', nationId: N2, commodity: MaterialType.Steel, amount: 1 },
      { type: 'offer-missed', nationId: N2, counterpartyId: 'minor-1', commodity: ResourceType.Coal, amount: 2, reason: 'no-hold' },
      { type: 'overture-refused', nationId: N2, overture: 'alliance', targetId: 'minor-1' },
      { type: 'recruits-refunded', nationId: N2, regiment: 'regulars', count: 2 },
      { type: 'minor-colonised', nationId: N2, minorId: 'minor-3' },
      { type: 'grant-stopped', nationId: N2, targetId: 'minor-1', amount: 1000, reason: 'withdrawn' },
      { type: 'relation-changed', nationId: N2, otherId: 'minor-1', from: 4, to: 3, wars: [{ aggressorId: N2, targetId: 'minor-3' }, { aggressorId: 'minor-1', targetId: N2 }] },
    ] as GameEvent[];
    const lines = newsLines(theirs, N1, nameOf);
    expect(lines).toEqual([
      'Valdoria: Nobody sold it 1 Steel; its money is back.',
      'Valdoria: Arvelia wanted to sell it 2 Coal: no free hold.',
      'Valdoria: Arvelia refused its alliance.',
      expect.stringMatching(/^Valdoria: 2 .+ not raised: its capital province is lost\. Their cost is refunded\.$/),
      'Valdoria: Lorran is now its colony.',
      'Valdoria: Grant to Arvelia stopped: it was withdrawn.',
      expect.stringMatching(/^Valdoria: Relations with Arvelia: .+ \(its war on Lorran and Arvelia's war on it\)\.$/),
    ]);
    for (const line of lines) expect(line).not.toMatch(/\b(us|our|we)\b/i);
  });

  it('the same events of the player keep the first person', () => {
    const ours = [
      { type: 'bid-unfilled', nationId: N1, commodity: MaterialType.Steel, amount: 1 },
      { type: 'minor-colonised', nationId: N1, minorId: 'minor-3' },
    ] as GameEvent[];
    expect(newsLines(ours, N1, nameOf)).toEqual(['Nobody sold us 1 Steel; the money is back.', 'Lorran is now our colony.']);
  });
});

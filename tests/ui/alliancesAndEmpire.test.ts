// FR-745: what the player sees of FR-740 to FR-743: the Join the Empire overture on a minor's row with its help line, the
// Accept Offer sentences of an intervention and a defence demand, and the news lines.
import { describe, it, expect } from 'vitest';
import { diplomacyRows, offerEffectText, proposalText } from '@/components/diplomacy/diplomacyView';
import { eventText, otherNationEventText } from '@/components/gameText';
import { newGame, type Proposal } from '@/engine';
import type { GameState } from '@/types/GameState';
import { setPair } from '../engine/fixtures';

const N1 = 'nation-1';
const N2 = 'nation-2';
const ARVELIA = 'minor-1';
const NAMES: Record<string, string> = { [N1]: 'Testland', [N2]: 'Valdoria', [ARVELIA]: 'Arvelia', 'nation-3': 'Ostmark' };
const nameOf = (id: string) => NAMES[id] ?? id;
const start = (): GameState => newGame({ seed: 1, world: 'continent' });
const row = (s: GameState, id: string) => diplomacyRows(s, N1).find((r) => r.id === id)!;
const empire = (s: GameState) => row(s, ARVELIA).overtures.find((o) => o.name === 'Join the Empire')!;

describe('FR-745 Join the Empire on the Diplomacy screen', () => {
  it('FR-745 FR-740 a minor\'s row offers Join the Empire last; a Great Power\'s does not', () => {
    const s = start();
    expect(row(s, ARVELIA).overtures.map((o) => o.label)).toEqual(['Consulate ($500)', 'Embassy ($5,000)', 'Pact', 'Declare war', 'Propose peace', 'Join the Empire']);
    expect(row(s, N2).overtures.map((o) => o.label)).not.toContain('Join the Empire');
  });

  // FR-1164 (J11, OC-45): open below dark green too; the minor refuses it at End Turn
  it('FR-745 FR-740 FR-1164 its help line names what it needs and does; open below dark green and at it', () => {
    const s = setPair(start(), N1, ARVELIA, { consulates: [N1], embassies: [N1], points: 79 });
    expect(empire(s).help).toBe('Free: needs our embassy; at End Turn Arvelia accepts only at dark green relations (level 9 of 9), else it remains independent; accepting, it becomes our colony, keeping its land, and trades with us alone.');
    expect(empire(s).refusal).toBeUndefined();
    expect(empire(setPair(s, N1, ARVELIA, { points: 80 })).refusal).toBeUndefined();
    expect(empire(setPair(s, N1, ARVELIA, { embassies: [], points: 89 })).refusal).toBe('we need an embassy there first');
  });
});

describe('FR-745 Accept Offer for an intervention and a defence demand', () => {
  const intervention: Proposal = { id: 'proposal-1-1', fromId: ARVELIA, toId: N1, kind: 'intervention', turn: 1, aggressorId: N2 };
  const defence: Proposal = { id: 'proposal-1-2', fromId: 'nation-3', toId: N1, kind: 'defence', turn: 1, aggressorId: N2 };
  const withOstmark = (): GameState => {
    const s = start();
    return { ...s, nations: [...s.nations, { ...s.nations[1], id: 'nation-3', name: 'Ostmark' }] };
  };

  it('FR-745 FR-742 the intervention sentence and what accepting does', () => {
    const s = start();
    expect(proposalText(s, intervention)).toBe('Valdoria has invaded Arvelia, which asks for our protection. Do we intervene?');
    expect(offerEffectText(s, intervention)).toBe("Accepting declares war on Valdoria and makes Arvelia our colony at End Turn. Valdoria's armies may still take its capital in this End Turn's battles, and the colony passes with it: only our regiments can hold it. Refusing changes nothing.");
  });

  it('FR-745 FR-743 the defence demand and what refusing costs', () => {
    const s = withOstmark();
    expect(proposalText(s, defence)).toBe('Valdoria has declared war on our ally Ostmark. Do we honour our alliance and declare war on Valdoria?');
    expect(offerEffectText(s, defence)).toBe('Accepting declares war on Valdoria at End Turn. Refusing ends the alliance and costs 20 relation points with every country.');
  });

  it('FR-745 the proposer\'s panel lists the plea with Accept and Reject', () => {
    const s = { ...start(), turn: 2, proposals: [{ ...intervention }] };
    const offers = row(s, ARVELIA).offers;
    expect(offers.map((o) => o.text)).toEqual(['Arvelia asks for our protection']);
    expect(offers[0].accept.order).toEqual({ kind: 'answerProposal', nationId: N1, proposalId: intervention.id, accept: true });
  });
});

describe('FR-745 news lines', () => {
  it.each([
    [{ type: 'overture-done', nationId: N1, overture: 'empire', targetId: ARVELIA }, 'Arvelia joined our Empire.'],
    [{ type: 'minor-colonised', nationId: N1, minorId: ARVELIA, how: 'joined' }, 'Arvelia is now our colony, keeping its land.'],
    [{ type: 'minor-colonised', nationId: N1, minorId: ARVELIA, how: 'intervention' }, 'Arvelia is under our protection: it is now our colony.'],
    [{ type: 'proposal-received', nationId: N1, fromId: ARVELIA, proposalId: 'p', kind: 'intervention', aggressorId: N2 }, 'Valdoria invaded Arvelia, which asks for our protection.'],
    [{ type: 'proposal-received', nationId: N1, fromId: 'nation-3', proposalId: 'p', kind: 'defence', aggressorId: N2 }, 'Valdoria declared war on our ally Ostmark, which calls on us to defend it.'],
    [{ type: 'alliance-broken', nationId: N1, allyId: 'nation-3', refuserId: N1, reason: 'refused-defence' }, 'Alliance with Ostmark ended: we did not defend Ostmark.'],
    [{ type: 'alliance-broken', nationId: N1, allyId: 'nation-3', refuserId: 'nation-3', reason: 'separate-peace' }, 'Alliance with Ostmark ended: Ostmark made a separate peace.'],
    [{ type: 'overture-failed', nationId: N1, overture: 'empire', targetId: ARVELIA, reason: 'relations-too-low', refund: 0 }, 'Arvelia remains independent: our relations are not yet dark green.'],
  ] as const)('FR-745 %o', (event, line) => {
    expect(eventText(event as never, nameOf)).toBe(line);
  });

  it('FR-745 another nation\'s colony by protection reads in the third person', () => {
    expect(otherNationEventText({ type: 'minor-colonised', nationId: N2, minorId: ARVELIA, how: 'intervention' }, nameOf)).toBe('Arvelia is under its protection: it is now its colony.');
  });
});

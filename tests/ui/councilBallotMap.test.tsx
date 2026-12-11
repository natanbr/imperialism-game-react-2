// @vitest-environment jsdom
// J5 (FR-1160, FR-1161; OC-30, rules 11 §8.1, §8.2): the Council vote screen's ballot map, a flag per voting province;
// the Rankings' Council Projection and Interior Strength.
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { CouncilModal } from '@/components/CouncilModal';
import { StatsDialog } from '@/components/HUD/StatsDialog';
import { councilVote, interiorStrength, type CouncilMetEvent } from '@/engine';
import { useGameStore } from '@/store/rootStore';
import { projectRankings } from '@/store/rankHistory';
import type { GameState } from '@/types/GameState';
import { N1, N2, setPair } from '../engine/fixtures';
import { continent, SUNDMARK } from '../engine/armyFixtures';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();

function meeting(s: GameState): CouncilMetEvent {
  const vote = councilVote(s)!;
  return { type: 'council-met', turn: 10, year: 1817, ...vote };
}

function open(s: GameState) {
  useGameStore.setState({ ...useGameStore.getInitialState(), game: s, activeNationId: N1, councilShown: meeting(s) });
  return render(<CouncilModal />);
}

describe('FR-1161 the ballot map', () => {
  it('FR-1161 every province drawn; a flag in the nominee\'s colour on each province that voted, none on an abstaining one', () => {
    const s = setPair(continent('world'), SUNDMARK, N1, { points: 60 });
    open(s);
    const map = within(screen.getByRole('dialog', { name: 'Council of Governors' })).getByRole('group', { name: 'Ballot map' });
    const provinces = map.querySelectorAll('[data-province]');
    expect(provinces).toHaveLength(s.provinces.length);
    const flags = [...map.querySelectorAll('[data-ballot-for]')];
    // 4 + 4 Controlled and Sundmark for Testland; Arvelia, Lorran and Pellis abstain
    expect(flags).toHaveLength(9);
    expect(flags.filter(f => f.getAttribute('data-ballot-for') === N1)).toHaveLength(5);
    expect(flags.filter(f => f.getAttribute('data-ballot-for') === N2)).toHaveLength(4);
    expect(map.querySelector('[data-ballot-province="province-minor-2"]')?.getAttribute('data-ballot-for')).toBe(N1);
    expect(map.querySelector('[data-ballot-province="province-minor-1"]')).toBeNull();
    const labels = [...provinces].map(p => p.getAttribute('aria-label'));
    expect(labels).toContain('Sundmark: voted for Testland');
    expect(labels).toContain('Arvelia: abstained');
  });
});

describe('FR-1158 the nomination line of an original-Council game', () => {
  it('FR-1158 names the Council Projection with the marker, FR-291\'s weights without it', () => {
    const s = continent('world');
    const line = () => screen.getByTestId('council-nominated').textContent;
    const { unmount } = open({ ...s, originalCouncil: true });
    expect(line()).toContain('highest Council Projection (interior, diplomatic and military strength');
    unmount();
    open(s);
    expect(line()).toContain('(score + 100 a province + 10 a strength point)');
  });
});

describe('FR-1160 Rankings: Council Projection and Interior Strength', () => {
  it('FR-1160 the measures list names both beside the Council standing; they rank by FR-1157 and FR-1156', () => {
    const s = { ...continent('world'), turn: 2 };
    const better = { ...s, nations: s.nations.map(n => (n.id === N2 ? { ...n, transportCapacity: n.transportCapacity + 9 } : n)) };
    const record = projectRankings(better, [], 1);
    expect(interiorStrength(better, N2)).toBeGreaterThan(interiorStrength(better, N1));
    expect(record.places.interior).toEqual([{ nationId: N2, place: 1 }, { nationId: N1, place: 2 }]);
    expect(record.places.projection).toEqual([{ nationId: N2, place: 1 }, { nationId: N1, place: 2 }]);
    useGameStore.setState({ ...useGameStore.getInitialState(), game: better, rankHistory: [record] });
    render(<StatsDialog onClose={() => {}} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Rankings' }));
    const measure = within(screen.getByRole('tabpanel', { name: 'Rankings' })).getByLabelText('Measure') as HTMLSelectElement;
    const names = [...measure.options].map(o => o.textContent);
    expect(names).toEqual(expect.arrayContaining(['Council standing', 'Council Projection', 'Interior Strength']));
  });
});

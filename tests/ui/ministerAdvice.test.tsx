// @vitest-environment jsdom
// FR-658 to FR-660, NR-043 (M18p): advice from the ministers in the Imperial Times (rules 08 "Defense Minister advice":
// "Strengthen the Army" when a rival army is more than twice ours, "Capitol in Danger!" when hostile forces stronger than
// the capital garrison border it; rules 07: "Prepare for Battle ... Diplomacy has failed" when a power declares war on us).
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { NewsPanel } from '@/components/HUD/index';
import { ImperialTimesModal } from '@/components/ImperialTimesModal';
import { ministerAdvice } from '@/components/news/ministerAdvice';
import { useGameStore } from '@/store/rootStore';
import { adjacentProvinces, militaryStrength, transferProvince, type GameEvent } from '@/engine';
import type { GameState } from '@/types/GameState';
import { ARVELIA, NE2, SW1, addRegiments, clearArmy, continent } from '../engine/armyFixtures';
import { setPair } from '../engine/fixtures';
import { text } from './domText';

const N1 = 'nation-1';
const N2 = 'nation-2';
const titles = (s: GameState, events: GameEvent[] = []) => ministerAdvice(s, N1, events).map((a) => a.title);

afterEach(cleanup);

describe('FR-658 Prepare for Battle', () => {
  it('a Great Power declared war on us last turn: "Prepare for Battle", naming it; our own declaration or a war on another gives none', () => {
    const war = { type: 'war-declared', nationId: N2, targetId: N1, startsTurn: 2 } as GameEvent;
    const advice = ministerAdvice(continent(), N1, [war]);
    expect(advice).toEqual([{ minister: 'Foreign Minister', title: 'Prepare for Battle', text: 'Diplomacy has failed: Valdoria has declared war on us.' }]);
    expect(titles(continent(), [{ type: 'war-declared', nationId: N1, targetId: N2, startsTurn: 2 } as GameEvent])).toEqual([]);
    expect(titles(continent(), [{ type: 'war-declared', nationId: N2, targetId: ARVELIA, startsTurn: 2 } as GameEvent])).toEqual([]);
  });
});

describe('FR-659 Strengthen the Army', () => {
  it('a rival army more than twice ours (FR-204 strength): "Strengthen the Army"; exactly twice: none', () => {
    const start = continent();
    expect(militaryStrength(start, N1)).toBe(militaryStrength(start, N2));
    expect(titles(start)).toEqual([]);
    // Valdoria's start army doubled: exactly twice, no advice
    const twice = addRegiments(start, N2, NE2, ['regulars', 'regulars', 'artillery']);
    expect(militaryStrength(twice, N2)).toBe(2 * militaryStrength(twice, N1));
    expect(titles(twice)).toEqual([]);
    const more = addRegiments(twice, N2, NE2, ['regulars']);
    expect(ministerAdvice(more, N1, [])).toEqual([
      { minister: 'Defense Minister', title: 'Strengthen the Army', text: "Valdoria's army is more than twice the size of ours." },
    ]);
  });

  it('a third power with no army gives no advice, and we with no army against any army get it', () => {
    let s = continent();
    for (const a of s.armies.filter((x) => x.ownerId === N1)) s = clearArmy(s, N1, a.provinceId);
    expect(militaryStrength(s, N1)).toBe(0);
    expect(titles(s)).toEqual(['Strengthen the Army']);
  });
});

describe('FR-660 Capitol in Danger!', () => {
  // Valdoria holds a province next to our capital province (as after a conquest) and stands its regiments there
  const nextDoor = (s: GameState) => adjacentProvinces(s, SW1)[0]!;
  const valdoriaNextDoor = (s: GameState, regiments: number) => {
    const next = nextDoor(s);
    return addRegiments(clearArmy(transferProvince(s, next.id, N2), N1, next.id), N2, next.id, Array(regiments).fill('regulars'));
  };
  const atWar = (s: GameState) => setPair(s, N1, N2, { war: { aggressors: [N2], since: 1 } });

  it('Valdoria at war with us, stronger next to our capital than its garrison: "Capitol in Danger!", naming both provinces', () => {
    const s = atWar(valdoriaNextDoor(continent(), 12));
    expect(ministerAdvice(s, N1, []).find((a) => a.title === 'Capitol in Danger!')).toEqual({
      minister: 'Defense Minister', title: 'Capitol in Danger!',
      text: `Hostile forces in ${nextDoor(s).name} outnumber our garrison in Testland South-West.`,
    });
  });

  it('the same forces without a war, or one regiment at war: no danger', () => {
    expect(titles(valdoriaNextDoor(continent(), 12))).not.toContain('Capitol in Danger!');
    expect(titles(atWar(valdoriaNextDoor(continent(), 1)))).not.toContain('Capitol in Danger!');
  });
});

describe('NR-043 advice in the paper', () => {
  it('a turn with advice and no headline: the News line reads "The Imperial Times: advice from our ministers"; the paper shows the advice', () => {
    const game = addRegiments(continent(), N2, NE2, Array(6).fill('regulars'));
    useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1, eventLog: [{ turn: 3, year: 1815, events: [], treasuries: {} } as never] });
    const before = useGameStore.getState().game;
    render(<><NewsPanel /><ImperialTimesModal /></>);
    fireEvent.click(screen.getByRole('button', { name: 'The Imperial Times: advice from our ministers' }));
    const paper = screen.getByRole('dialog', { name: 'The Imperial Times' });
    const advice = within(paper).getByRole('region', { name: 'Advice from our ministers' });
    expect(text(advice)).toContain('Defense Minister: Strengthen the Army');
    expect(text(advice)).toContain("Valdoria's army is more than twice the size of ours.");
    // FR-932: each line shows its minister's portrait, decorative (the line names him)
    expect(within(advice).getAllByTestId('advice-minister').map((img) => [img.getAttribute('data-art'), img.getAttribute('alt')])).toEqual([['ui/defense-minister.png', '']]);
    expect(useGameStore.getState().game).toBe(before);
  });

  it('headlines and advice: "The Imperial Times: 1 headline and advice from our ministers"', () => {
    const game = addRegiments(continent(), N2, NE2, Array(6).fill('regulars'));
    const war = [{ type: 'war-declared', nationId: N2, targetId: ARVELIA, startsTurn: 4 }] as GameEvent[];
    useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1, eventLog: [{ turn: 3, year: 1815, events: war, treasuries: {} } as never] });
    render(<NewsPanel />);
    expect(screen.getByRole('button', { name: 'The Imperial Times: 1 headline and advice from our ministers' })).toBeTruthy();
  });
});

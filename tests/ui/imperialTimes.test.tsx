// @vitest-environment jsdom
// FR-656, FR-657, NR-042 (M18o): the Imperial Times, the original's newspaper of world headlines (rules 11 section 3.5):
// wars, treaties, conquests, colonies, fallen powers and the Council, from the last resolved turn's public events,
// read from a line at the top of the News.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { NewsPanel } from '@/components/HUD/index';
import { ImperialTimesModal } from '@/components/ImperialTimesModal';
import { imperialTimesHeadlines } from '@/components/news/imperialTimes';
import { useGameStore } from '@/store/rootStore';
import { councilVote, type GameEvent } from '@/engine';
import { MaterialType } from '@/types/Resource';
import { continent } from '../engine/armyFixtures';
import { text } from './domText';

const N1 = 'nation-1';
const N2 = 'nation-2';
const NAMES: Record<string, string> = { [N1]: 'Testland', [N2]: 'Valdoria', 'minor-1': 'Arvelia', 'minor-2': 'Sundmark', 'p-ne': 'Valdoria North-East' };
const nameOf = (id: string) => NAMES[id] ?? id;

afterEach(cleanup);

describe('FR-656 the headlines', () => {
  it('wars, treaties, conquests, colonies, a fallen power and the Council make headlines, each once, in event order', () => {
    const events = [
      { type: 'goods-produced', nationId: N2, output: MaterialType.Lumber, amount: 3 },
      { type: 'overture-done', nationId: N2, overture: 'consulate', targetId: 'minor-2' },
      { type: 'war-declared', nationId: N2, targetId: 'minor-1', startsTurn: 4 },
      { type: 'overture-done', nationId: N1, overture: 'peace', targetId: N2 },
      { type: 'overture-done', nationId: N2, overture: 'peace', targetId: N1 },
      { type: 'overture-done', nationId: N1, overture: 'alliance', targetId: 'minor-2' },
      { type: 'overture-done', nationId: N2, overture: 'pact', targetId: 'minor-1' },
      { type: 'province-taken', nationId: N2, provinceId: 'minor-1', fromId: 'minor-1' },
      { type: 'province-taken', nationId: N1, provinceId: 'p-ne', fromId: N2 },
      { type: 'minor-colonised', nationId: N2, minorId: 'minor-1' },
      { type: 'nation-fallen', nationId: N1, fallenId: N2 },
    ] as GameEvent[];
    expect(imperialTimesHeadlines(events, nameOf)).toEqual([
      'Valdoria Declares War on Arvelia!',
      'Peace Between Testland and Valdoria',
      'Alliance Formed Between Testland and Sundmark',
      'Valdoria and Arvelia Sign a Pact',
      'Valdoria Takes Arvelia',
      'Testland Takes Valdoria North-East from Valdoria',
      'Arvelia Becomes a Colony of Valdoria',
      'Valdoria Has Fallen',
    ]);
  });

  it('the Council: the winner, or no winner', () => {
    const vote = councilVote(continent())!;
    const none = { type: 'council-met', turn: 10, year: 1817, ...vote, winnerId: undefined } as GameEvent;
    const won = { type: 'council-met', turn: 10, year: 1817, ...vote, winnerId: N2 } as GameEvent;
    expect(imperialTimesHeadlines([none], nameOf)).toEqual(['Council of Governors Elects No One']);
    expect(imperialTimesHeadlines([won], nameOf)).toEqual(['Council of Governors Elects Valdoria']);
  });

  it('a turn of production, trade and consulates has no headline', () => {
    const events = [
      { type: 'goods-produced', nationId: N1, output: MaterialType.Lumber, amount: 3 },
      { type: 'overture-done', nationId: N1, overture: 'embassy', targetId: N2 },
      { type: 'army-upkeep', nationId: N2, amount: 100 },
    ] as GameEvent[];
    expect(imperialTimesHeadlines(events, nameOf)).toEqual([]);
  });
});

function showNews(events: GameEvent[]) {
  useGameStore.setState({
    ...useGameStore.getInitialState(),
    game: continent(),
    activeNationId: N1,
    eventLog: [{ turn: 3, year: 1815, events, treasuries: {} } as never],
  });
  return render(<><NewsPanel /><ImperialTimesModal /></>);
}

describe('FR-657 the paper, read from the News', () => {
  const WAR = [{ type: 'war-declared', nationId: N2, targetId: 'minor-1', startsTurn: 4 }, { type: 'army-upkeep', nationId: N1, amount: 100 }] as GameEvent[];

  it('a turn with headlines: the News starts with "The Imperial Times: 1 headline", which opens the paper dated with that turn', () => {
    showNews(WAR);
    const list = screen.getByTestId('news-list');
    const first = within(list).getAllByRole('listitem')[0];
    const button = within(first).getByRole('button', { name: 'The Imperial Times: 1 headline' });
    fireEvent.click(button);
    const paper = screen.getByRole('dialog', { name: 'The Imperial Times' });
    expect(text(within(paper).getByTestId('imperial-times-date'))).toBe('Fall 1815');
    expect(within(paper).getAllByRole('listitem').map(text)).toEqual(['Valdoria Declares War on Arvelia!']);
    fireEvent.click(within(paper).getByRole('button', { name: 'Close the Imperial Times' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a Council turn: the Council line stays first (FR-306), the paper line follows it', () => {
    const council = { type: 'council-met', turn: 10, year: 1817, ...councilVote(continent())!, winnerId: undefined } as GameEvent;
    showNews([council, ...WAR]);
    const lines = within(screen.getByTestId('news-list')).getAllByRole('listitem').map(text);
    expect(lines[0]).toMatch(/^Council of Governors:/);
    expect(lines[1]).toBe('The Imperial Times: 2 headlines');
  });

  it('a turn with no headline has no paper line', () => {
    showNews([{ type: 'army-upkeep', nationId: N1, amount: 100 }] as GameEvent[]);
    expect(screen.queryByRole('button', { name: /Imperial Times/ })).toBeNull();
  });

  it('NR-042 opening and closing the paper changes no game state and counts as an open dialog', () => {
    showNews(WAR);
    const before = useGameStore.getState().game;
    fireEvent.click(screen.getByRole('button', { name: /^The Imperial Times/ }));
    expect(useGameStore.getState().isImperialTimesOpen).toBe(true);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(useGameStore.getState().isImperialTimesOpen).toBe(false);
    expect(useGameStore.getState().game).toBe(before);
  });
});

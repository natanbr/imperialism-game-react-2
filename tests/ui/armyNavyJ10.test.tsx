// @vitest-environment jsdom
// J10 on the screens: the squadron's aggression in Fleet operations (FR-1197, FR-1116), the Admiral's reward card
// (FR-1194), the news of regrown militia and of a battle refused (FR-1191, FR-1196), and the Army screen's march into a
// colony (FR-1192).
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { newHomeSquadron, WARSHIPS } from '@/definisions/ships';
import { SquadronPanel } from '@/components/navy/SquadronPanel';
import { RewardModal } from '@/components/RewardModal';
import { rewardCard } from '@/components/news/rewardCards';
import { eventText, newsLines } from '@/components/gameText';
import { farTargets, moveKindTo } from '@/components/army/moveChoice';
import { isRewardFor, type RewardEvent } from '@/store/controls/rewardQueue';
import { useGameStore } from '@/store/rootStore';
import type { GameEvent, Order } from '@/engine';
import type { GameState } from '@/types/GameState';
import type { Ship } from '@/types/Navy';
import { ARVELIA, ARVELIA_P, continent, NE1, SW1 } from '../engine/armyFixtures';
import { setPair } from '../engine/fixtures';
import { text } from './domText';

const N1 = 'nation-1';
const N2 = 'nation-2';
afterEach(cleanup);

const frigate = (n: number): Ship => ({ ...WARSHIPS.frigate, id: `${N1}-0-frigate-${n}`, experience: 0 });
const withSquadron = (): GameState => {
  const game = continent();
  return { ...game, fleets: [newHomeSquadron(game.nations[0], [frigate(1), frigate(2)])] };
};

describe('FR-1197 the aggression choice in Fleet operations', () => {
  it('FR-1197 three settings, each with its one line; Normal checked; picking High sends setFleetAggression', () => {
    const game = withSquadron();
    const sent: Order[] = [];
    render(<SquadronPanel game={game} nation={game.nations[0]} fleet={game.fleets[0]} submitOrder={o => sent.push(o)} />);
    const group = within(screen.getByRole('group', { name: 'Aggression' }));
    const radios = group.getAllByRole('radio') as HTMLInputElement[];
    expect(radios.map(r => [r.value, r.checked])).toEqual([['low', false], ['normal', true], ['high', false]]);
    expect(radios.map(r => text(r.closest('label')!))).toEqual([
      'Low Avoids battle and slips away from slower enemies; fights only when cornered.',
      'Normal Seeks battle with an enemy squadron no stronger than itself; fights back when attacked.',
      'High Always fights an enemy squadron it meets.',
    ]);
    fireEvent.click(radios[2]);
    expect(sent).toEqual([{ kind: 'setFleetAggression', nationId: N1, fleetId: game.fleets[0].id, aggression: 'high' }]);
  });

  it('FR-1197 through the store the squadron\'s aggression changes at once', () => {
    useGameStore.setState({ ...useGameStore.getInitialState(), game: withSquadron(), activeNationId: N1 });
    const { game, submitOrder } = useGameStore.getState();
    render(<SquadronPanel game={game} nation={game.nations[0]} fleet={game.fleets[0]} submitOrder={submitOrder} />);
    fireEvent.click(screen.getByRole('radio', { name: /^Low/ }));
    expect(useGameStore.getState().game.fleets[0].aggression).toBe('low');
  });
});

describe('FR-1197 the aggression choice is disabled when the engine would refuse it', () => {
  const fieldset = (game: GameState) => {
    render(<SquadronPanel game={game} nation={game.nations[0]} fleet={game.fleets[0]} submitOrder={() => undefined} />);
    return screen.getByRole('group', { name: 'Aggression' }) as HTMLFieldSetElement;
  };

  it('FR-1197 enabled in a running game; disabled after the game is over, and for a squadron with no ships', () => {
    const open = withSquadron();
    expect(fieldset(open).disabled).toBe(false);
    cleanup();

    const over: GameState = { ...open, gameOver: { turn: 40, year: 1824, scores: [] } as unknown as GameState['gameOver'] };
    const ended = fieldset(over);
    expect(ended.disabled).toBe(true);
    expect((within(ended).getAllByRole('radio') as HTMLInputElement[]).every(r => r.matches(':disabled'))).toBe(true);
    cleanup();

    const empty: GameState = { ...open, fleets: [{ ...open.fleets[0], ships: [] }] };
    expect(fieldset(empty).disabled).toBe(true);
  });
});

describe('FR-1194 the Admiral\'s reward card', () => {
  const AWARD: RewardEvent = { type: 'admiral-awarded', nationId: N1, fleetId: 'fleet-x', name: '1st Admiral' };
  it('FR-1194 the Defense Minister\'s card, private to us; the pop-up shows it', () => {
    const card = rewardCard(AWARD, id => id);
    expect(card).toMatchObject({ minister: 'Defense Minister', title: 'An Admiral for the Fleet', picture: { kind: 'admiral' } });
    expect(card.text).toContain('Five Ships-of-the-Line have earned us an Admiral');
    expect(isRewardFor(N1)(AWARD)).toBe(true);
    expect(isRewardFor(N2)(AWARD)).toBe(false);
    expect(newsLines([{ ...AWARD, nationId: N2 }], N1, id => id)).toEqual([]);
    useGameStore.setState({ ...useGameStore.getInitialState(), game: continent(), activeNationId: N1, rewardQueue: [AWARD] });
    render(<RewardModal />);
    expect(text(within(screen.getByRole('dialog', { name: 'An Admiral for the Fleet' })).getByTestId('reward-text'))).toContain('1st Admiral');
  });
});

describe('FR-1191, FR-1196 the news', () => {
  const nameOf = (id: string) => ({ [N1]: 'Testland', [N2]: 'Valdoria', [NE1]: 'Testland North-East', [SW1]: 'Testland South-West', 'province-minor-2': 'Sundmark' } as Record<string, string>)[id] ?? id;
  it('FR-1191 our militia regrown, named by province; a rival\'s is private', () => {
    const grown: GameEvent = { type: 'militia-regrown', nationId: N1, provinceIds: [NE1, SW1], count: 2 };
    expect(eventText(grown, nameOf)).toBe('Militia regrew in Testland North-East, Testland South-West: 2 regiments.');
    expect(newsLines([{ ...grown, nationId: N2 }], N1, nameOf)).toEqual([]);
  });

  it('FR-1196 a refused battle and a stand-off', () => {
    const at = { provinceId: 'province-minor-2', seaId: '0-0', nationIds: [N1, N2] as [string, string] };
    expect(eventText({ type: 'naval-battle-avoided', ...at, withdrawnId: N1 }, nameOf))
      .toBe('Testland\'s squadron refused battle with Valdoria\'s off Sundmark and returned to its berth.');
    expect(newsLines([{ type: 'naval-battle-avoided', ...at }], N1, nameOf))
      .toEqual(['The squadrons of Testland and Valdoria met off Sundmark and did not engage.']);
  });
});

describe('FR-1192 the Army screen\'s moves into a colony', () => {
  it('FR-1192 our colony\'s bordering province is a march; a far one by rail; a free minor\'s is an attack', () => {
    const s = continent();
    const colony = { ...s, minorNations: s.minorNations.map(m => (m.id === ARVELIA ? { ...m, colonyOf: N1 } : m)) };
    // FR-1627: at war with it; at peace it is left alone
    expect(moveKindTo(setPair(s, N1, ARVELIA, { war: { since: 1, aggressors: [N1] } }), N1, NE1, ARVELIA_P)).toBe('attack');
    expect(moveKindTo(s, N1, NE1, ARVELIA_P)).toBeUndefined();
    expect(moveKindTo(colony, N1, NE1, ARVELIA_P)).toBe('walk');
    expect(moveKindTo(colony, N1, SW1, ARVELIA_P)).toBe('rail');
    expect(farTargets(colony, N1, SW1).map(t => t.id)).toContain(ARVELIA_P);
  });
});

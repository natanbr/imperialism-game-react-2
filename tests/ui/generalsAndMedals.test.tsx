// @vitest-environment jsdom
// FR-713 (medals on the Army screen), FR-715 (Generals on the Army screen) and FR-716 (the General's reward card).
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ArmyModal } from '@/components/ArmyModal';
import { RewardModal } from '@/components/RewardModal';
import { rewardCard } from '@/components/news/rewardCards';
import { eventText, newsLines } from '@/components/gameText';
import { isRewardFor, type RewardEvent } from '@/store/controls/rewardQueue';
import { useGameStore } from '@/store/rootStore';
import type { GameState } from '@/types/GameState';
import type { General } from '@/types/Army';
import { continent, NE1, patchRegiment, SW1 } from '../engine/armyFixtures';
import { text } from './domText';

const N1 = 'nation-1';
afterEach(cleanup);

const withGenerals = (s: GameState, generals: General[]): GameState =>
  ({ ...s, nations: s.nations.map(n => (n.id === N1 ? { ...n, generals, generalsAwarded: generals.length } : n)) });
const open = (game: GameState) => {
  useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1, armyProvinceId: SW1 });
  render(<ArmyModal />);
  return within(screen.getByRole('dialog', { name: 'Army in Testland South-West' }));
};
const AWARD: RewardEvent = { type: 'general-awarded', nationId: N1, generalId: `general-${N1}-1`, name: '1st General', provinceId: SW1 };

describe('FR-713 medals on the Army screen', () => {
  it('a regiment with medals shows how many beside its name; one without shows none', () => {
    const dialog = open(patchRegiment(continent(), 'regiment-1', { medals: 2, victories: 6 }));
    expect(text(within(dialog.getByTestId('regiment-1st Regulars')).getByTestId('medals'))).toBe('2 medals');
    expect(within(dialog.getByTestId('regiment-2nd Regulars')).queryByTestId('medals')).toBeNull();
  });
});

describe('FR-715 Generals on the Army screen', () => {
  it('no Generals section without a General', () => {
    expect(open(continent()).queryByRole('region', { name: 'Generals' })).toBeNull();
  });

  it('one here commands; one elsewhere can be brought here at once', () => {
    const dialog = open(withGenerals(continent(), [{ id: `general-${N1}-1`, name: '1st General', provinceId: SW1 }, { id: `general-${N1}-2`, name: '2nd General', provinceId: NE1 }]));
    const section = within(dialog.getByRole('region', { name: 'Generals' }));
    expect(text(section.getByTestId('general-1st General'))).toBe('1st General commands here: our regiments fight with one more medal.');
    // FR-931: each General's row shows the pack's mounted General, decorative beside his name
    for (const name of ['1st General', '2nd General']) {
      const picture = within(section.getByTestId(`general-${name}`)).getByTestId('general-picture');
      expect([picture.getAttribute('data-art'), picture.getAttribute('alt')], name).toEqual(['army/general.png', '']);
    }
    expect(text(section.getByTestId('general-2nd General'))).toContain('2nd General is in Testland North-East.');
    fireEvent.click(section.getByRole('button', { name: 'Bring the 2nd General here' }));
    expect(useGameStore.getState().game.nations[0].generals!.map(g => g.provinceId)).toEqual([SW1, SW1]);
    expect(text(within(screen.getByRole('region', { name: 'Generals' })).getByTestId('general-2nd General'))).toContain('commands here');
  });
});

describe('FR-716 the General reward card', () => {
  it('the Defense Minister, the General and the province he waits in; only our own General makes a card', () => {
    expect(rewardCard(AWARD, id => (id === SW1 ? 'Testland South-West' : id))).toEqual({
      minister: 'Defense Minister',
      title: 'A General for the Army',
      text: 'The growth of our army has earned us a General. The 1st General waits in Testland South-West. The regiments he commands, defending his province or attacking from it, fight with one more medal. Move him from the Army screen.',
      picture: { kind: 'general' },
    });
    expect(isRewardFor(N1)(AWARD)).toBe(true);
    expect(isRewardFor('nation-2')(AWARD)).toBe(false);
  });

  it('the pop-up names the province from the game; the news line says the same', () => {
    useGameStore.setState({ ...useGameStore.getInitialState(), game: continent(), activeNationId: N1, rewardQueue: [AWARD] });
    render(<RewardModal />);
    const dialog = screen.getByRole('dialog', { name: 'A General for the Army' });
    expect(text(within(dialog).getByTestId('reward-text'))).toContain('waits in Testland South-West');
    // FR-931, FR-932: the pack's mounted General, and the Defense Minister's portrait beside his name
    expect(within(dialog).getByTestId('reward-picture').getAttribute('data-art')).toBe('army/general.png');
    expect(within(dialog).getByTestId('reward-minister').getAttribute('data-art')).toBe('ui/defense-minister.png');
    expect(eventText(AWARD, id => (id === SW1 ? 'Testland South-West' : id))).toBe('The growth of our army has earned us a General. The 1st General waits in Testland South-West.');
  });
});

describe('FR-722 a rival\'s General is private to it (review)', () => {
  it('the news shows our own General and withdrawal, and neither of a rival\'s', () => {
    const rival = { ...AWARD, nationId: 'nation-2', generalId: 'general-nation-2-1' };
    const withdrawn = { type: 'general-withdrawn', nationId: 'nation-2', name: '1st General', provinceId: SW1 } as const;
    expect(newsLines([AWARD], N1, id => id)).toHaveLength(1);
    expect(newsLines([rival, withdrawn], N1, id => id)).toEqual([]);
  });
});

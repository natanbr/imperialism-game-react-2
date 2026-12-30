// @vitest-environment jsdom
// FR-666: the screens' pictures from the 2026-11-28 pack batch: Diplomacy's controls, the Board of Trade's sides, the
// toasts and HUD warnings, the Council's steps, one picture per invention, the Shipyard's ships and the Fleet's marks.
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { CapitalModal } from '@/components/CapitalModal';
import { DiplomacyModal } from '@/components/DiplomacyModal';
import { Toasts } from '@/components/Toasts';
import {
  artFileOf,
  COUNCIL_ART,
  DIPLOMACY_ART,
  MARKET_ART,
  NAVAL_MARK_ART,
  NOTICE_ART,
  SHIP_ART,
  shipArt,
  technologyArt,
} from '@/components/art/inkArt';
import { TECHNOLOGIES } from '@/definisions/technologies';
import { SHIP_TYPES, WARSHIP_TYPES } from '@/definisions/ships';
import { useGameStore } from '@/store/rootStore';
import { newGame } from '@/engine';
import type { GameState } from '@/types/GameState';
import { N1 } from '../engine/fixtures';

afterEach(cleanup);

const arts = (root: HTMLElement): string[] => [...root.querySelectorAll('img[data-art]')].map((img) => img.getAttribute('data-art')!);

function show(state: GameState, ui: Partial<ReturnType<typeof useGameStore.getState>> = {}) {
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, ...ui });
}

describe('FR-666 the tables', () => {
  it('FR-666 every invention, overture and buildable ship has its own pack picture', () => {
    const techs = TECHNOLOGIES.map((t) => technologyArt(t.id));
    expect(techs.every(Boolean)).toBe(true);
    expect(new Set(techs).size).toBe(TECHNOLOGIES.length);
    expect(techs.map((u) => artFileOf(u!))).toContain('technology/highPressureSteamEngine.png');
    expect(technologyArt('notAnInvention')).toBeUndefined();
    for (const overture of ['consulate', 'embassy', 'pact', 'alliance', 'war', 'peace'] as const) {
      expect(artFileOf(DIPLOMACY_ART[overture])).toBe(`diplomacy/${overture}.png`);
    }
    const ships = [...SHIP_TYPES, ...WARSHIP_TYPES];
    expect(Object.keys(SHIP_ART).sort()).toEqual([...ships].sort());
    expect(artFileOf(shipArt('shipOfTheLine'))).toBe('navy/ship-of-the-line.png');
    // FR-737: and the Sea Battle report's three
    expect(Object.values(NAVAL_MARK_ART).map(artFileOf)).toEqual(['navy/marks/fleet.png', 'navy/marks/landing.png', 'navy/marks/blockade.png',
      'navy/marks/sea-battle.png', 'navy/marks/damaged.png', 'navy/marks/sunk.png']);
  });
});

describe('FR-666 the screens', () => {
  it('FR-666 the Technology dialog shows each of the 28 inventions with its picture', () => {
    show(newGame({ seed: 1 }), { isCapitalOpen: true });
    render(<CapitalModal />);
    fireEvent.click(screen.getByRole('button', { name: 'Technology' }));
    const dialog = screen.getByRole('dialog', { name: 'Invest in Technology' });
    const pictures = arts(dialog).filter((f) => f.startsWith('technology/'));
    expect(pictures.sort()).toEqual(TECHNOLOGIES.map((t) => `technology/${t.id}.png`).sort());
    // decorative: the names stay the text
    expect(within(dialog).getByText('Seed Drill').querySelector('img')?.getAttribute('alt')).toBe('');
  });

  it('FR-666 the Shipyard shows each ship it builds with its picture', () => {
    show(newGame({ seed: 1, world: 'continent' }), { isCapitalOpen: true });
    render(<CapitalModal />);
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Capital sections' })).getByRole('button', { name: 'Shipyard' }));
    const yard = screen.getByRole('region', { name: 'Shipyard' });
    const rows = within(yard).getAllByRole('listitem').filter((li) => li.querySelector('[data-testid^="shipyard-"]'));
    // the Clipper waits for Streamlined Hulls: a fresh game lists the Trader, the Indiaman and the two warships
    expect(rows.map((li) => arts(li).find((f) => f.startsWith('navy/')))).toEqual(
      ['trader', 'indiaman', 'frigate', 'shipOfTheLine'].map((s) => artFileOf(shipArt(s as 'trader')))
    );
  });

  it('FR-666 a toast shows its tone: the broken seal for an error, the letter for a note', () => {
    show(newGame({ seed: 1 }));
    render(<Toasts />);
    act(() => {
      useGameStore.getState().showToast('Refused', 'error');
      useGameStore.getState().showToast('Noted', 'info');
    });
    expect(arts(screen.getByTestId('toast-alerts'))).toEqual([artFileOf(NOTICE_ART.error)]);
    expect(arts(screen.getByTestId('toasts')).filter((f) => f === artFileOf(NOTICE_ART.info))).toHaveLength(1);
    expect(screen.getAllByTestId('toast-text').map((t) => t.textContent)).toEqual(expect.arrayContaining(['Refused', 'Noted']));
  });

  // Re-recorded by FR-1681 (2026-12-30): the scrolls, papers and ship tokens are drawn in code, one set for every size
  it('FR-666 FR-1681 Diplomacy: every action has its picture, none from the pack; the names stay the text', () => {
    show(newGame({ seed: 1, world: 'continent' }), { isDiplomacyOpen: true });
    render(<DiplomacyModal />);
    const dialog = screen.getByRole('dialog', { name: /^Diplomacy/ });
    // FR-1067: each picture is on its own screen tab
    const showScreen = (name: string) =>
      fireEvent.click(within(within(dialog).getByRole('tablist', { name: 'Diplomacy screens' })).getByRole('tab', { name }));
    showScreen('Diplomatic');
    const consulate = within(dialog).getAllByRole('button', { name: /^Consulate/ })[0];
    expect(consulate.querySelector('svg')).toBeTruthy();
    expect(arts(consulate)).toEqual([]);
    showScreen('Relationships');
    const grants = within(within(dialog).getByRole('group', { name: 'Grant' })).getAllByRole('button');
    for (const b of grants) expect(b.querySelector('svg')).toBeTruthy();
    showScreen('Trade');
    const policies = within(within(dialog).getByRole('group', { name: 'Trade policy' })).getAllByRole('button');
    for (const b of policies) expect(b.querySelector('svg')).toBeTruthy();
  });

  it('FR-666 the market and council tables name their pack files', () => {
    expect(Object.values(MARKET_ART).map(artFileOf)).toEqual(['market/buy.png', 'market/sell.png', 'market/price-up.png', 'market/price-down.png']); // FR-735: the price marks
    expect(Object.values(COUNCIL_ART).map(artFileOf)).toEqual(['council/ballot.png', 'council/vote-for.png', 'council/abstain.png']);
  });
});

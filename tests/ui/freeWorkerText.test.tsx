// @vitest-environment jsdom
// FR-1084 to FR-1089 (owner feedback 2026-12-10 on the preview): "it says can't train workers no free but I can see there
// is 1 free" — the City HUD's "1/12" counts labour points, a worker of a grade needs its whole labour free (a trained worker
// 2, an expert 4). The refusals now say so, the cost lists show the labour, the recipe equations show the free labour under
// the labour term, the Transport popup wears the City banner, and the banner's level and Upgrade icon read better.
import { describe, it, expect } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import { workerShortText } from '@/components/army/armouryView';
import { tradeSchoolGrid, universityGrid } from '@/components/city/unitGridView';
import { CityBuildingModal } from '@/components/city/CityBuildingModal';
import TransportAllocationModal from '@/components/TransportAllocationModal';
import { labourOf } from '@/engine/industry/productionPlan';
import { useGameStore } from '@/store/rootStore';
import type { GameState } from '@/types/GameState';
import { emptyWarehouse, game, N1, nationOf, setBuilding, setIndustry, setTreasury, setWarehouse } from '../engine/fixtures';
import { failOnActWarnings } from './actWarnings';
import { text } from './domText';

failOnActWarnings();

// The two-nation fixture: 4 untrained, 2 trained, 1 expert (12 labour). Standing orders that use all 12 (as industry.test.ts).
const allLabourCommitted = (s: GameState) =>
  setBuilding(setBuilding(setBuilding(setWarehouse(s, N1, { timber: 4, coal: 2, ironOre: 2, cotton: 4 }), N1, 'lumberMill', { orders: { lumber: 2 } }), N1, 'steelMill', { orders: { steel: 2 } }), N1, 'textileMill', { orders: { fabric: 2 } });
/** 11 labour (one untrained worker sick), 10 committed: 1 free, as the owner's HUD showed. */
const oneLabourFree = (s: GameState) =>
  setIndustry(setBuilding(allLabourCommitted(s), N1, 'textileMill', { orders: { fabric: 1 } }), N1, { sick: { untrained: 1, trained: 0, expert: 0 } });
const stocked = (s: GameState) => setTreasury(setWarehouse(s, N1, { paper: 10 }), N1, 20000);

describe('FR-1084 a refusal names why no worker is free, in the HUD\'s terms', () => {
  it('FR-1084 with 1 labour free: a trained worker needs 2, an expert 4 ("needs N free labour; 1 free")', () => {
    const s = oneLabourFree(game());
    const nation = nationOf(s, N1);
    expect(labourOf(nation, false).free).toBe(1);
    expect(workerShortText(nation, 'trained', false)).toBe('A trained worker needs 2 free labour; 1 free');
    expect(workerShortText(nation, 'expert', false)).toBe('An expert worker needs 4 free labour; 1 free');
  });

  it('FR-1084 none healthy: "No healthy trained worker (1 sick, 1 in training)"; none at all: "No trained worker"', () => {
    const s = setIndustry(game(), N1, { sick: { untrained: 0, trained: 1, expert: 0 }, training: { untrained: 0, trained: 1, expert: 0 } });
    expect(workerShortText(nationOf(s, N1), 'trained', false)).toBe('No healthy trained worker (1 sick, 1 in training)');
    const none = setIndustry(game(), N1, { workers: { untrained: 4, trained: 0, expert: 1 } });
    expect(workerShortText(nationOf(none, N1), 'trained', false)).toBe('No trained worker');
  });

  it('FR-1084 FR-1085 the University with 1 labour free: the Engineer refused with the labour reason, "Labour: 4 needed, 1 left" short', () => {
    const s = stocked(oneLabourFree(game()));
    const engineer = universityGrid(s, nationOf(s, N1)).items.find((i) => i.key === 'engineer')!;
    expect(engineer.more.refusal).toBe('An expert worker needs 4 free labour; 1 free');
    expect(engineer.inputs.at(-1)).toMatchObject({ key: 'labour', label: 'Labour', need: 4, left: 1 });
  });

  it('FR-1084 FR-1085 the Trade School with no labour free: "Training needs 1 free labour; 0 free"; with 1 free it trains', () => {
    const none = stocked(allLabourCommitted(game()));
    const refused = tradeSchoolGrid(none, nationOf(none, N1)).items.find((i) => i.key === 'trained')!;
    expect(refused.more.refusal).toBe('Training needs 1 free labour; 0 free');
    expect(refused.inputs.at(-1)).toMatchObject({ key: 'labour', need: 1, left: 0 });
    const one = stocked(oneLabourFree(game()));
    expect(tradeSchoolGrid(one, nationOf(one, N1)).items.find((i) => i.key === 'trained')!.more.order).toBeDefined();
  });

  it('FR-1084 the Trade School with every untrained worker sick: "No healthy untrained worker (4 sick) to train"', () => {
    const s = stocked(setIndustry(game(), N1, { sick: { untrained: 4, trained: 0, expert: 0 } }));
    expect(tradeSchoolGrid(s, nationOf(s, N1)).items.find((i) => i.key === 'trained')!.more.refusal).toBe('No healthy untrained worker (4 sick) to train');
  });
});

function openBuilding(id: 'lumberMill' | 'railyard', state: GameState) {
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, isCityOpen: true, cityBuilding: id });
  render(<CityBuildingModal />);
}

describe('FR-1089 the recipe equation shows the free labour under its labour term', () => {
  it('FR-1089 the Lumber Mill: "2 labour (1 free, not enough for one batch)", ✗ 1 under the labour pictures', () => {
    openBuilding('lumberMill', oneLabourFree(emptyWarehouse(game(), N1, { timber: 4 })));
    const term = screen.getByTitle(/labour \(/);
    expect(term.getAttribute('title')).toMatch(/^\d+ labour \(1 free, not enough for one batch\)$/);
    expect(term.dataset.missing).toBe('true');
    expect(text(term)).toMatch(/✗ 1$/);
  });

  it('FR-1089 the Railyard: the freight car\'s labour shows the 12 free of a new game, not short', () => {
    openBuilding('railyard', emptyWarehouse(game(), N1, { lumber: 2, steel: 2 }));
    const term = screen.getByTitle(/labour \(12 free\)/);
    expect(term.dataset.missing).toBeUndefined();
    expect(text(term)).toMatch(/12$/);
  });
});

describe('FR-1087 FR-1088 the banner', () => {
  it('FR-1087 the level sits beside the title on one baseline row; FR-1088 the Upgrade icon carries its word', () => {
    openBuilding('lumberMill', emptyWarehouse(game(), N1, { lumber: 10, steel: 10 }));
    const banner = screen.getByTestId('popup-banner');
    const level = within(banner).getByTestId('popup-level');
    expect(level.parentElement).toBe(within(banner).getByRole('heading', { level: 2 }).parentElement);
    const upgrade = within(banner).getByRole('button', { name: /^Upgrade / });
    expect(text(upgrade)).toBe('Upgrade');
  });
});

describe('FR-1086 the Transport popup wears the City banner', () => {
  it('FR-1086 one banner with the railyard, the title, the figures and Close transport; goods pictures 36 px', () => {
    useGameStore.setState({ ...useGameStore.getInitialState(), game: game(), activeNationId: N1 });
    const close = () => undefined;
    act(() => { render(<TransportAllocationModal capacity={15} onClose={close} />); });
    const dialog = screen.getByRole('dialog', { name: 'Transportation of Commodities' });
    const banner = within(dialog).getByTestId('popup-banner');
    expect(dialog.firstElementChild).toBe(banner);
    expect(text(within(banner).getByTestId('transport-figures'))).toMatch(/^Capacity: 15 Allocated: \d+ Remaining: \d+$/);
    expect(within(banner).getByRole('button', { name: 'Close transport' })).toBeTruthy();
    const pictures = [...dialog.querySelectorAll('.transport-name img')];
    expect(pictures.length).toBeGreaterThan(0);
    expect(pictures.every((img) => img.getAttribute('width') === '36')).toBe(true);
  });
});

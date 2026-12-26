// @vitest-environment jsdom
// FR-1575 to FR-1578 (roadmap R4): the choice of the capital's site on the page, as in the original.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import Home from '@/page';
import { capitalTileOf, siteFood } from '@/engine';
import { startGameOnCapital } from '@/hooks/mapActions';
import { HOW_TO_PLAY_SEEN_KEY } from '@/store/persistence';
import { useGameStore } from '@/store/rootStore';
import { selectCapitalSites, selectSuggestedSite } from '@/store/capitalSiteView';
import { selectClickCursors } from '@/store/selectors';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();

const store = () => useGameStore.getState();
const tile = (id: string) => document.querySelector<HTMLElement>(`[data-testid="tile"][data-tile-id="${id}"]`)!;
const open = (options = {}) => act(() => startGameOnCapital({ seed: 5, world: 'random', difficulty: 'normal', ...options }));
const site = () => selectSuggestedSite(store())!;

beforeEach(() => {
  window.localStorage.setItem(HOW_TO_PLAY_SEEN_KEY, '1');
  useGameStore.setState(useGameStore.getInitialState(), true);
});
afterEach(() => {
  window.localStorage.clear();
  vi.useRealTimers();
});

describe('choosing the site', () => {
  it('works with the tactical map left on, and under our garrison\'s marker', () => {
    useGameStore.getState().setMapLayer('provinces');
    render(<Home />);
    open();
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Choose the city site' })).getByRole('button', { name: 'OK' }));
    const zoom = store().zoom;
    fireEvent.keyDown(document.body, { key: '-' });
    expect(store().zoom).toBeLessThan(zoom);
    const town = selectCapitalSites(store()).find((t) => t.id !== site().id && tile(t.id)?.querySelector('button[data-testid="army-marker"]'));
    if (!town) throw new Error('no town of ours among the sites of this seed');
    fireEvent.click(tile(town.id).querySelector('button[data-testid="army-marker"]')!);
    expect(store().siteAsked).toBe(town.id);
    fireEvent.click(screen.getByRole('button', { name: 'Build the capital' }));
    expect(store().mapLayer).toBe('terrain');
  });

  it('request, framed sites, the food question, Cancel, then the capital and the first turn', () => {
    render(<Home />);
    open();
    const request = screen.getByRole('dialog', { name: 'Choose the city site' });
    fireEvent.click(within(request).getByRole('button', { name: 'OK' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    // The pane has the world map and no order, screen or Advance Turn
    expect(screen.getByTestId('site-pane')).toBeTruthy();
    expect(screen.queryByTestId('end-turn')).toBeNull();
    expect(screen.queryByTestId('pane-screens')).toBeNull();
    expect(screen.getByRole('button', { name: 'Technology' }).getAttribute('aria-disabled')).toBe('true');
    // Every allowed tile is framed, the suggested one has the star; no capital of ours, no civilian
    const sites = selectCapitalSites(store());
    expect(screen.getAllByTestId('capital-site').map((e) => e.dataset.site)).toEqual(sites.map((t) => t.id));
    expect(screen.getByTestId('suggested-site')).toBeTruthy();
    expect(tile(site().id).getAttribute('data-terrain') ?? 'farm').toBe('farm');

    // A refused tile says why and does nothing
    const refused = [...selectClickCursors(store())].find(([, c]) => c?.type === 'blocked' && c.reason.includes('flat land'))!;
    fireEvent.click(tile(refused[0]));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(tile(refused[0]).title).toContain('a capital needs flat land');

    // The question names the food of the clicked site
    const asked = sites.find((t) => t.id !== site().id)!;
    fireEvent.click(tile(asked.id));
    const question = screen.getByRole('dialog', { name: 'Build the capital here?' });
    const { food } = siteFood(store().game, 'nation-1', asked.id);
    expect(within(question).getAllByTestId('site-food').map((e) => [e.dataset.type, e.querySelector('strong')!.textContent])).toEqual(food.map((f) => [f.type, String(f.amount)]));
    fireEvent.click(within(question).getByRole('button', { name: 'Cancel' }));
    expect(store().game.capitalSite).toBe('choosing');

    fireEvent.click(tile(asked.id));
    fireEvent.click(screen.getByRole('button', { name: 'Build the capital' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(capitalTileOf(store().game, 'nation-1')!.id).toBe(asked.id);
    expect(screen.queryByTestId('capital-sites')).toBeNull();
    expect(screen.getByTestId('end-turn')).toBeTruthy();
    // FR-1414: the first civilian waits, on the new capital
    expect(store().selectedWorkerId).toBeDefined();
    expect(store().selectedTileId).toBe(asked.id);
  });

  it('the keys end no turn and open no screen before the choice; the suggested site takes one click', () => {
    render(<Home />);
    open();
    fireEvent.click(screen.getByRole('button', { name: 'OK' }));
    for (const key of ['n', '1', '3', 'F5']) fireEvent.keyDown(window, { key });
    expect(store().game.turn).toBe(1);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(store().selectedWorkerId).toBeUndefined();
    const suggested = site().id;
    fireEvent.click(screen.getByRole('button', { name: 'Use the suggested site' }));
    expect(store().game.capitalSite).toBe('chosen');
    expect(capitalTileOf(store().game, 'nation-1')!.id).toBe(suggested);
  });

  it('waits for How to play, whose tutorial starts from the suggested site', () => {
    render(<Home />);
    open();
    act(() => store().openHowToPlay());
    expect(screen.queryByRole('dialog', { name: 'Choose the city site' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Start the tutorial' }));
    expect(store().game.capitalSite).toBe('chosen');
    expect(store().tutorialStep).toBe(0);
    expect(store().selectedWorkerId).toBeUndefined();
  });

  it('Easy opens on its capital', () => {
    render(<Home />);
    open({ difficulty: 'easy' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByTestId('end-turn')).toBeTruthy();
  });
});

// @vitest-environment jsdom
// FR-821 (the lighthouse on the map), FR-822 (Tile Info's sea route), FR-827 (the News says what the blockade took),
// FR-829 (the Fleet panel's relief sortie). Roadmap B1, 2026-12-04. The continent, seed 1: our port on 10-7 (Testland
// South-East) blockaded by a Valdorian Frigate (`blockadedPort`).
import { afterEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { MARKS_ATLAS } from '@/components/art/inkArt';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MapView } from '@/components/MapView';
import { TileInfoPanel } from '@/components/TileInfoPanel';
import { SquadronPanel } from '@/components/navy/SquadronPanel';
import { newsLines, otherNationEventText } from '@/components/gameText';
import { homeApproach, withFleets } from '@/engine/navy/fleets';
import type { GameEvent, Order } from '@/engine';
import { useGameStore } from '@/store/rootStore';
import type { GameState } from '@/types/GameState';
import type { Fleet } from '@/types/Navy';
import { GoodsType, ResourceType } from '@/types/Resource';
import { blockadedPort, frigate } from '../engine/blockadeFixture';
import { N1, N2, setTile, tileAt } from '../engine/fixtures';
import { addPort } from '@/engine/systems/railroadSystem';
import { failOnActWarnings } from './actWarnings';
import { text } from './domText';

failOnActWarnings();
afterEach(cleanup);

const show = (game: GameState) => useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1 });
const tileEl = (container: HTMLElement, id: string) => container.querySelector(`[data-tile-id="${id}"]`) as HTMLElement;
const capitalBlockaded = (): GameState => { const s = blockadedPort(); return withFleets(s, [frigate(N2, homeApproach(s, N1)!)]); };

describe('FR-821 the lighthouse on the map', () => {
  it('a blockaded port is red and says by whom; our coastal capital and Valdoria\'s are open', () => {
    show(blockadedPort());
    const { container, unmount } = render(<MapView />);
    const port = within(tileEl(container, '10-7')).getByTestId('port-lighthouse');
    expect(port.getAttribute('data-port-state')).toBe('blockaded');
    expect(port.getAttribute('aria-label')).toBe('Sea route blockaded by Valdoria');
    expect(port.getAttribute('title')).toBe('Sea route blockaded by Valdoria');
    for (const capital of ['2-9', '14-9']) {
      const light = within(tileEl(container, capital)).getByTestId('port-lighthouse');
      expect([light.getAttribute('data-port-state'), light.getAttribute('aria-label')]).toEqual(['open', 'Sea route open']);
    }
    expect(within(tileEl(container, '3-9')).queryByTestId('port-lighthouse')).toBeNull();
    // FR-956: the pack's lighthouse, a frame of the map-marks sheet (no request of its own, FR-339): the blockaded one
    // with its dark lamp and chain, the open one lit; the picture is decorative, the label says the state
    const picture = (light: HTMLElement) => {
      const img = light.querySelector('img')!;
      return [img.getAttribute('data-art'), img.getAttribute('src'), img.getAttribute('alt'), img.getAttribute('width')];
    };
    expect(picture(port)).toEqual(['map-ui/port-blockaded.png', MARKS_ATLAS, '', '14']);
    expect(picture(within(tileEl(container, '14-9')).getByTestId('port-lighthouse'))).toEqual(['map-ui/port-open.png', MARKS_ATLAS, '', '14']);
    expect(port.querySelector('svg')).toBeNull();
    unmount();
  });

  it('FR-956 the lighthouse keeps its state readable: 14 px on a port, 10 px on a coastal capital, seen through a window round the tower (CSS)', () => {
    const css = readFileSync(join(__dirname, '..', '..', 'src', 'app', 'components', 'Tile', 'Tile.module.css'), 'utf8');
    // The picture: 14 px (the tower about 7 x 12), 10 px on a capital (about 5 x 8.5)
    expect(css).toMatch(/\.lighthouse img \{[^}]*max-width: none;[^}]*width: 14px;[^}]*height: 14px;[^}]*margin-left: -3px;/);
    expect(css).toMatch(/\.stations > \.lighthouse img \{[^}]*width: 10px;[^}]*height: 10px;[^}]*margin-left: -2px;/);
    // The window: the box that covers the tile stays the tower's, near the inline 8 x 12 box on a port, the inline 6 x 9 box on a capital (FR-346's 30% cover)
    expect(css).toMatch(/\.lighthouse \{[^}]*width: 8px;[^}]*height: 13px;[^}]*overflow: hidden;/);
    expect(css).toMatch(/\.stations > \.lighthouse \{[^}]*width: 6px;[^}]*height: 9px;/);
  });
});

describe('FR-822 Tile Info names the sea route', () => {
  it('a blockaded port names the squadron and its coast; an open one says open', () => {
    const game = blockadedPort();
    show(game);
    const { rerender } = render(<TileInfoPanel selectedTile={tileAt(game, '10-7')} />);
    expect(screen.getAllByTestId('tile-sea-route').map(text)).toEqual(["Sea route: blockaded by Valdoria's squadron of 1 vessel off Testland South-East."]);
    rerender(<TileInfoPanel selectedTile={tileAt(game, '14-9')} />);
    expect(screen.getAllByTestId('tile-sea-route').map(text)).toEqual(['Sea route: open.']);
  });

  it('our blockaded capital says the merchants must run the blockade when no open port is joined by rail', () => {
    const game = capitalBlockaded();
    show(game);
    render(<TileInfoPanel selectedTile={tileAt(game, '2-9')} />);
    expect(screen.getAllByTestId('tile-sea-route').map(text)).toEqual([
      expect.stringMatching(/^Sea route: blockaded by Valdoria's squadron of 1 vessel off /),
      'No open port: our merchants must run the blockade.',
    ]);
  });
});

describe('FR-827 the News says what the blockade took', () => {
  const NAMES: Record<string, string> = { [N1]: 'Testland', [N2]: 'Valdoria', 'minor-4': 'Pellis', 'p-nw': 'Testland North-West' };
  const nameOf = (id: string) => NAMES[id] ?? id;
  const sold = { type: 'merchants-intercepted', nationId: N1, blockaderId: N2, ships: 1, provinceId: 'p-nw', seaId: 'sea-1', side: 'sold',
    commodity: GoodsType.Clothing, amount: 2, counterpartyId: 'minor-4', looted: 1, captured: 'indiaman' } as GameEvent;
  const bought = { ...sold, side: 'bought', commodity: ResourceType.Cotton, looted: undefined, captured: 'trader' } as GameEvent;

  it('the prize and the captured ship, for the carrier, the blockader and anyone else', () => {
    expect(newsLines([sold, bought], N1, nameOf)).toEqual([
      'Our merchants were intercepted off Testland North-West: selling 2 Clothing to Pellis; 1 Clothing taken as prize; an Indiaman captured.',
      'Our merchants were intercepted off Testland North-West: buying 2 Cotton from Pellis; a Trader captured.',
    ]);
    expect(newsLines([sold], N2, nameOf)).toEqual(["Our squadron intercepted Testland's merchants off Testland North-West: selling 2 Clothing to Pellis; 1 Clothing taken as prize; an Indiaman captured."]);
    expect(otherNationEventText(sold, nameOf)).toBe('Its merchants were intercepted by Valdoria off Testland North-West: selling 2 Clothing to Pellis; 1 Clothing taken as prize; an Indiaman captured.');
  });
});

describe('FR-829 FR-1062 the relief sortie in the squadron\'s Fleet operations on the map', () => {
  it('with our squadron at the berth, "Relief sortie to Testland South-East" submits the sortie; the pending line says so', () => {
    const base = blockadedPort();
    const berth: Fleet = { ...frigate(N1, homeApproach(base, N1)!), id: 'fleet-home', location: 'berth' };
    delete berth.approach;
    const game = withFleets(base, [...base.fleets, berth]);
    const orders: Order[] = [];
    const { unmount } = render(<SquadronPanel game={game} nation={game.nations[0]} fleet={berth} submitOrder={o => orders.push(o)} />);
    fireEvent.click(screen.getByRole('button', { name: 'Relief sortie to Testland South-East' }));
    expect(orders).toEqual([{ kind: 'setFleetMission', nationId: N1, fleetId: 'fleet-home', mission: 'sortie', provinceId: 'province-nation-1-se' }]);
    unmount();
    const pending = { ...game, intents: [...game.intents, { id: 'i-1', kind: 'fleet-mission' as const, nationId: N1, turn: game.turn, fleetId: 'fleet-home',
      mission: 'sortie' as const, provinceId: 'province-nation-1-se' }] };
    render(<SquadronPanel game={pending} nation={pending.nations[0]} fleet={berth} submitOrder={() => {}} />);
    expect(screen.getByText('Relief sortie against the blockade off Testland South-East at End Turn.')).toBeTruthy();
  });

  it('a port with a green lighthouse offers no sortie, though one of its outlets is closed (review fix)', () => {
    // 8-7 reaches the sea by the river at 9-6 and 9-7; only the South-East outlet is blockaded (FR-820: the port is open)
    let base = setTile(blockadedPort(), '10-7', { port: false });
    for (const id of ['8-7', '9-6', '9-7']) base = setTile(base, id, { hasRiver: true });
    base = addPort(setTile(base, '8-7', { port: true }), N1, tileAt(base, '8-7'));
    const berth: Fleet = { ...frigate(N1, homeApproach(base, N1)!), id: 'fleet-home', location: 'berth' };
    delete berth.approach;
    const game = withFleets(base, [...base.fleets, berth]);
    show(game);
    const { container, unmount } = render(<MapView />);
    expect(within(tileEl(container, '8-7')).getByTestId('port-lighthouse').getAttribute('data-port-state')).toBe('open');
    unmount();
    render(<SquadronPanel game={game} nation={game.nations[0]} fleet={berth} submitOrder={() => {}} />);
    expect(screen.queryByRole('button', { name: /Relief sortie/ })).toBeNull();
  });

  it('no sortie is offered while no port of ours is blockaded', () => {
    const base = withFleets(blockadedPort(), []);
    const berth: Fleet = { ...frigate(N1, homeApproach(base, N1)!), id: 'fleet-home', location: 'berth' };
    delete berth.approach;
    const game = withFleets(base, [berth]);
    render(<SquadronPanel game={game} nation={game.nations[0]} fleet={berth} submitOrder={() => {}} />);
    expect(screen.queryByRole('button', { name: /Relief sortie/ })).toBeNull();
  });
});

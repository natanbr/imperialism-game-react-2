// @vitest-environment jsdom
// FR-675 to FR-677 (play-test round 2026-11-30, owner: "city and camp not using the correct art resources"): a town seat
// draws the pack's town, the seat's mark is the pack's town mark of its state, and the army draws the pack's camp
// instead of Game Icons.
import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MapView } from '@/components/MapView';
import { ArmyOrders } from '@/components/HUD/orders/ArmyOrders';
import { CampDrawing } from '@/components/Tile/CampDrawing';
import { artFileOf, campArt, seatTileArt, TOWN_STATUS_ART } from '@/components/art/inkArt';
import { useGameStore } from '@/store/rootStore';
import type { GameState } from '@/types/GameState';
import { TerrainType } from '@/types/Tile';
import { addRegiments, continent, NW1 } from '../engine/armyFixtures';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();

const N1 = 'nation-1';
const show = (game: GameState) => useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1 });
const tileEl = (container: HTMLElement, id: string) => container.querySelector(`[data-tile-id="${id}"]`) as HTMLElement;
const NW_SEAT = '4-4';
const CAPITAL = '2-9';

describe('FR-677 FR-1620 the army draws the pack camp', () => {
  it("the pane's camp grows with the regiments: 1, 2, 3, then 4 or more", () => {
    expect([1, 2, 3, 4, 9].map((n) => artFileOf(campArt(n)))).toEqual(
      ['army/camp-1.png', 'army/camp-2.png', 'army/camp-3.png', 'army/camp-4.png', 'army/camp-4.png']);
  });

  it("FR-1625 on the map: no Game Icon in any marker; each size is a camp drawing of its own", () => {
    show(addRegiments(continent(), N1, NW1, ['regulars', 'regulars']));
    const { container, unmount } = render(<MapView />);
    expect(container.querySelector('[data-testid="army-marker"] [data-icon]')).toBeNull();
    expect(within(within(tileEl(container, NW_SEAT)).getByTestId('army-marker')).getByTestId('army-camp').getAttribute('data-camp')).toBe('2');
    unmount();
    const drawings = [1, 2, 3, 4].map((size) => {
      const camp = render(<CampDrawing size={size} flag={{ colour: 'red', pattern: 'solid' }} colour="red" />);
      const svg = camp.getByTestId('army-camp');
      const [tents, width] = [svg.innerHTML.slice(svg.innerHTML.indexOf('</svg>')), Number(svg.getAttribute('width'))];
      camp.unmount();
      return { tents, width };
    });
    expect(new Set(drawings.map((d) => d.tents)).size).toBe(4);
    // Larger army, wider camp, and all within the 24 px target
    expect(drawings.map((d) => d.width)).toEqual([13, 17, 21, 23]);
  });
});

it("FR-1626 the right pane shows the pack's own picture of the camp, not a frame of the map's small sheet", () => {
  show(continent());
  render(<ArmyOrders provinceId={NW1} />);
  const picture = screen.getByTestId('army-orders').querySelector('header img')!;
  expect(picture.getAttribute('src')).toMatch(/army\/camp-\d\.png$/);
});

describe('FR-675 FR-676 the town seat and its mark', () => {
  it('a seat that is not a capital draws the town; the capital keeps its own picture', () => {
    expect(artFileOf(seatTileArt({ terrain: TerrainType.HardwoodForest }, true)!)).toBe('terrain/town.png');
    expect(artFileOf(seatTileArt({ terrain: TerrainType.Capital }, true)!)).toBe('terrain/capital.png');
    expect(artFileOf(seatTileArt({ terrain: TerrainType.Desert }, false)!)).toBe('terrain/desert.png');
  });

  it('on the map: the town picture at its size on our town seat (FR-733: a hamlet until connected), and each seat mark is a pack picture of its state', () => {
    show(continent());
    const { container, unmount } = render(<MapView />);
    const icon = (id: string) => tileEl(container, id).querySelector('[data-testid="tile-icon"]')?.getAttribute('data-art');
    expect(icon(NW_SEAT)).toBe('terrain/town-hamlet.png');
    expect(icon(CAPITAL)).toBe('terrain/capital.png');
    const marks = [...container.querySelectorAll('[data-testid="town-marker"]')];
    expect(marks).toHaveLength(12);
    const states = new Set(Object.values(TOWN_STATUS_ART).map(artFileOf));
    for (const mark of marks) expect(states.has(mark.querySelector('img')?.getAttribute('data-art') ?? '')).toBe(true);
    // Our town is Idle on turn 1; a rival's seat shows the plain seat mark
    expect(tileEl(container, NW_SEAT).querySelector('[data-testid="town-marker"] img')?.getAttribute('data-art')).toBe('map-ui/town-idle.png');
    expect(tileEl(container, '16-4').querySelector('[data-testid="town-marker"] img')?.getAttribute('data-art')).toBe('map-ui/town-seat.png');
    expect(marks.some((m) => /[○◐●×⌂]/.test(m.textContent ?? ''))).toBe(false);
    unmount();
  });
});

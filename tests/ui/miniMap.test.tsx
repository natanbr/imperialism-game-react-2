// @vitest-environment jsdom
// FR-1096 (roadmap H1, owner's list 2026-12-10 "a mini map in the game hud for quick navigation"): the HUD's mini map,
// the land in its owners' flag colours, the visible area framed, a click or a drag centring the main map there.
import { describe, it, expect, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { HUD } from '@/components/HUD';
import { useGameStore } from '@/store/rootStore';
import { newGame } from '@/engine';
import { mapAreaOf, mapSizePx, TILE_PX } from '@/components/camera';
import { cameraOnMapPoint, miniMapLayers, viewportFrame } from '@/components/HUD/miniMapView';
import { flagFill } from '@/components/diplomacy/worldMapView';
import { isLandTerrain } from '@/components/map/shoreline';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();

// jsdom has no PointerEvent: without one, fireEvent's pointer events carry no clientX
if (typeof window.PointerEvent === 'undefined') {
  class TestPointerEvent extends MouseEvent {
    pointerId: number;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 0;
    }
  }
  Object.assign(window, { PointerEvent: TestPointerEvent });
}

const game = newGame({ seed: 1, world: 'continent' });
const size = mapSizePx(game.map.config);

beforeEach(() => useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: 'nation-1' }));

describe('FR-1096 the mini map view', () => {
  it('draws every land tile once, by owner in the flag colours, Great Powers first; the sea is the background', () => {
    const layers = miniMapLayers(game);
    const cells = layers.reduce((n, l) => n + (l.path.match(/M/g) ?? []).length, 0);
    expect(cells).toBe(game.map.tiles.flat().filter((t) => isLandTerrain(t.terrain)).length);
    expect(layers.slice(0, game.nations.length).map((l) => l.countryId)).toEqual(game.nations.map((n) => n.id));
    for (const l of layers) if (l.countryId) expect(l.fill).toBe(flagFill(game, l.countryId));
    // Testland's capital tile sits where MapView draws it (odd rows half a tile right)
    const capital = game.map.tiles.flat().find((t) => t.cityId === game.nations[0].cities[0])!;
    const x = capital.x * TILE_PX + (capital.y % 2 === 1 ? TILE_PX / 2 : 0);
    expect(layers[0].path).toContain(`M${x} ${capital.y * TILE_PX}h${TILE_PX}`);
  });

  it('the frame is the visible area at the zoom, kept inside the map; a point centres the camera as the edges allow', () => {
    const area = { width: 800, height: 400 };
    expect(viewportFrame({ x: 100, y: 50 }, 1, area, game.map.config)).toEqual({ x: 100, y: 50, width: 800, height: 400 });
    expect(viewportFrame({ x: 200, y: 100 }, 2, area, game.map.config)).toEqual({ x: 100, y: 50, width: 400, height: 200 });
    // An area larger than the map: the frame is the whole map
    expect(viewportFrame({ x: 0, y: 0 }, 1, { width: 99999, height: 99999 }, game.map.config)).toEqual({ x: 0, y: 0, ...size });
    expect(cameraOnMapPoint({ x: size.width / 2, y: size.height / 2 }, 1, area, game.map.config)).toEqual({
      x: Math.round(size.width / 2 - 400),
      y: Math.round(size.height / 2 - 200),
    });
    expect(cameraOnMapPoint({ x: 0, y: 0 }, 1, area, game.map.config)).toEqual({ x: 0, y: 0 });
  });
});

describe('FR-1096 the mini map in the HUD', () => {
  it('sits at the HUD\'s foot, outside its scroll area, named, with a frame', () => {
    render(<HUD />);
    const mini = screen.getByTestId('mini-map');
    expect(mini.parentElement?.className).toBe('hud-container');
    expect(screen.getByRole('img', { name: /^Mini map/ })).toBeTruthy();
    expect(screen.getByTestId('mini-map-frame')).toBeTruthy();
  });

  it('a click and a drag move the main map there', () => {
    render(<HUD />);
    const svg = screen.getByRole('img', { name: /^Mini map/ });
    // The picture fills a box of the map's own shape, 1 px per 4 map pixels
    svg.getBoundingClientRect = () => ({ left: 10, top: 20, width: size.width / 4, height: size.height / 4, right: 0, bottom: 0, x: 10, y: 20, toJSON: () => ({}) });
    const moves = useGameStore.getState().cameraMoves;
    fireEvent.pointerDown(svg, { button: 0, pointerId: 1, clientX: 10 + size.width / 8, clientY: 20 + size.height / 8 });
    const area = mapAreaOf(window);
    const middle = cameraOnMapPoint({ x: size.width / 2, y: size.height / 2 }, 1, area, game.map.config);
    expect(useGameStore.getState()).toMatchObject({ cameraX: middle.x, cameraY: middle.y, cameraMoves: moves + 1 });
    fireEvent.pointerMove(svg, { pointerId: 1, clientX: 10 + size.width / 4, clientY: 20 + size.height / 4 });
    const corner = cameraOnMapPoint({ x: size.width, y: size.height }, 1, area, game.map.config);
    expect(useGameStore.getState()).toMatchObject({ cameraX: corner.x, cameraY: corner.y });
    // After the button is up, a move does nothing
    fireEvent.pointerUp(svg, { pointerId: 1 });
    fireEvent.pointerMove(svg, { pointerId: 1, clientX: 10, clientY: 20 });
    expect(useGameStore.getState()).toMatchObject({ cameraX: corner.x, cameraY: corner.y });
  });
});

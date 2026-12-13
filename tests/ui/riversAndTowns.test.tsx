// @vitest-environment jsdom
// A2 (roadmap, 2026-12-03): FR-732 rivers (now FR-871 to FR-873, thin lines, owner 2026-12-04), FR-733 towns drawn as
// hamlet, village or town, FR-734 (bug B-A05) the civilians' tray measured again after a zoom.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MapView } from '@/components/MapView';
import { TileWorkers } from '@/components/Tile/TileWorkers';
import { TOWN_SIZE_ART, artFileOf, seatTileArt } from '@/components/art/inkArt';
import { RIVER_PEN, RIVER_STEP, riverDrawing, riverSteps } from '@/components/map/riverCourse';
import { TILE_PX } from '@/styles/theme';
import { readFileSync } from 'fs';
import { join } from 'path';
import { publicTownSize, selectTownMarkers, townSize } from '@/components/towns/townView';
import { useGameStore } from '@/store/rootStore';
import { newGame } from '@/engine';
import { MapStyle, type GameMap } from '@/types/Map';
import { TerrainType, type Tile } from '@/types/Tile';
import { WorkerStatus, WorkerType, type Worker } from '@/types/Workers';
import type { GameState } from '@/types/GameState';

/** A grid of open range with the given river and water tiles ("x-y"). */
function grid(cols: number, rows: number, river: string[], water: string[] = []): GameMap {
  const tiles: Tile[][] = [];
  for (let y = 0; y < rows; y++) {
    const row: Tile[] = [];
    for (let x = 0; x < cols; x++) {
      const id = `${x}-${y}`;
      row.push({
        id, x, y, workers: [], explored: true, visible: true,
        terrain: water.includes(id) ? TerrainType.Water : TerrainType.OpenRange,
        ...(river.includes(id) && { hasRiver: true }),
      });
    }
    tiles.push(row);
  }
  return { config: { cols, rows, style: MapStyle.HexGrid }, tiles };
}

describe('FR-871 to FR-873 rivers drawn as thin curving lines (owner play-test 2026-12-04)', () => {
  // Nathan 2026-12-04, with the original's map beside ours: the pack pieces overlapped the map very aggressively and
  // joined the ocean roughly; rivers should be thinner, curvier, blend into the map, go round hills and stop at the first
  // mountain.
  const T = TILE_PX;
  const centre = (id: string) => {
    const [x, y] = id.split('-').map(Number);
    return { x: x * T + (y % 2 === 1 ? T / 2 : 0) + T / 2, y: y * T + T / 2 };
  };
  const pointsOf = (d: string) => [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]) }));
  const near = (p: { x: number; y: number }, id: string, r: number) => Math.hypot(p.x - centre(id).x, p.y - centre(id).y) < r;
  const inside = (p: { x: number; y: number }, id: string) => {
    const c = centre(id);
    return Math.abs(p.x - c.x) <= T / 2 && Math.abs(p.y - c.y) <= T / 2;
  };
  const withTerrain = (map: GameMap, terrain: Record<string, TerrainType>): GameMap => ({
    ...map,
    tiles: map.tiles.map((row) => row.map((t) => (terrain[t.id] ? { ...t, terrain: terrain[t.id] } : t))),
  });

  it('FR-871 FR-874 FR-1313 one curving line per river, the pack river widening downstream (4 px of water at the spring, 9 at the shore, under 16 px with its banks), never a straight stroke, the same on every call', () => {
    // FR-1313 (owner 2026-12-13 picked "A. Pack river, objects step aside"): wider than FR-874's 4.2 px, under the tile
    // pictures, which step off it
    expect(RIVER_PEN.shoreWidth).toBe(9);
    expect(RIVER_PEN.springWidth).toBe(4);
    const css0 = readFileSync(join(process.cwd(), 'src/app/components/map/RiverLayer.module.css'), 'utf8');
    const edge = Number(/\.edge \{[^}]*stroke-width: ([\d.]+);/.exec(css0)?.[1]);
    expect(RIVER_PEN.shoreWidth + edge).toBeLessThan(16);
    expect(RIVER_PEN.springWidth).toBeLessThan(RIVER_PEN.shoreWidth);
    // A straight run west to east along row 2, its mouth on the sea at 6-2
    const map = grid(8, 6, ['1-2', '2-2', '3-2', '4-2', '5-2'], ['6-2']);
    const rivers = riverDrawing(map);
    expect(rivers).toHaveLength(1);
    const [r] = rivers;
    expect(r.id).toBe('5-2');
    expect([...r.tileIds].sort()).toEqual(['1-2', '2-2', '3-2', '4-2', '5-2']);
    // The banks stay within a few px of each other: the body's points all lie close to the row's centre line, and the
    // line wanders off it (curvy, not a ruler line)
    const ys = pointsOf(r.body).map((p) => p.y - centre('3-2').y);
    expect(Math.max(...ys.map(Math.abs))).toBeLessThan(T * 0.25);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(RIVER_PEN.shoreWidth + 1);
    expect(riverDrawing(map)).toEqual(rivers);
    // No river, nothing drawn; a river of one tile beside no water has no mouth
    expect(riverDrawing(grid(4, 4, []))).toEqual([]);
    const [lone] = riverDrawing(grid(4, 4, ['1-1']));
    expect(lone.mouth).toBeUndefined();
  });

  it('FR-872 the mouth leaves the shore on the edge to the water and widens and fades into it, straight on from the course', () => {
    // The continent's minor river: 12-4 (even row) and 12-5 (odd row, its south-east neighbour), the sea south of it
    const map = grid(16, 8, ['12-4', '12-5'], ['13-6', '12-6']);
    const [r] = riverDrawing(map);
    expect(r.id).toBe('12-5');
    // Flowing south-east (12-4 to 12-5), the water most nearly straight on is 13-6, the south-east neighbour
    const shore = { x: (centre('12-5').x + centre('13-6').x) / 2, y: (centre('12-5').y + centre('13-6').y) / 2 };
    expect(r.mouth!.from.x).toBeCloseTo(shore.x, 1);
    expect(r.mouth!.from.y).toBeCloseTo(shore.y, 1);
    expect(inside(r.mouth!.to, '13-6')).toBe(true);
    // The body reaches the shore, so the line runs on into the mouth without a gap
    expect(pointsOf(r.body).some((p) => Math.hypot(p.x - shore.x, p.y - shore.y) < RIVER_PEN.shoreWidth / 2 + 1)).toBe(true);
    expect(RIVER_PEN.mouthWidth).toBeGreaterThan(RIVER_PEN.shoreWidth);
    // The fade: full river colour at the shore, the shallows' colour at no opacity at the far end
    const css = readFileSync(join(process.cwd(), 'src/app/components/map/RiverLayer.module.css'), 'utf8');
    expect(css).toMatch(/\.mouthEnd \{[^}]*stop-color: var\(--color-ground-shallows\);[^}]*stop-opacity: 0;/);
    // FR-871: the channel and its ink edge in the river colours
    expect(css).toMatch(/\.water \{[^}]*fill: var\(--color-river\);/);
    expect(css).toMatch(/\.bank \{[^}]*stroke: var\(--color-river-bank\);/);
    // Along a coast: the mouth is an end of the river beside the water, not the first coastal tile by id
    const coast = grid(8, 6, ['1-2', '2-2', '3-2', '4-2'], ['3-1', '4-1', '5-1', '5-2']);
    expect(riverDrawing(coast)[0].id).toBe('4-2');
  });

  it('FR-873 the course bends round a hill, off its centre, on the same hand at two hills in a row', () => {
    const map = withTerrain(grid(8, 6, ['1-2', '2-2', '3-2', '4-2', '5-2'], ['6-2']), {
      '3-2': TerrainType.BarrenHills,
      '4-2': TerrainType.FertileHills,
    });
    const [r] = riverDrawing(map);
    const body = pointsOf(r.body);
    for (const hill of ['3-2', '4-2']) {
      expect(body.some((p) => near(p, hill, T * 0.2)), hill).toBe(false);
    }
    // Both hills on the same side of the row (no zigzag)
    const offsets = ['3-2', '4-2'].map((hill) => {
      const ys = body.filter((p) => Math.abs(p.x - centre(hill).x) < 2).map((p) => p.y);
      return Math.sign(ys[0] - centre(hill).y);
    });
    expect(offsets[0]).toBe(offsets[1]);
    // An open range tile it runs straight through keeps the line near its middle
    expect(body.some((p) => near(p, '2-2', T * 0.2))).toBe(true);
  });

  it('FR-873 the course stops at the first mountain, at its foot; the river tiles past it are not drawn', () => {
    // Upstream from the sea at 6-2: 5-2, 4-2, the mountain 3-2, then 2-2 and 1-2
    const map = withTerrain(grid(8, 6, ['1-2', '2-2', '3-2', '4-2', '5-2'], ['6-2']), { '3-2': TerrainType.Mountains });
    const [r] = riverDrawing(map);
    expect([...r.tileIds].sort()).toEqual(['4-2', '5-2']);
    expect(r.stoppedAt).toEqual(['3-2']);
    const body = pointsOf(r.body);
    // Into the mountain tile only at its foot: nothing within 0.3 of a tile of its centre, nothing on the tiles past it
    expect(body.some((p) => near(p, '3-2', T * 0.3))).toBe(false);
    expect(body.some((p) => inside(p, '2-2') || inside(p, '1-2'))).toBe(false);
    // A river all in mountains draws nothing; a spring beside a mountain rises at that mountain's foot
    expect(riverDrawing(withTerrain(grid(6, 6, ['2-2']), { '2-2': TerrainType.Mountains }))).toEqual([]);
    const spring = withTerrain(grid(8, 6, ['3-2', '4-2', '5-2'], ['6-2', '2-2']), {});
    const springMap = withTerrain({ ...spring, tiles: spring.tiles.map((row) => row.map((t) => (t.id === '2-2' ? { ...t, terrain: TerrainType.Mountains } : t))) }, {});
    const [fed] = riverDrawing(springMap);
    const west = { x: (centre('3-2').x + centre('2-2').x) / 2, y: centre('3-2').y };
    expect(pointsOf(fed.body).some((p) => Math.hypot(p.x - west.x, p.y - west.y) < T * 0.2)).toBe(true);
  });

  it('FR-871 a fork: the stem to the sea and a tributary that joins it, each tile drawn once', () => {
    const map = grid(8, 8, ['1-2', '2-2', '3-2', '3-1', '4-2'], ['5-2']);
    const [r] = riverDrawing(map);
    expect([...r.tileIds].sort()).toEqual(['1-2', '2-2', '3-1', '3-2', '4-2']);
    // Two channels: two outlines in the body
    expect(r.body.match(/M/g)).toHaveLength(2);
  });

  it('FR-1313 the pictures beside a river shrink and step off the water; far tiles and skipped tiles keep theirs', () => {
    // A straight run west to east along row 2, its mouth on the sea at 6-2
    const map = grid(8, 6, ['1-2', '2-2', '3-2', '4-2', '5-2'], ['6-2']);
    const rivers = riverDrawing(map);
    const steps = riverSteps(map, rivers);
    const line = rivers.flatMap((r) => r.lines.flat());
    const gap = (p: { x: number; y: number }) => Math.min(...line.map((q) => Math.hypot(p.x - q.x, p.y - q.y)));
    for (const id of ['2-2', '3-2', '4-2']) {
      const step = steps.get(id)!;
      expect(step, id).toBeDefined();
      expect(step.scale).toBe(RIVER_STEP.scale);
      // moved away: the picture's new centre lies farther from the water than the tile's centre
      const c = centre(id);
      expect(gap({ x: c.x + step.dx, y: c.y + step.dy })).toBeGreaterThan(gap(c));
    }
    // two rows off the river, nothing moves; the sea never steps
    expect(steps.has('3-4')).toBe(false);
    expect(steps.has('6-2')).toBe(false);
    // a skipped tile (the map skips capitals and town seats) keeps its picture
    expect(riverSteps(map, rivers, (t) => t.id === '3-2').has('3-2')).toBe(false);
    expect(riverSteps(map, [])).toEqual(new Map());
  });

  it('FR-871 FR-872 FR-1313 on a new continent game the map draws both rivers on the ground, under the tile pictures, and no tile draws a river piece', () => {
    const game = newGame({ world: 'continent', seed: 1, landEdition: 2 });
    const riverTiles = game.map.tiles.flat().filter((t) => t.hasRiver).map((t) => t.id);
    expect(riverTiles.length).toBeGreaterThan(0);
    useGameStore.setState({ game, activeNationId: game.nations[0].id });
    const { container, unmount } = render(<MapView />);
    const layer = container.querySelector('[data-testid="river-layer"]')!;
    expect(layer.getAttribute('aria-hidden')).toBe('true');
    const drawn = [...layer.querySelectorAll('[data-testid="river"]')].flatMap((g) => g.getAttribute('data-river-tiles')!.split(' '));
    expect(drawn.sort()).toEqual([...riverTiles].sort());
    expect(layer.querySelectorAll('[data-testid="river-mouth"]').length).toBeGreaterThan(0);
    // FR-1313: in its own SVG right after the ground and before every tile, so each tile picture lies over it
    const svg = layer.closest('svg')!;
    expect(svg.previousElementSibling?.getAttribute('data-testid')).toBe('map-ground');
    expect(svg.querySelector('[data-testid="territory-border"]')).toBeNull();
    expect(svg.compareDocumentPosition(container.querySelector('[data-testid="tile"]')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // and the pictures beside the rivers step off them (FR-1313)
    expect(container.querySelectorAll('[data-river-step]').length).toBeGreaterThan(0);
    expect(container.querySelector('[data-river-piece], [data-testid="river-course"]')).toBeNull();
    expect(container.querySelector('svg[data-icon="GiRiver"]')).toBeNull();
    unmount();
  });
});

describe('FR-733 towns drawn by size', () => {
  const idle = { textile: 0, wood: 0, metal: 0 };
  const progress = (ownerId: string, connectedSettlements: number, wood = 0) =>
    ({ ownerId, connectedSettlements, matured: { ...idle, wood }, upgradeSettlements: idle });
  it('a hamlet until connected, a village once connected, a town once its industry started; only under its present owner', () => {
    const ours = { ownerId: 'nation-1' };
    expect(townSize(ours, undefined)).toBe('hamlet');
    expect(townSize(ours, progress('nation-1', 0))).toBe('hamlet');
    expect(townSize(ours, progress('nation-1', 1))).toBe('village');
    expect(townSize(ours, progress('nation-1', 6, 1))).toBe('town');
    // Progress under a former owner does not count (the new owner starts again, FR-619)
    expect(townSize({ ownerId: 'nation-2' }, progress('nation-1', 6, 1))).toBe('hamlet');
  });

  it("a rival's town from its seat's public marks only (FR-625): a depot or a port makes it a village, else a hamlet", () => {
    expect(publicTownSize({})).toBe('hamlet');
    expect(publicTownSize({ depot: true })).toBe('village');
    expect(publicTownSize({ port: true })).toBe('village');
    expect(publicTownSize(undefined)).toBe('hamlet');
  });

  it('the seat draws its size picture; a capital keeps its own', () => {
    expect(artFileOf(seatTileArt({ terrain: TerrainType.OpenRange }, 'hamlet')!)).toBe('terrain/town-hamlet.png');
    expect(artFileOf(seatTileArt({ terrain: TerrainType.OpenRange }, 'village')!)).toBe('terrain/town-village.png');
    expect(artFileOf(seatTileArt({ terrain: TerrainType.OpenRange }, 'town')!)).toBe('terrain/town.png');
    expect(artFileOf(seatTileArt({ terrain: TerrainType.Capital }, 'hamlet')!)).toBe('terrain/capital.png');
    expect(Object.values(TOWN_SIZE_ART).map(artFileOf)).toEqual(['terrain/town-hamlet.png', 'terrain/town-village.png', 'terrain/town.png']);
  });

  it('on the continent: every town starts a hamlet; a connected one draws the village, an industrial one the town', () => {
    const game = newGame({ world: 'continent', seed: 1 });
    const [nw, ne, , se] = game.provinces.filter((p) => p.ownerId === game.nations[0].id);
    const grown: GameState = { ...game, townProgress: { [nw.id]: progress(nw.ownerId, 2), [ne.id]: progress(ne.ownerId, 7, 1) } };
    const markers = (state: GameState) => selectTownMarkers({ ...useGameStore.getState(), game: state, activeNationId: state.nations[0].id });
    for (const [, marker] of [...markers(game)].filter(([id]) => !game.map.tiles.flat().some((t) => t.id === id && t.terrain === TerrainType.Capital))) {
      expect(marker.size).toBe('hamlet');
    }
    useGameStore.setState({ game: grown, activeNationId: grown.nations[0].id });
    const { container, unmount } = render(<MapView />);
    const art = (id: string) => container.querySelector(`[data-tile-id="${id}"] [data-testid="tile-icon"]`)?.getAttribute('data-art');
    expect(art(nw.seatTileId)).toBe('terrain/town-village.png');
    expect(art(ne.seatTileId)).toBe('terrain/town.png');
    expect(art(se.seatTileId)).toBe('terrain/town-hamlet.png');
    unmount();
    // The rival sees our grown towns by their public marks only: no depot or port on these seats, so hamlets
    useGameStore.setState({ activeNationId: grown.nations[1].id });
    const rival = render(<MapView />);
    const rivalArt = (id: string) => rival.container.querySelector(`[data-tile-id="${id}"] [data-testid="tile-icon"]`)?.getAttribute('data-art');
    expect(game.map.tiles.flat().filter((t) => [nw.seatTileId, ne.seatTileId].includes(t.id) && (t.depot || t.port))).toEqual([]);
    expect(rivalArt(nw.seatTileId)).toBe('terrain/town-hamlet.png');
    expect(rivalArt(ne.seatTileId)).toBe('terrain/town-hamlet.png');
    rival.unmount();
  });
});

describe('FR-734 (B-A05) the civilians tray is measured again after a zoom', () => {
  afterEach(() => vi.restoreAllMocks());
  const workers: Worker[] = [WorkerType.Prospector, WorkerType.Farmer, WorkerType.Miner].map((type, i) => ({
    id: `w${i}`, type, nationId: 'nation-1', efficiency: 100, status: WorkerStatus.Available, justMoved: false,
  }));

  it('zooming with the tray open moves it back inside the map once the map has laid out', async () => {
    // Before the zoom the tray sits inside the 1116 px map; at the new zoom it would start 30 px left of it
    let trayLeft = 300;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const rect = (left: number, width: number) => ({ left, right: left + width, width, top: 0, bottom: 100, height: 100, x: left, y: 0, toJSON: () => ({}) }) as DOMRect;
      if (this.dataset.testid === 'map-scroll') return rect(0, 1116);
      if (this.dataset.testid === 'worker-tray') return rect(trayLeft + (Number.parseFloat(this.style.translate || '0') || 0), 201);
      return rect(0, 0);
    });
    useGameStore.setState({ zoom: 1 });
    render(
      <div data-testid="map-scroll">
        <TileWorkers workers={workers} playerId="nation-1" otherNationName={undefined} selectedWorkerId={undefined} trayOpen
          trayPlacement={{ align: 'center', above: false }} selectedElsewhere={undefined} onWorkerSelect={() => {}} onOpenTray={() => {}} />
      </div>
    );
    const tray = screen.getByTestId('worker-tray');
    expect(tray.style.translate).toBe('');
    trayLeft = -30;
    act(() => useGameStore.setState({ zoom: 1.5 }));
    await vi.waitFor(() => expect(tray.getBoundingClientRect().left).toBeCloseTo(4, 5));
    // A scroll of the map with the tray open is measured too
    trayLeft = 1000;
    act(() => { screen.getByTestId('map-scroll').dispatchEvent(new Event('scroll')); });
    await vi.waitFor(() => expect(tray.getBoundingClientRect().right).toBeCloseTo(1112, 5));
    useGameStore.setState({ zoom: 1 });
  });
});

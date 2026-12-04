// @vitest-environment jsdom
// A2 (roadmap, 2026-12-03): FR-732 rivers drawn as joined courses from the pack's river pieces, FR-733 towns drawn as
// hamlet, village or town, FR-734 (bug B-A05) the civilians' tray measured again after a zoom.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MapView } from '@/components/MapView';
import { TileWorkers } from '@/components/Tile/TileWorkers';
import { TOWN_SIZE_ART, artFileOf, seatTileArt } from '@/components/art/inkArt';
import { riverPieces, riverTransform, type RiverPieceDrawing } from '@/components/map/riverCourse';
import { publicTownSize, selectTownMarkers, townSize } from '@/components/towns/townView';
import { useGameStore } from '@/store/rootStore';
import { newGame } from '@/engine';
import { getNeighborCoords } from '@/engine/map/mapHelpers';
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
const tileAt = (map: GameMap, id: string) => map.tiles.flat().find((t) => t.id === id)!;
const piecesOf = (map: GameMap, id: string) => riverPieces(map, tileAt(map, id));
const kinds = (pieces: RiverPieceDrawing[]) => pieces.map((p) => p.piece);

/** Where the linear map sends a picture arm (in half-tile units) */
const apply = ({ matrix: [a, b, c, d] }: RiverPieceDrawing, [x, y]: [number, number]) => [a * x + c * y, b * x + d * y];
const close = (got: number[], want: number[]) => got.forEach((v, i) => expect(v).toBeCloseTo(want[i], 2));

describe('FR-732 a river tile lays the pack pieces on its links', () => {
  it('a two-tile river on even and odd rows: a source leaving to its neighbour, a mouth with its delta on the water', () => {
    // The continent's minor river: 12-4 (even row) and 12-5 (odd row, its south-east neighbour), the sea south-east of it
    const map = grid(16, 8, ['12-4', '12-5'], ['13-6', '12-6']);
    const [source] = piecesOf(map, '12-4');
    expect(source.piece).toBe('source');
    // The stream (the picture's +y arm) ends on the middle of the edge to the south-east neighbour: half a step (0.5, 1)
    close(apply(source, [0, 1]), [0.5, 1]);
    const [mouth] = piecesOf(map, '12-5');
    expect(mouth.piece).toBe('mouth');
    // Its narrow end (-y) meets the source's stream on the shared edge (north-west); the delta (+y) on the water
    close(apply(mouth, [0, -1]), [-0.5, -1]);
    close(apply(mouth, [0, 1]), [0.5, 1]);
  });

  it('straight through opposite links, a bend between two others, a picture per neighbouring pair at a fork', () => {
    const map = grid(8, 8, ['1-2', '2-2', '3-2', '3-1', '4-4', '4-3', '5-4', '3-4']);
    // 2-2: west and east links
    const [straight] = piecesOf(map, '2-2');
    expect(straight.piece).toBe('straight');
    close(apply(straight, [0, 1]).map(Math.abs), [1, 0]);
    // 3-2: west (2-2) and north-east (3-1 on an even row is its NE neighbour... 3-2 even: NE is 3-1)
    const [bend] = piecesOf(map, '3-2');
    expect(bend.piece).toBe('bend');
    close(apply(bend, [1, 0]), [-1, 0]); // east arm to the west link
    close(apply(bend, [0, -1]), [0.5, -1]); // north arm to the north-east link
    // 4-4: links north-east (4-3), east (5-4) and west (3-4): three links, two pictures, every link reached
    const fork = piecesOf(map, '4-4');
    expect(fork).toHaveLength(2);
    const arms = fork.flatMap((p) => (p.piece === 'straight' ? [apply(p, [0, 1]), apply(p, [0, -1])] : [apply(p, [1, 0]), apply(p, [0, -1])]));
    for (const want of [[1, 0], [-1, 0], [0.5, -1]]) expect(arms.some((a) => Math.abs(a[0] - want[0]) < 0.01 && Math.abs(a[1] - want[1]) < 0.01), String(want)).toBe(true);
  });

  it('one link and water to one side: a bend into the water; no link: a mouth on the water, else a spring; no river: nothing', () => {
    const map = grid(8, 8, ['2-2', '3-2', '5-5', '6-1'], ['3-1', '5-6']);
    // 3-2: link west, water north-east (not across): bends into the water
    const [into] = piecesOf(map, '3-2');
    expect(into.piece).toBe('bend');
    close(apply(into, [1, 0]), [-1, 0]);
    close(apply(into, [0, -1]), [0.5, -1]);
    expect(kinds(piecesOf(map, '5-5'))).toEqual(['mouth']);
    expect(kinds(piecesOf(map, '6-1'))).toEqual(['source']);
    expect(piecesOf(map, '0-0')).toEqual([]);
  });

  it('every mix of river neighbours, on an even and an odd row: one arm on each link, no flat picture', () => {
    const centreOf = (x: number, y: number) => [x + (y % 2 === 1 ? 0.5 : 0), y];
    const tips = (p: RiverPieceDrawing) =>
      p.piece === 'bend' ? [apply(p, [1, 0]), apply(p, [0, -1])] : [apply(p, [0, 1]), apply(p, [0, -1])];
    for (const [cx, cy] of [[3, 2], [3, 3]]) {
      const around = getNeighborCoords(grid(7, 7, []), cx, cy);
      for (let mask = 1; mask < 64; mask++) {
        const linked = around.filter((_, i) => mask & (1 << i));
        const map = grid(7, 7, [`${cx}-${cy}`, ...linked.map(([x, y]) => `${x}-${y}`)]);
        const pieces = piecesOf(map, `${cx}-${cy}`);
        for (const p of pieces) expect(Math.abs(p.matrix[0] * p.matrix[3] - p.matrix[1] * p.matrix[2])).toBeGreaterThan(0.5);
        const arms = pieces.flatMap(tips);
        for (const [x, y] of linked) {
          const [ax, ay] = centreOf(cx, cy);
          const [bx, by] = centreOf(x, y);
          expect(arms.some(([u, v]) => Math.abs(u - (bx - ax)) < 0.01 && Math.abs(v - (by - ay)) < 0.01), `${cx}-${cy} mask ${mask}`).toBe(true);
        }
      }
    }
  });

  it('the transform lengthens the arms from the 40 px box to the 42 px tile pitch', () => {
    expect(riverTransform({ piece: 'straight', matrix: [0, 1, 1, 0] }, 40, 42)).toBe('matrix(0, 1.05, 1.05, 0, 0, 0)');
  });

  it('on a new continent game the map draws both rivers with pack pictures and no GiRiver marker', () => {
    const game = newGame({ world: 'continent', seed: 1, landEdition: 2 });
    const riverTiles = game.map.tiles.flat().filter((t) => t.hasRiver).map((t) => t.id);
    expect(riverTiles.length).toBeGreaterThan(0);
    useGameStore.setState({ game, activeNationId: game.nations[0].id });
    const { container, unmount } = render(<MapView />);
    for (const id of riverTiles) {
      const pieces = [...container.querySelectorAll(`[data-tile-id="${id}"] [data-river-piece]`)];
      expect(pieces.length, id).toBeGreaterThan(0);
      expect((pieces[0] as HTMLElement).style.transform).toMatch(/^matrix\(/);
    }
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

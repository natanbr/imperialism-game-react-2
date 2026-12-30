// @vitest-environment jsdom
// FR-1657 (owner 2026-12-29): a civilian of ours on a job is named "working", in his own colours and still; a stack counts as busy
// only when all its men are, and he moves frame by frame at his own trade (FR-1664); another country's civilians never tell.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import sharp from 'sharp';
import { act, render, screen } from '@testing-library/react';
import { TileComponent } from '@/components/Tile';
import { WORK_FRAMES, workingArt } from '@/components/art/inkArt';
import { TileWorkers } from '@/components/Tile/TileWorkers';
import { useGameStore } from '@/store/rootStore';
import { TerrainType, type Tile } from '@/types/Tile';
import { WorkerStatus, WorkerType, type Worker } from '@/types/Workers';

const N1 = 'nation-1';
const w = (id: string, type: WorkerType, status = WorkerStatus.Available, nationId = N1): Worker =>
  ({ id, type, nationId, efficiency: 100, status, justMoved: false });
const show = (workers: Worker[], other?: string) =>
  render(
    <TileWorkers workers={workers} playerId={N1} otherNationName={other} selectedWorkerId={undefined} trayOpen={false}
      trayPlacement={{ align: 'center', above: false }} selectedElsewhere={undefined} onWorkerSelect={() => {}} onOpenTray={() => {}} />
  );
const busyFigures = () => document.querySelectorAll('[data-busy="true"]').length;

describe('FR-1657 a man at work looks busy', () => {
  it('a working farmer says so; a free or a moved one does not', () => {
    const view = show([w('a', WorkerType.Farmer, WorkerStatus.Working)]);
    expect(screen.getByRole('button', { name: 'farmer, working' })).toBeTruthy();
    expect(busyFigures()).toBe(1);
    view.unmount();
    for (const status of [WorkerStatus.Available, WorkerStatus.Moved]) {
      const free = show([w('a', WorkerType.Farmer, status)]);
      expect(screen.getByRole('button', { name: 'farmer' })).toBeTruthy();
      expect(busyFigures()).toBe(0);
      free.unmount();
    }
  });

  it('a stack shows a man who is free when it has one, and counts as busy when all of them work', () => {
    const view = show([w('a', WorkerType.Prospector, WorkerStatus.Working), w('b', WorkerType.Farmer)]);
    expect(busyFigures()).toBe(0);
    view.unmount();
    show([w('a', WorkerType.Prospector, WorkerStatus.Working), w('b', WorkerType.Farmer, WorkerStatus.Working)]);
    expect(busyFigures()).toBe(1);
  });

  it("another country's working civilian looks the same as a free one", () => {
    show([w('x', WorkerType.Miner, WorkerStatus.Working, 'nation-2')], 'Otherland');
    expect(screen.getByTestId('worker-marker')).toBeTruthy();
    expect(busyFigures()).toBe(0);
    expect(document.body.innerHTML).not.toContain('working');
  });

  it('he keeps his colours at work, as in the original (owner 2026-12-29: "why they are greyed out?")', () => {
    const css = readFileSync(join(__dirname, '..', '..', 'src/app/components/Tile/Tile.module.css'), 'utf8');
    expect(css).not.toMatch(/grayscale|sepia/);
  });

  it('he does not rock (owner 2026-12-30: "stop this annoying animation")', () => {
    const css = readFileSync(join(__dirname, '..', '..', 'src/app/components/Tile/Tile.module.css'), 'utf8');
    expect(css).not.toMatch(/at-work|workerBusy/);
  });
});

describe('FR-1664 a man at work moves at his trade', () => {
  const trades = Object.values(WorkerType).filter((t) => t !== WorkerType.Developer);
  /** jsdom loads no pictures: each one asked for reports itself loaded when told to. */
  const pictures: { onload?: () => void; src?: string }[] = [];
  const loadAll = () => act(() => pictures.splice(0).forEach((p) => p.onload?.()));
  afterEach(() => {
    vi.unstubAllGlobals();
    pictures.length = 0;
  });
  const stubPictures = () => vi.stubGlobal('Image', class { constructor() { pictures.push(this as never); } });

  it.each(trades)('the %s has a strip of six square frames, and no two neighbours are alike', async (type) => {
    const file = join(__dirname, '..', '..', 'public', workingArt(type)!);
    expect(existsSync(file)).toBe(true);
    const { width, height } = await sharp(file).metadata();
    expect(width).toBe(WORK_FRAMES * height!);
    const frame = (i: number) => sharp(file).extract({ left: i * height!, top: 0, width: height!, height: height! }).raw().toBuffer();
    for (let i = 1; i < WORK_FRAMES; i++) expect(Buffer.compare(await frame(i - 1), await frame(i))).not.toBe(0);
  });

  it('stands as his own picture until the frames have loaded, then moves; a free man never does', () => {
    stubPictures();
    const view = show([w('a', WorkerType.Miner, WorkerStatus.Working)]);
    expect(screen.queryByTestId('working-figure')).toBeNull();
    expect(view.container.querySelector('img')).toBeTruthy();
    loadAll();
    expect(screen.getByTestId('working-figure').style.backgroundImage).toContain('work-miner');
    expect(screen.getByRole('button', { name: 'miner, working' })).toBeTruthy();
    view.unmount();
    show([w('a', WorkerType.Miner)]);
    loadAll();
    expect(screen.queryByTestId('working-figure')).toBeNull();
  });

  it('stands still under reduced motion', () => {
    const css = readFileSync(join(__dirname, '..', '..', 'src/app/components/Tile/Tile.module.css'), 'utf8');
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{\s*\.workFrames \{\s*animation: none;/);
  });
});

describe('FR-032 a finished job leaves no square on the map (owner 2026-12-30: "what is the yellow square around the tiles?")', () => {
  it('the tile looks the same the turn after its job finished as before', () => {
    const tile: Tile = { id: '1-1', x: 1, y: 1, workers: [], explored: true, visible: true, terrain: TerrainType.Orchard };
    const draw = () => {
      const { container, unmount } = render(
        <TileComponent tile={tile} selectedTileId={undefined} selectedWorkerId={undefined} transportNetwork={useGameStore.getState().game.transportNetwork} />
      );
      const html = container.innerHTML;
      unmount();
      return html;
    };
    const before = draw();
    useGameStore.setState({ eventLog: [{ turn: 1, year: 1815, events: [{ type: 'development-completed', tileId: '1-1', nationId: N1, level: 1 }] }] });
    expect(draw()).toBe(before);
  });
});

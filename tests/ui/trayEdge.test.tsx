// @vitest-environment jsdom
// FR-652 (play-test 2026-11-28, P1): the civilians' tray stays inside the visible map. On the continent the capital
// stands on 2-9, the third column; the centred tray (four columns, about 200 px) ran 11 px past the map's left edge at
// 1366x768 and cut "Prospector" to "rospector". The tray now moves back inside the map's scroll box.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TileWorkers } from '@/components/Tile/TileWorkers';
import { WorkerStatus, WorkerType, type Worker } from '@/types/Workers';

const TYPES = [WorkerType.Prospector, WorkerType.Farmer, WorkerType.Rancher, WorkerType.Forester, WorkerType.Miner, WorkerType.Driller, WorkerType.Engineer];
const workers: Worker[] = TYPES.map((type, i) => ({ id: `w${i}`, type, nationId: 'nation-1', efficiency: 100, status: WorkerStatus.Available, justMoved: false }));

const rect = (left: number, width: number) => ({ left, right: left + width, width, top: 0, bottom: 100, height: 100, x: left, y: 0, toJSON: () => ({}) }) as DOMRect;

/** The scroll box spans 0 to 1116 px; the tray, before any shift, starts at `trayLeft` and is 201 px wide. */
function mockLayout(trayLeft: number) {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    if (this.dataset.testid === 'map-scroll') return rect(0, 1116);
    if (this.dataset.testid === 'worker-tray') {
      const shift = Number.parseFloat(this.style.translate || '0') || 0;
      return rect(trayLeft + shift, 201);
    }
    return rect(0, 0);
  });
}

const renderTray = () =>
  render(
    <div data-testid="map-scroll">
      <TileWorkers workers={workers} playerId="nation-1" otherNationName={undefined} selectedWorkerId={undefined} trayOpen
        trayPlacement={{ align: 'center', above: false }} selectedElsewhere={undefined} onWorkerSelect={() => {}} onOpenTray={() => {}} />
    </div>
  );
const trayLeft = () => {
  const tray = screen.getByTestId('worker-tray');
  return tray.getBoundingClientRect().left;
};

afterEach(() => vi.restoreAllMocks());

describe('FR-652 the civilians tray stays on the visible map', () => {
  it('a tray that would start 11 px left of the map moves right to the map edge plus 4 px', () => {
    mockLayout(-10.7);
    renderTray();
    expect(trayLeft()).toBeCloseTo(4, 5);
  });

  it('a tray that would end past the right edge moves left to end 4 px inside it', () => {
    mockLayout(1000);
    renderTray();
    expect(trayLeft() + 201).toBeCloseTo(1112, 5);
  });

  it('a tray already inside the map does not move', () => {
    mockLayout(300);
    renderTray();
    expect(screen.getByTestId('worker-tray').style.translate).toBe('');
    expect(trayLeft()).toBe(300);
  });
});

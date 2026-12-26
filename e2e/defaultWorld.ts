import type { GameState } from '../src/app/types/GameState';
import type { Worker, WorkerType } from '../src/app/types/Workers';
import { SAVE_KEY, type SavedGame } from '../src/app/store/persistence';
import { expect, type Page, takeSuggestedSite } from './seededGame';

/** docs/test-plan.md section 2: the window and the seed the measured checks are made at. */
export const PLAN_VIEWPORT = { width: 1440, height: 900 };
export const PLAN_SEED = '1815';
/** A browser that was never here: no save, How to play not seen, so the page opens on the start menu (FR-1456). */
export const FIRST_VISIT = { cookies: [], origins: [] };
export const US = 'nation-1';

/** The start menu's New game with nothing changed but the seed: the world a player really gets. How to play stays open. */
export async function firstVisitNewGame(page: Page) {
  await page.goto('/');
  await page.getByRole('dialog', { name: 'Imperialism' }).getByRole('button', { name: 'New game' }).click();
  const choices = page.getByRole('dialog', { name: 'New game' });
  await expect(choices.getByLabel('Map', { exact: true }).locator('option:checked')).toHaveText('Original world');
  await choices.getByLabel('Seed', { exact: true }).fill(PLAN_SEED);
  await choices.getByRole('button', { name: 'Start new game' }).click();
  await expect(page.getByTestId('map-scroll')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  await expect(page.getByRole('dialog', { name: 'How to play' })).toBeVisible();
}

/** The same, on the map with nothing open and the pointer off it. */
export async function startDefaultWorld(page: Page) {
  await firstVisitNewGame(page);
  await page.getByRole('dialog', { name: 'How to play' }).getByRole('button', { name: 'Close' }).click();
  await takeSuggestedSite(page);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.mouse.move(0, 0);
}

export const savedGame = (page: Page): Promise<GameState> =>
  page.evaluate((key) => (JSON.parse(localStorage.getItem(key)!) as SavedGame).game, SAVE_KEY);

export const tileAt = (page: Page, id: string) => page.locator(`[data-tile-id="${id}"]`);

export function civilianOf(game: GameState, type: WorkerType): Worker {
  const found = game.map.tiles.flat().flatMap((t) => t.workers).find((w) => w.nationId === US && w.type === type);
  if (!found) throw new Error(`no ${type} of ours`);
  return found;
}

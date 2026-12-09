// @vitest-environment jsdom
// FR-1046 to FR-1054 (roadmap G8, G9, G10; bugs B-U13 to B-U15; owner feedback 2026-12-09, "City view"): one brick frame,
// no office labels, the Capitol in two halves (Trade School, Foreign Office), the University and the Armoury clickable, the
// orders buttons in the City HUD, no hover tint, the City's art preloaded after first paint and shown only when decoded,
// and no animation until animated art is delivered.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { CityButton, CityView } from '@/components/city/CityView';
import { cityPlots } from '@/components/city/cityView';
import {
  CITY_BASE_ART,
  CITY_LAYERS,
  LAYER_OF,
  allCityArt,
  areaClipPath,
  capitolHalves,
  cityPatches,
  labelledPlot,
  layerArt,
} from '@/components/city/cityDevelopment';
import { __resetCityArt, cityArtDecoded, preloadCityArt, setCityArtLoader } from '@/components/city/cityArtPreload';
import { useGameStore } from '@/store/rootStore';
import { newGame } from '@/engine';
import type { GameState } from '@/types/GameState';
import { game, N1, nationOf } from '../engine/fixtures';

const ROOT = join(__dirname, '..', '..');
const CSS = () => readFileSync(join(ROOT, 'src/app/components/city/City.module.css'), 'utf8');
const store = () => useGameStore.getState();

/** A loader whose pictures decode when the test says so. */
function manualLoader() {
  const calls: string[] = [];
  const pending = new Map<string, () => void>();
  setCityArtLoader((src) => {
    calls.push(src);
    return new Promise<void>((resolve) => pending.set(src, resolve));
  });
  const decode = async (srcs: readonly string[]) => {
    for (const src of srcs) pending.get(src)?.();
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
  };
  return { calls, decode };
}

function openCity(state: GameState = newGame({ seed: 1, world: 'continent' })) {
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, isCityOpen: true });
  return render(<CityView />);
}

const drawn = (state: GameState) => {
  const nation = nationOf(state, N1);
  return [CITY_BASE_ART, ...cityPatches(nation, cityPlots(state, nation)).map((p) => p.src)];
};

beforeEach(() => __resetCityArt());
afterEach(() => {
  vi.useRealTimers();
  __resetCityArt();
});

describe('FR-1046 one brick frame between the top bar, the City map and its HUD', () => {
  it('FR-1046 the popup is framed in the theme\'s material, its title on the ribbon, the strip parted from the scene by the material', () => {
    const css = CSS();
    expect(css).toMatch(/--city-edge: 7px;/);
    // The top bar's recipe: the material at --chrome-texture-size over --chrome-frame, through a transparent border
    const material = 'var\\(--chrome-material\\) 0 0 \\/ var\\(--chrome-texture-size\\) border-box var\\(--chrome-frame\\)';
    expect(css).toMatch(new RegExp(`\\.popup \\{[^}]*border: var\\(--city-edge\\) solid transparent;[^}]*${material};`));
    expect(css).toMatch(/\.titleBar \{[^}]*background: var\(--chrome-ribbon\);[^}]*color: var\(--chrome-ribbon-ink\);[^}]*border-bottom: 2px solid var\(--chrome-brass\);/);
    expect(css).toMatch(new RegExp(`\\.hud \\{[^}]*border-style: solid;[^}]*border-color: transparent;[^}]*border-width: 0 0 0 var\\(--city-band\\);[^}]*${material};`));
    // The row layouts move the band to the strip's top
    expect(css).toMatch(/@container city-area \(aspect-ratio < 7 \/ 5\)[\s\S]*\.hud \{[^}]*border-width: var\(--city-band\) 0 0 0;/);
    // The top bar draws the same material at the same size (FR-970)
    expect(readFileSync(join(ROOT, 'src/app/components/HUD/TopBar.module.css'), 'utf8')).toMatch(/var\(--chrome-material\) 0 0 \/ var\(--chrome-texture-size\) var\(--chrome-frame\)/);
  });
});

describe('FR-1047 FR-1048 FR-1049 the City\'s buildings', () => {
  it('FR-1047 no Board of Trade, Trade School, Foreign Office or Capitol label on the scene; the Board of Trade and the Capitol are no plots', () => {
    openCity();
    const plots = cityPlots(newGame({ seed: 1, world: 'continent' }), nationOf(newGame({ seed: 1, world: 'continent' }), N1));
    expect(plots.map((p) => p.id)).not.toContain('boardOfTrade');
    expect(plots.map((p) => p.id)).not.toContain('capitol');
    const plates = [...screen.getByRole('list', { name: 'Buildings' }).querySelectorAll('[class*="plate"]')]
      .filter((el) => !el.closest('[data-area]'))
      .map((el) => el.querySelector('[class*="name"]')!.textContent);
    for (const name of ['Board of Trade', 'Trade School', 'Foreign Office', 'Capitol']) expect(plates, name).not.toContain(name);
    // The left building (the army layer) carries the Armoury alone
    expect(LAYER_OF.armoury.plots).toEqual(['armoury']);
    expect(CITY_LAYERS.find((l) => l.id === 'army')!.plots).toEqual(['armoury']);
  });

  it('FR-1048 the Capitol\'s two halves: its outline clipped at the middle, left Trade School, right Foreign Office', () => {
    const capitol = CITY_LAYERS.find((l) => l.id === 'capitol')!;
    expect(capitol.plots).toEqual(['tradeSchool', 'foreignOffice']);
    const [left, right] = capitolHalves();
    const mid = capitol.width / 2;
    expect(left.plot).toBe('tradeSchool');
    expect(right.plot).toBe('foreignOffice');
    expect([left.x, left.y, left.width, left.height]).toEqual([capitol.x, capitol.y, mid, capitol.height]);
    expect([right.x, right.y, right.width, right.height]).toEqual([capitol.x + mid, capitol.y, mid, capitol.height]);
    // Each outline lies in its half (its own px) and touches the cut
    for (const half of [left, right]) {
      for (const [x, y] of half.hit) expect(x >= 0 && x <= mid + 1e-9 && y >= 0 && y <= capitol.height, half.plot).toBe(true);
      expect(half.hit.length, half.plot).toBeGreaterThanOrEqual(4);
    }
    expect(left.hit.some(([x]) => Math.abs(x - mid) < 1e-9)).toBe(true);
    expect(right.hit.some(([x]) => Math.abs(x) < 1e-9)).toBe(true);
    // The dome's peak (184..220 px at y 0) is cut: its left part in the left half, its right part in the right
    expect(left.hit).toContainEqual([184, 0]);
    expect(right.hit).toContainEqual([220 - mid, 0]);
    expect(areaClipPath(left).startsWith('polygon(')).toBe(true);
  });

  it('FR-1048 each half is a button named by its office, "Open <name>" its tooltip, in the Tab order after the Armoury; it opens the Trade School popup or Diplomacy', () => {
    openCity();
    const list = screen.getByRole('list', { name: 'Buildings' });
    const buttons = within(list).getAllByRole('button');
    const names = buttons.map((b) => b.getAttribute('aria-label') ?? b.querySelector('[class*="name"]')!.textContent);
    expect(names.slice(0, 4)).toEqual(['Armoury', 'Trade School', 'Foreign Office', 'University']);
    for (const [id, name] of [['tradeSchool', 'Trade School'], ['foreignOffice', 'Foreign Office']] as const) {
      const button = within(list).getByRole('button', { name });
      expect(button.getAttribute('title'), id).toBe(`Open ${name}`);
      expect(button.closest('[data-area]')!.getAttribute('data-area'), id).toBe(id);
      const half = capitolHalves().find((h) => h.plot === id)!;
      expect(button.closest('li')!.style.getPropertyValue('--clip'), id).toBe(areaClipPath(half));
      const li = button.closest('li')!;
      expect(['--left', '--top', '--width', '--height'].map((v) => li.style.getPropertyValue(v)), id).toEqual([
        `${(half.x / 1536) * 100}%`, `${(half.y / 1024) * 100}%`, `${(half.width / 1536) * 100}%`, `${(half.height / 1024) * 100}%`,
      ]);
    }
    fireEvent.click(within(list).getByRole('button', { name: 'Trade School' }));
    expect(store().cityBuilding).toBe('tradeSchool');
    act(() => store().closeCityBuilding());
    fireEvent.click(within(list).getByRole('button', { name: 'Foreign Office' }));
    expect(store().isDiplomacyOpen).toBe(true);
    expect(store().isCapitalOpen).toBe(false);
  });

  it('FR-1049 the University and the Armoury pictures are click areas that open them', () => {
    openCity();
    const hits = [...screen.getByTestId('city-scene').querySelectorAll<HTMLElement>('[data-hit]')];
    for (const id of ['university', 'armoury']) expect(hits.map((h) => h.dataset.hit), id).toContain(id);
    fireEvent.click(hits.find((h) => h.dataset.hit === 'university')!);
    expect(store().cityBuilding).toBe('university');
    expect(document.activeElement).toBe(screen.getByTestId('city-university'));
    act(() => store().closeCityBuilding());
    fireEvent.click(hits.find((h) => h.dataset.hit === 'armoury')!);
    expect(store().isArmouryOpen).toBe(true);
    // On two islands (no army) the Armoury is a lot with no click area (FR-728)
    const { unmount } = openCity(game());
    const lots = [...screen.getAllByTestId('city-scene')[1].querySelectorAll<HTMLElement>('[data-hit]')].map((h) => h.dataset.hit);
    expect(lots).not.toContain('armoury');
    expect(lots).toContain('university');
    unmount();
  });

  it('FR-1047 every labelled plot is alone on its layer; the Capitol\'s halves have no label', () => {
    const state = newGame({ seed: 1, world: 'continent' });
    for (const plot of cityPlots(state, nationOf(state, N1))) {
      expect(labelledPlot(plot.id), plot.id).toBe(!['tradeSchool', 'foreignOffice'].includes(plot.id));
    }
  });
});

describe('FR-1050 the orders buttons in the City HUD', () => {
  it('FR-1050 three icon buttons at the strip\'s top, named, with tooltips, opening the top bar\'s screens', () => {
    openCity();
    const hud = screen.getByRole('complementary', { name: 'City summary' });
    const orders = within(hud).getByRole('group', { name: 'Orders' });
    expect(hud.firstElementChild).toBe(orders);
    const buttons = within(orders).getAllByRole('button');
    expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual(['Transport orders', 'Board of Trade orders', 'Diplomacy orders']);
    for (const b of buttons) {
      expect(b.getAttribute('title')!.startsWith(`${b.getAttribute('aria-label')}:`), b.getAttribute('aria-label')!).toBe(true);
      expect(b.querySelector('img'), b.getAttribute('aria-label')!).not.toBeNull();
    }
    const flags = ['isTransportAllocationOpen', 'isMarketOpen', 'isDiplomacyOpen'] as const;
    buttons.forEach((b, i) => {
      expect(store()[flags[i]], flags[i]).toBe(false);
      fireEvent.click(b);
      expect(store()[flags[i]], flags[i]).toBe(true);
    });
    expect(store().isCityOpen).toBe(true);
  });
});

describe('FR-1051 no hover tint', () => {
  it('FR-1051 no City click area or label changes colour under the pointer; the pointer cursor and a focus outline stay', () => {
    const css = CSS();
    const hovers = [...css.matchAll(/([^{}]*:hover[^{]*)\{([^}]*)\}/g)].map(([, sel, body]) => [sel.trim(), body] as const);
    const scene = hovers.filter(([sel]) => /\.(hit|building|plate|area|plot)\b/.test(sel));
    expect(scene.map(([sel]) => sel)).toEqual([]);
    expect(css).toMatch(/\.hit \{[^}]*cursor: pointer;/);
    expect(css).toMatch(/\.building:focus-visible \{[^}]*outline: 3px solid var\(--color-accent\);/);
    expect(css).toMatch(/\.areaButton:focus-visible \{[^}]*outline: 3px solid var\(--color-accent\);/);
  });
});

describe('FR-1052 the City\'s art is preloaded after first paint and kept', () => {
  it('FR-1052 every City picture is listed once: the base and the 48 patches', () => {
    const all = allCityArt();
    expect(all[0]).toBe(CITY_BASE_ART);
    expect(new Set(all).size).toBe(all.length);
    expect(all).toHaveLength(49);
    for (const l of CITY_LAYERS) for (let level = 1; level <= l.maxLevel; level++) expect(all).toContain(layerArt(l, level));
  });

  it('FR-1052 nothing loads before the first input; the first pointer move loads every picture once, the current city\'s first; later inputs load none', async () => {
    vi.useFakeTimers();
    const { calls } = manualLoader();
    const state = newGame({ seed: 1, world: 'continent' });
    useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1 });
    render(<CityButton />);
    await act(async () => {
      vi.advanceTimersByTime(60_000);
    });
    expect(calls).toEqual([]);
    fireEvent.pointerMove(window);
    await act(async () => {
      vi.advanceTimersByTime(2_000);
    });
    const first = drawn(state);
    expect(calls.slice(0, first.length)).toEqual(first);
    expect([...calls].sort()).toEqual([...allCityArt()].sort());
    fireEvent.keyDown(window, { key: 'x' });
    fireEvent.pointerDown(window);
    await act(async () => {
      vi.advanceTimersByTime(2_000);
    });
    expect(calls).toHaveLength(49);
  });

  it('FR-1052 a picture is decoded once and kept; a failed one counts as done', async () => {
    const calls: string[] = [];
    setCityArtLoader((src) => {
      calls.push(src);
      return src.endsWith('army-l1.png') ? Promise.reject(new Error('404')) : Promise.resolve();
    });
    const srcs = [CITY_BASE_ART, layerArt(CITY_LAYERS[1], 1)];
    expect(cityArtDecoded(srcs)).toBe(false);
    await preloadCityArt(srcs);
    await preloadCityArt(srcs);
    expect(calls).toEqual(srcs);
    expect(cityArtDecoded(srcs)).toBe(true);
  });

  it('FR-1052 the default loader keeps a decoded HTMLImageElement per picture (decode())', async () => {
    const decode = vi.fn(() => Promise.resolve());
    const proto = HTMLImageElement.prototype as unknown as { decode?: () => Promise<void> };
    const had = proto.decode;
    proto.decode = decode;
    try {
      __resetCityArt();
      await preloadCityArt([CITY_BASE_ART]);
      expect(decode).toHaveBeenCalledTimes(1);
      expect(cityArtDecoded([CITY_BASE_ART])).toBe(true);
    } finally {
      proto.decode = had;
    }
  });
});

describe('FR-1053 the City shows only when its pictures are decoded', () => {
  it('FR-1053 opened before its art is decoded, the scene waits (title, × and HUD show); decoded, it shows', async () => {
    const { calls, decode } = manualLoader();
    const state = newGame({ seed: 1, world: 'continent' });
    openCity(state);
    const scene = screen.getByTestId('city-scene');
    expect(scene.getAttribute('data-art-ready')).toBe('false');
    expect(screen.getByRole('button', { name: 'Back to map' })).toBeTruthy();
    expect(screen.getByRole('complementary', { name: 'City summary' })).toBeTruthy();
    // Opening the City starts the preload itself
    expect(calls.slice(0, drawn(state).length)).toEqual(drawn(state));
    await decode(drawn(state).slice(1));
    expect(scene.getAttribute('data-art-ready')).toBe('false');
    await decode([CITY_BASE_ART]);
    expect(scene.getAttribute('data-art-ready')).toBe('true');
    const css = CSS();
    expect(css).toMatch(/\.scene\[data-art-ready="false"\] \.layers,\s*\.scene\[data-art-ready="false"\] \.grid \{[^}]*visibility: hidden;/);
  });

  it('FR-1053 already decoded, the City shows on its first paint', async () => {
    setCityArtLoader(() => Promise.resolve());
    await preloadCityArt(allCityArt());
    openCity();
    expect(screen.getByTestId('city-scene').getAttribute('data-art-ready')).toBe('true');
  });

  it('FR-1053 a ceiling of 5 s shows it regardless', async () => {
    vi.useFakeTimers();
    manualLoader();
    openCity();
    expect(screen.getByTestId('city-scene').getAttribute('data-art-ready')).toBe('false');
    await act(async () => {
      vi.advanceTimersByTime(4_900);
    });
    expect(screen.getByTestId('city-scene').getAttribute('data-art-ready')).toBe('false');
    await act(async () => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.getByTestId('city-scene').getAttribute('data-art-ready')).toBe('true');
  });
});

describe('FR-1054 no animation until animated art is delivered', () => {
  it('FR-1054 the manifest says the set is static and the folder holds no strip or frame; the City plays no animation', () => {
    const SET = join(ROOT, 'public', 'assets', 'city-development');
    const manifest = JSON.parse(readFileSync(join(SET, 'manifest.json'), 'utf8')) as { animation: string; layers: Record<string, unknown>[] };
    // A delivery with animation data fails here: wire it (CSS steps under prefers-reduced-motion: no-preference)
    expect(manifest.animation).toBe('Static tier review only; animation assets and runtime integration are not included.');
    for (const l of manifest.layers) expect(Object.keys(l).filter((k) => /anim|frame|sprite/i.test(k)), String(l.id)).toEqual([]);
    expect(readdirSync(join(SET, 'overlays')).filter((f) => /strip|frame|anim|sprite/i.test(f))).toEqual([]);
    expect(CSS()).not.toMatch(/@keyframes|animation:/);
    // The art wanted is asked for
    expect(readFileSync(join(ROOT, 'docs/art/missing-art.md'), 'utf8')).toMatch(/## 11\. City animation/);
  });
});

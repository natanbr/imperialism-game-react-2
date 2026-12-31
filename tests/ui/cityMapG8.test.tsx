// @vitest-environment jsdom
// FR-1046 to FR-1054 (roadmap G8, G9, G10; bugs B-U13 to B-U15; owner feedback 2026-12-09, "City view"): one brick frame,
// no office labels, the Capitol in two halves (Trade School, Foreign Office), the University and the Armoury clickable, the
// orders buttons in the City HUD, no hover tint, the City's art preloaded after first paint and shown only when decoded,
// and the only motion the chimneys' smoke (FR-1724, cityStates.test.tsx).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { CityButton, CityView } from '@/components/city/CityView';
import { cityPlots } from '@/components/city/cityLayout';
import { allCityStateArt, drawnStateArt, siteStates } from '@/components/city/cityStates';
import {
  CITY_BASE_ART,
  CITY_LAYERS,
  LAYER_OF,
  allCityArt,
  areaClipPath,
  capitolHalves,
  cityAreas,
  cityPatches,
  labelledPlot,
  layerArt,
  trainArea,
} from '@/components/city/cityDevelopment';
import { CityBuildingModal } from '@/components/city/CityBuildingModal';
import { buildingArt, UI_ATLAS, cityPopupArt, goodsArt, LABOUR_ART } from '@/components/art/inkArt';
import { __resetCityArt, cityArtDecoded, preloadCityArt, setCityArtLoader } from '@/components/city/cityArtPreload';
import { useGameStore } from '@/store/rootStore';
import { newGame } from '@/engine';
import type { GameState } from '@/types/GameState';
import { game, N1, nationOf } from '../engine/fixtures';
import type { WarehouseCommodities } from '@/types/Resource';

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
  const patches = cityPatches(nation, cityPlots(state, nation));
  return [CITY_BASE_ART, ...patches.map((p) => p.src), ...drawnStateArt(patches, siteStates(state, nation))]; // FR-1722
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

  // Re-recorded by FR-1076 (roadmap G11): the train (the Railyard) is an area with no label too
  it('FR-1047 FR-1076 every labelled plot is alone on its layer; the Capitol\'s halves and the train have no label', () => {
    const state = newGame({ seed: 1, world: 'continent' });
    for (const plot of cityPlots(state, nationOf(state, N1))) {
      expect(labelledPlot(plot.id), plot.id).toBe(!['tradeSchool', 'foreignOffice', 'railyard'].includes(plot.id));
    }
  });
});

describe('FR-1050 FR-1406 the screen buttons in the City title bar', () => {
  it('FR-1050 FR-1406 four icon buttons in the title bar, named, with tooltips, the City marked as here; the others open their screens', () => {
    openCity();
    const orders = screen.getByTestId('screen-switch');
    const four = within(orders).getAllByRole('button');
    expect(four.map((b) => [b.getAttribute('aria-label'), b.getAttribute('aria-current')])).toEqual([
      ['Transport orders', null], ['City', 'page'], ['Board of Trade orders', null], ['Diplomacy orders', null],
    ]);
    const buttons = four.filter((b) => !b.hasAttribute('aria-current'));
    expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual(['Transport orders', 'Board of Trade orders', 'Diplomacy orders']);
    for (const b of buttons) {
      expect(b.getAttribute('title')!.startsWith(`${b.getAttribute('aria-label')}:`), b.getAttribute('aria-label')!).toBe(true);
      expect(b.querySelector('svg.hud-icon'), b.getAttribute('aria-label')!).not.toBeNull();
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
    // FR-1311: then every building popup's pictures, after the City's own
    expect([...calls].sort()).toEqual([...new Set([...allCityArt(), ...allCityStateArt(), UI_ATLAS, ...cityPopupArt()])].sort()); // FR-1640: the windows' title pictures too
    expect(calls.slice(-cityPopupArt().length)).toEqual(cityPopupArt());
    fireEvent.keyDown(window, { key: 'x' });
    fireEvent.pointerDown(window);
    await act(async () => {
      vi.advanceTimersByTime(2_000);
    });
    expect(calls).toHaveLength(50 + allCityStateArt().length + cityPopupArt().length);
  });

  it('FR-1311 the popups\' pictures are in the preload: every good, every building and labour, each once', () => {
    const popup = cityPopupArt();
    expect(new Set(popup).size).toBe(popup.length);
    for (const g of ['grain', 'steel', 'armaments', 'paper', 'fuel', 'horses'] as const) expect(popup).toContain(goodsArt(g as WarehouseCommodities));
    for (const b of ['textileMill', 'steelMill', 'railyard', 'shipyard', 'armoury', 'university'] as const) expect(popup).toContain(buildingArt(b));
    expect(popup).toContain(LABOUR_ART);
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
    await preloadCityArt([...allCityArt(), ...allCityStateArt()]);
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

describe('FR-1054 the shipped set is static', () => {
  it('FR-1054 the manifest says the set is static and the folder holds no strip or frame; the City\'s only motion is the smoke (FR-1724)', () => {
    const SET = join(ROOT, 'public', 'assets', 'city-development');
    const manifest = JSON.parse(readFileSync(join(SET, 'manifest.json'), 'utf8')) as { animation: string; layers: Record<string, unknown>[] };
    // A delivery with animation data fails here: wire it (CSS steps under prefers-reduced-motion: no-preference)
    expect(manifest.animation).toBe('Static tier review only; animation assets and runtime integration are not included.');
    for (const l of manifest.layers) expect(Object.keys(l).filter((k) => /anim|frame|sprite/i.test(k)), String(l.id)).toEqual([]);
    expect(readdirSync(join(SET, 'overlays')).filter((f) => /strip|frame|anim|sprite/i.test(f))).toEqual([]);
    expect(CSS().match(/@keyframes [\w-]+/g)).toEqual(['@keyframes city-smoke']);
    expect(CSS().match(/animation: [^;]+/g)).toEqual(['animation: city-smoke 10s linear infinite']);
    // The art wanted is asked for
    expect(readFileSync(join(ROOT, 'docs/art/missing-art.md'), 'utf8')).toMatch(/## 11\. City animation/);
  });
});

// FR-1075 to FR-1077 (roadmap G11, owner feedback 2026-12-09 "Idea to explore (G11)"): the railyard building is the
// Transport Office (Transport Orders); the train is the Railyard (freight cars, the G2 popup).
describe('FR-1075 FR-1076 FR-1077 the Transport Office and the Railyard apart', () => {
  it('FR-1075 the station\'s picture and label are the Transport Office; they open Transport Orders, as the HUD\'s button does', () => {
    const state = newGame({ seed: 1, world: 'continent' });
    const plot = cityPlots(state, nationOf(state, N1)).find((p) => p.id === 'transportOffice')!;
    expect(plot).toMatchObject({ name: 'Transport Office', note: 'Transport orders', target: { kind: 'transport' }, emptyReason: null });
    expect(CITY_LAYERS.find((l) => l.id === 'station')!.plots).toEqual(['transportOffice']);
    expect(labelledPlot('transportOffice')).toBe(true);
    openCity(state);
    const label = screen.getByTestId('city-transportOffice');
    expect(label.querySelector('[class*="name"]')!.textContent).toBe('Transport Office');
    expect(label.getAttribute('title')).toBe('Open Transport Office');
    fireEvent.click(label);
    expect(store().isTransportAllocationOpen).toBe(true);
    expect(store().cityBuilding).toBeNull();
    expect(store().isCityOpen).toBe(true);
    act(() => useGameStore.setState({ isTransportAllocationOpen: false }));
    // Its picture is a click area too (FR-962), handing the focus to the label
    const hit = screen.getByTestId('city-scene').querySelector<HTMLElement>('[data-hit="transportOffice"]')!;
    expect(hit.getAttribute('title')).toBe('Open Transport Office');
    fireEvent.click(hit);
    expect(store().isTransportAllocationOpen).toBe(true);
    expect(document.activeElement).toBe(label);
    // The station is no longer the Railyard: no Railyard label plate or click area on it
    expect(screen.getByTestId('city-scene').querySelector('[data-hit="railyard"]')).toBeNull();
  });

  it('FR-1076 the train is the Railyard\'s area: an outline over the train in the incoming-train patch, its own px', () => {
    const train = CITY_LAYERS.find((l) => l.id === 'incoming-train')!;
    expect(train.plots).toEqual(['railyard']);
    expect(LAYER_OF.railyard).toBe(train);
    const area = trainArea();
    expect(area.plot).toBe('railyard');
    // Its box is the outline's bounds inside the patch's box (a focus outlines the train), the outline in the box's px
    expect(area.x >= train.x && area.y >= train.y && area.x + area.width <= train.x + train.width && area.y + area.height <= train.y + train.height).toBe(true);
    expect(area.width).toBeLessThan(train.width);
    expect(area.hit.length).toBeGreaterThanOrEqual(8);
    for (const [x, y] of area.hit) expect(x >= 0 && x <= area.width && y >= 0 && y <= area.height, `${x},${y}`).toBe(true);
    expect(Math.min(...area.hit.map(([x]) => x))).toBe(0);
    expect(Math.min(...area.hit.map(([, y]) => y))).toBe(0);
    // The train, not the patch's whole ground: tighter than the manifest's outline (which reaches the lumber mill's yard)
    expect(area.y).toBeGreaterThan(train.y + Math.min(...train.hit.map(([, y]) => y)) + 20);
    // On the canvas: the engine's chimney (about 445, 582) and the first wagon (about 80, 635) are inside; the rail ahead
    // (540, 630) and the lumber mill's yard above the train (400, 550) are not
    const inside = ([cx, cy]: readonly [number, number]) => {
      const [px, py] = [cx - area.x, cy - area.y];
      let ok = false;
      area.hit.forEach(([x1, y1], i) => {
        const [x2, y2] = area.hit[(i + 1) % area.hit.length];
        if (y1 > py !== y2 > py && px < ((x2 - x1) * (py - y1)) / (y2 - y1) + x1) ok = !ok;
      });
      return ok;
    };
    expect(inside([445, 582])).toBe(true);
    expect(inside([80, 635])).toBe(true);
    expect(inside([540, 630])).toBe(false);
    expect(inside([400, 550])).toBe(false);
    expect(cityAreas().map((a) => a.plot)).toEqual(['tradeSchool', 'foreignOffice', 'railyard']);
  });

  it('FR-1076 the Railyard is a button over the train named "Railyard", "Open Railyard" its tooltip, after the Transport Office in the Tab order; it opens the freight cars', () => {
    openCity();
    const list = screen.getByRole('list', { name: 'Buildings' });
    const button = within(list).getByRole('button', { name: 'Railyard' });
    expect(button).toBe(screen.getByTestId('city-railyard'));
    expect(button.getAttribute('title')).toBe('Open Railyard');
    expect((button as HTMLButtonElement).disabled).toBe(false);
    expect(button.tabIndex).toBe(0);
    const li = button.closest('li')!;
    expect(li.getAttribute('data-area')).toBe('railyard');
    expect(li.style.getPropertyValue('--clip')).toBe(areaClipPath(trainArea()));
    expect(li.style.getPropertyValue('--top')).toBe(`${(trainArea().y / 1024) * 100}%`);
    const names = within(list).getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.querySelector('[class*="name"]')!.textContent);
    expect(names.slice(-3)).toEqual(['Transport Office', 'Railyard', 'Shipyard']);
    fireEvent.click(button);
    expect(store().cityBuilding).toBe('railyard');
    expect(store().isTransportAllocationOpen).toBe(false);
  });

  it('FR-1077 the Railyard popup keeps its name and the railyard picture in its banner; the freight car keeps that picture', () => {
    openCity();
    fireEvent.click(screen.getByTestId('city-railyard'));
    render(<CityBuildingModal />);
    const dialog = screen.getByRole('dialog', { name: 'Railyard' });
    const banner = within(dialog).getByTestId('popup-banner');
    expect(banner.querySelector('h2')!.textContent).toBe('Railyard');
    const art = buildingArt('railyard');
    expect(banner.querySelector('img')!.outerHTML).toContain(art.split('/').pop()!.replace(/\?.*$/, ''));
    expect(within(dialog).getByTestId('freight-cars')).toBeTruthy();
  });

  it('FR-1077 in the narrow layout both are cards: the Transport Office\'s label and the Railyard\'s plate (CSS and text)', () => {
    openCity();
    const office = screen.getByTestId('city-transportOffice');
    expect(office.textContent).toContain('Transport Office');
    const railyard = screen.getByTestId('city-railyard');
    expect(railyard.querySelector('[class*="name"]')!.textContent).toBe('Railyard');
    expect(railyard.querySelector('[class*="note"]')!.textContent).toBe('Freight cars');
    const css = CSS();
    expect(css).toMatch(/@media \(max-width: 900px\)[\s\S]*\.areaButton \{[^}]*clip-path: none;[\s\S]*\.areaButton \.plate \{[^}]*display: flex;/);
    // FR-1076: a label stands over the picture areas, so the train's area never takes the Transport Office label's click
    expect(css).toMatch(/\.plot \{[^}]*z-index: 1;/);
    expect(css).not.toMatch(/\.areaPlot \{[^}]*z-index/);
    // FR-1051: no tint under the pointer on the train either; a keyboard focus outlines its area
    expect(css).toMatch(/\.areaButton:focus-visible \{[^}]*outline: 3px solid var\(--color-accent\);/);
  });
});

// FR-1090 (owner comment on the preview 2026-12-10, "missing labels for the clickable areas"): the picture areas with no
// standing label (the Capitol's halves, the train) show their name on hover and keyboard focus; FR-1047 keeps the scene
// free of standing office labels.
describe('FR-1090 a picture area shows its name on hover and focus', () => {
  it('FR-1090 the Trade School, Foreign Office and Railyard areas each carry a hidden name plate outside the clipped button', () => {
    openCity();
    for (const id of ['tradeSchool', 'foreignOffice', 'railyard']) {
      const li = screen.getByTestId(`city-${id}`).closest('li')!;
      const label = within(li).getByTestId(`city-label-${id}`);
      expect(label.getAttribute('aria-hidden')).toBe('true');
      expect(label.closest('button')).toBeNull();
      expect(label.textContent).toBe(screen.getByTestId(`city-${id}`).getAttribute('aria-label'));
    }
  });

  it('FR-1090 the CSS hides the plate until the area is hovered or focused, and the narrow cards never show it', () => {
    const css = CSS();
    expect(css).toMatch(/\.areaLabel \{[^}]*position: absolute;[^}]*pointer-events: none;[^}]*visibility: hidden;/);
    expect(css).toMatch(/\.areaPlot:hover \.areaLabel,\s*\.areaPlot:focus-within \.areaLabel \{\s*visibility: visible;/);
    expect(css).toMatch(/@media[^{]*900px[\s\S]*\.areaLabel \{\s*display: none;/);
  });
});

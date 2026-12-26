// FR-958 to FR-962 (handoff of 2026-12-07, "Centered city development"): the City draws one painted base and a registered
// building-and-yard patch per site at the building's size. FR-958: the set is shipped byte for byte under
// public/assets/city-development/ and the table (components/city/cityDevelopment.ts) copies its manifest. FR-959: the level
// rule. FR-961, FR-962: the labels' anchors and the click areas' outlines.
import { describe, it, expect } from 'vitest';
import { createHash } from 'crypto';
import { readdirSync, readFileSync } from 'fs';
import { join, relative } from 'path';
import {
  CITY_BASE_ART,
  CITY_CANVAS,
  CITY_DEVELOPMENT_BASE,
  CITY_LAYERS,
  LAYER_OF,
  cityPatches,
  hitClipPath,
  labelAnchor,
  labelledPlot,
  layerArt,
  layerLevel,
  stepsReached,
  type CityLayer,
} from '@/components/city/cityDevelopment';
import { cityPlots } from '@/components/city/cityLayout';
import { BUILDINGS, capacitySteps, nextCapacity } from '@/definisions/industryBuildings';
import { POWER_PLANT_STEPS, nextPowerPlantCapacity } from '@/definisions/powerPlant';
import type { BuildingType } from '@/types/Industry';
import type { GameState } from '@/types/GameState';
import { game, N1, nationOf, setBuilding, setIndustry, setTechnologies } from '../engine/fixtures';

const ROOT = join(__dirname, '..', '..');
const SET = join(ROOT, 'public', 'assets', 'city-development');
const sha = (file: string) => createHash('sha256').update(readFileSync(join(SET, file))).digest('hex');

interface ManifestLayer {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  maxLevel: number;
  defaultLevel: number;
  anchor: string;
  runtimeIds: string[];
  hitPolygon: [number, number][];
  levels: { level: number; file: string; sha256: string }[];
}
const manifest = JSON.parse(readFileSync(join(SET, 'manifest.json'), 'utf8')) as {
  schemaVersion: number;
  canvas: { width: number; height: number };
  base: string;
  layers: ManifestLayer[];
};

/** The plots that differ from the manifest's runtimeIds since G8. */
// FR-1075, FR-1076 (G11): the station carries the Transport Office, the train the Railyard (the manifest: railyard, none)
const G8_PLOTS: Record<string, string[]> = {
  capitol: ['tradeSchool', 'foreignOffice'],
  'training-campus': ['university'],
  station: ['transportOffice'],
  'incoming-train': ['railyard'],
};
const layer = (id: string): CityLayer => CITY_LAYERS.find((l) => l.id === id)!;
const withOil = (state: GameState) => setTechnologies(state, N1, ...(nationOf(state, N1).technologies ?? []), 'oilDrilling');
const withPlant = (state: GameState, capacity: number, pendingCapacity = 0) => setIndustry(state, N1, { powerPlant: { capacity, pendingCapacity, fuel: 0 } });
const levelIn = (state: GameState, id: string) => {
  const nation = nationOf(state, N1);
  const plots = cityPlots(state, nation);
  const l = layer(id);
  return layerLevel(nation, l, plots.find((p) => p.id === l.plots[0])?.emptyReason === null);
};
const patchOf = (state: GameState, id: string) => cityPatches(nationOf(state, N1), cityPlots(state, nationOf(state, N1))).find((p) => p.layer.id === id);

describe('FR-958 the development set is shipped as delivered and the table copies its manifest', () => {
  it('FR-958 base.png and manifest.json are the handoff\'s bytes (its SHA256SUMS); the canvas is 1536 x 1024', () => {
    expect(sha('base.png')).toBe('8faefc93995f43d61923abf960efcc3a963cd739ce21c2e83ee37de8e0d5a266');
    expect(sha('manifest.json')).toBe('914412c5088198902eb06c34c10294e9524b7409ce4592bf116d9ea94135c775');
    expect(manifest.schemaVersion).toBe(2);
    expect(manifest.canvas).toEqual(CITY_CANVAS);
    expect(CITY_BASE_ART).toBe(`${CITY_DEVELOPMENT_BASE}${manifest.base}`);
  });

  it('FR-958 every layer of the table is the manifest\'s: box, z-index, top level, plots and outline, in its order', () => {
    expect(CITY_LAYERS.map((l) => l.id)).toEqual(manifest.layers.map((l) => l.id));
    for (const m of manifest.layers) {
      const l = layer(m.id);
      expect({ x: l.x, y: l.y, width: l.width, height: l.height, zIndex: l.zIndex, maxLevel: l.maxLevel }, m.id).toEqual({
        x: m.x, y: m.y, width: m.width, height: m.height, zIndex: m.zIndex, maxLevel: m.maxLevel,
      });
      // FR-1048, FR-1049 (owner 2026-12-09): the Capitol is the Trade School and the Foreign Office, the campus the University
      expect([...l.plots], m.id).toEqual(G8_PLOTS[m.id] ?? m.runtimeIds);
      expect(l.hit.map((p) => [...p]), m.id).toEqual(m.hitPolygon);
      expect(m.anchor, m.id).toBe('top-left');
      // Every box lies on the canvas
      expect(m.x >= 0 && m.y >= 0 && m.x + m.width <= CITY_CANVAS.width && m.y + m.height <= CITY_CANVAS.height, m.id).toBe(true);
    }
  });

  it('FR-958 each level\'s file is the table\'s name for it and has the manifest\'s checksum on disk', () => {
    for (const m of manifest.layers) {
      expect(m.levels.map((v) => v.level), m.id).toEqual(Array.from({ length: m.maxLevel }, (_, i) => i + 1));
      for (const v of m.levels) {
        expect(layerArt(layer(m.id), v.level), `${m.id} ${v.level}`).toBe(`${CITY_DEVELOPMENT_BASE}${v.file}`);
        expect(sha(v.file), v.file).toBe(v.sha256);
      }
    }
  });

  it('FR-958 every shipped overlay is named by the table, and the folder holds nothing else (no reference composite)', () => {
    const named = CITY_LAYERS.flatMap((l) => Array.from({ length: l.maxLevel }, (_, i) => layerArt(l, i + 1).slice(CITY_DEVELOPMENT_BASE.length)));
    const shipped = readdirSync(join(SET, 'overlays')).map((f) => `overlays/${f}`);
    expect(shipped).toHaveLength(48);
    expect([...named].sort()).toEqual([...shipped].sort());
    expect(readdirSync(SET).sort()).toEqual(['base.png', 'manifest.json', 'overlays']);
  });

  // Re-recorded by FR-1076 (roadmap G11): 17 plots; the incoming train is the Railyard (was decoration)
  it('FR-958 FR-1047 FR-1076 the 17 City plots each belong to exactly one layer; the incoming train is the Railyard', () => {
    const ids = cityPlots(game(), nationOf(game(), N1)).map((p) => p.id);
    expect(ids).toHaveLength(17);
    const owned = CITY_LAYERS.flatMap((l) => l.plots);
    expect([...owned].sort()).toEqual([...ids].sort());
    for (const id of ids) expect(LAYER_OF[id].plots, id).toContain(id);
    expect(layer('incoming-train').plots).toEqual(['railyard']);
    expect(layer('station').plots).toEqual(['transportOffice']);
  });

  it('FR-958 the set\'s folder is named by this table only, and kept byte for byte on a CRLF checkout', () => {
    const sources = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? sources(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : []));
    const table = join(ROOT, 'src', 'app', 'components', 'city', 'cityDevelopment.ts');
    const offenders = sources(join(ROOT, 'src', 'app')).filter((f) => f !== table && /city-development/.test(readFileSync(f, 'utf8')));
    expect(offenders.map((f) => relative(ROOT, f))).toEqual([]);
    const attributes = readFileSync(join(ROOT, '.gitattributes'), 'utf8').split(/\r?\n/).map((l) => l.trim());
    expect(attributes).toContain('public/assets/city-development/** -text');
  });
});

describe('FR-959 each building draws its current size', () => {
  it('FR-959 a level is how many ladder steps the capacity has reached', () => {
    expect([0, 1, 2, 3, 4, 7, 8, 16, 23, 24, 40].map((c) => stepsReached([2, 4, 8, 16, 24], c))).toEqual([0, 0, 1, 1, 2, 2, 3, 4, 4, 5, 5]);
    expect(capacitySteps('mill')).toEqual([2, 4, 8, 16, 24]);
    expect(capacitySteps('factory')).toEqual([1, 2, 4, 8, 12]);
    // The steps are the sizes the expansions reach (nextCapacity), and the Power Plant's are the factories' (FR-685)
    for (const kind of ['mill', 'factory'] as const) {
      const sizes = [nextCapacity(kind, 0)];
      while (sizes.length < 5) sizes.push(nextCapacity(kind, sizes[sizes.length - 1]));
      expect(sizes, kind).toEqual(capacitySteps(kind));
    }
    const plant = [nextPowerPlantCapacity(0)];
    while (plant.length < 5) plant.push(nextPowerPlantCapacity(plant[plant.length - 1]));
    expect(plant).toEqual([...POWER_PLANT_STEPS]);
  });

  it('FR-959 a capped production building draws the steps its built capacity reached, capped at 4; the pending build does not count', () => {
    const mills: [BuildingType, string][] = [['steelMill', 'steel-mill'], ['lumberMill', 'lumber-mill'], ['textileMill', 'textile-mill']];
    const factories: [BuildingType, string][] = [['metalWorks', 'metal-works'], ['furnitureFactory', 'furniture-factory'], ['clothingFactory', 'clothing-factory']];
    for (const [b, id] of mills) {
      expect(BUILDINGS[b].kind, b).toBe('mill');
      const at = (capacity: number, pendingCapacity = 0) => levelIn(setBuilding(game(), N1, b, { capacity, pendingCapacity }), id);
      expect([0, 2, 3, 4, 8, 16, 24, 32].map((c) => at(c)), b).toEqual([0, 1, 1, 2, 3, 4, 4, 4]);
      expect(at(2, 2), b).toBe(1);
      expect(at(0, 2), b).toBe(0);
    }
    for (const [b, id] of factories) {
      expect(BUILDINGS[b].kind, b).toBe('factory');
      const at = (capacity: number) => levelIn(setBuilding(game(), N1, b, { capacity, pendingCapacity: 0 }), id);
      expect([0, 1, 2, 3, 4, 8, 12].map(at), b).toEqual([0, 1, 2, 2, 3, 4, 4]);
    }
    // The refinery is a mill built from nothing after Oil Drilling (FR-683)
    const refinery = (capacity: number) => levelIn(setBuilding(withOil(game()), N1, 'refinery', { capacity, pendingCapacity: 0 }), 'refinery');
    expect([0, 2, 4, 8, 16].map(refinery)).toEqual([0, 1, 2, 3, 4]);
  });

  it('FR-959 a new game\'s mills and factories draw level 1, its refinery and Power Plant nothing', () => {
    const state = game();
    const nation = nationOf(state, N1);
    for (const b of ['steelMill', 'lumberMill', 'textileMill', 'metalWorks', 'furnitureFactory', 'clothingFactory'] as const) {
      expect(nation.industry.buildings[b]?.capacity, b).toBe(BUILDINGS[b].kind === 'mill' ? 2 : 1);
    }
    expect(['steel-mill', 'lumber-mill', 'textile-mill', 'metal-works', 'furniture-factory', 'clothing-factory'].map((id) => levelIn(state, id))).toEqual([1, 1, 1, 1, 1, 1]);
    expect(levelIn(state, 'refinery')).toBe(0);
    expect(levelIn(state, 'power-plant')).toBe(0);
  });

  it('FR-959 the Power Plant draws the factories\' ladder on its built capacity', () => {
    const at = (capacity: number, pending = 0) => levelIn(withPlant(withOil(game()), capacity, pending), 'power-plant');
    expect([0, 1, 2, 4, 8, 12, 16].map((c) => at(c))).toEqual([0, 1, 2, 3, 4, 4, 4]);
    expect(at(0, 1)).toBe(0);
  });

  it('FR-959 food processing has no size: its largest picture while its plot is open (always: it is unlimited)', () => {
    expect(BUILDINGS.foodProcessing.unlimited).toBe(true);
    expect(levelIn(game(), 'farm')).toBe(4);
    expect(levelIn(setBuilding(game(), N1, 'foodProcessing', { capacity: 0, pendingCapacity: 0 }), 'farm')).toBe(4);
    expect(layerLevel(nationOf(game(), N1), layer('farm'), false)).toBe(0);
  });

  it('FR-959 a closed capped plot draws no patch whatever its capacity (a refinery before Oil Drilling from an old save)', () => {
    const state = setBuilding(game(), N1, 'refinery', { capacity: 8, pendingCapacity: 0 });
    expect(layerLevel(nationOf(state, N1), layer('refinery'), false)).toBe(0);
    expect(layerLevel(nationOf(state, N1), layer('refinery'), true)).toBe(3);
  });

  it('FR-959 the warehouse, railyard and shipyard draw their largest picture; the civic sites and the train their one', () => {
    const state = game();
    expect(['warehouse', 'station', 'shipyard'].map((id) => levelIn(state, id))).toEqual([4, 2, 2]);
    expect(['capitol', 'army', 'training-campus', 'incoming-train'].map((id) => levelIn(state, id))).toEqual([1, 1, 1, 1]);
    // The army precinct stands even where there is no army (its label says why, FR-728)
    expect(cityPlots(state, nationOf(state, N1)).find((p) => p.id === 'armoury')!.emptyReason).toBe('No army on this map');
  });

  it('FR-959 FR-960 capacity 0 draws no patch (the base\'s empty lot); capacity at a step draws that level\'s file', () => {
    const empty = setBuilding(game(), N1, 'steelMill', { capacity: 0, pendingCapacity: 0 });
    expect(patchOf(empty, 'steel-mill')).toBeUndefined();
    expect(cityPlots(empty, nationOf(empty, N1)).find((p) => p.id === 'steelMill')!.emptyReason).toBe('Not built');
    for (const [capacity, level] of [[2, 1], [4, 2], [8, 3], [16, 4], [24, 4]]) {
      const state = setBuilding(game(), N1, 'steelMill', { capacity, pendingCapacity: 0 });
      expect(patchOf(state, 'steel-mill'), String(capacity)).toMatchObject({ level, src: `${CITY_DEVELOPMENT_BASE}overlays/steel-mill-l${level}.png` });
    }
    expect(patchOf(withPlant(withOil(game()), 4), 'power-plant')?.src).toBe(`${CITY_DEVELOPMENT_BASE}overlays/power-plant-l3.png`);
    // A new game draws 13 patches: every site but the refinery and the Power Plant
    const ids = cityPatches(nationOf(game(), N1), cityPlots(game(), nationOf(game(), N1))).map((p) => p.layer.id);
    expect(ids).toEqual(CITY_LAYERS.map((l) => l.id).filter((id) => id !== 'refinery' && id !== 'power-plant'));
  });
});

describe('FR-961 FR-962 the labels and the click areas', () => {
  // Re-recorded by FR-1047: a label only where a plot is alone on its layer; the Capitol's halves have none
  // Re-recorded by FR-1076 (roadmap G11): the train is the Railyard's lone plot but its picture is its control, no label
  it('FR-961 FR-1047 FR-1076 each label stands near the bottom of its layer, centred; only a layer\'s lone plot has one, not the train', () => {
    for (const l of CITY_LAYERS) {
      for (const plot of l.plots) {
        expect(labelledPlot(plot), plot).toBe(l.plots.length === 1 && l.id !== 'incoming-train');
        const at = labelAnchor(plot);
        expect(at.y, plot).toBe(l.y + l.height - 8);
        expect(at.x, plot).toBe(l.x + l.width / 2);
      }
    }
    expect(layer('capitol').plots).toEqual(['tradeSchool', 'foreignOffice']);
    expect(layer('training-campus').plots).toEqual(['university']);
  });

  it('FR-962 a click area is the layer\'s outline as a clip-path in percent of its box', () => {
    const army = layer('army');
    const path = hitClipPath(army);
    expect(path.startsWith('polygon(0% 87.88%, 1.37% 76.14%,')).toBe(true);
    expect(path.split(',')).toHaveLength(army.hit.length);
    for (const l of CITY_LAYERS) for (const [x, y] of l.hit) expect(x >= 0 && x <= l.width && y >= 0 && y <= l.height, l.id).toBe(true);
  });
});

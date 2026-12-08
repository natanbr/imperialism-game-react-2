// FR-965 to FR-970: the interface themes of the UI kit (Q-17). The theme is view state on <html data-theme> and in
// localStorage (styles/uiTheme.ts); tokens.css holds one [data-theme] block per theme, each with the same tokens, and
// every theme keeps FR-094's text contrast on its own papers.
import { existsSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import {
  applyUiTheme,
  currentUiTheme,
  DEFAULT_UI_THEME,
  storedUiTheme,
  UI_THEME_BOOT_SCRIPT,
  UI_THEME_STORAGE_KEY,
  UI_THEMES,
} from '@/styles/uiTheme';

const ROOT = join(__dirname, '..', '..');
const TOKENS = readFileSync(join(ROOT, 'src/app/styles/tokens.css'), 'utf8');
const declarations = (block: string) => new Map([...block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
const themeBlocks = new Map([...TOKENS.matchAll(/\[data-theme="([\w-]+)"\]\s*\{([^}]*)\}/g)].map((m) => [m[1], declarations(m[2])]));
const base = declarations(TOKENS.replace(/\[data-theme="[\w-]+"\]\s*\{[^}]*\}/g, ''));

/** A token's #rrggbb value in a theme: its block first, then the base palette, following var() chains. */
const valueIn = (theme: string, name: string): string => {
  const raw = themeBlocks.get(theme)?.get(name) ?? base.get(name);
  if (raw === undefined) throw new Error(`undefined ${name}`);
  const ref = /^var\((--[\w-]+)\)$/.exec(raw)?.[1];
  return ref ? valueIn(theme, ref) : raw;
};

/** WCAG 2.2 contrast ratio of two #rrggbb colours. */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
    if (!m) throw new Error(`not a #rrggbb colour: ${hex}`);
    const [r, g, bl] = m.slice(1).map((v) => {
      const c = parseInt(v, 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const IDS = UI_THEMES.map((t) => t.id);
const SURFACES = ['--color-surface', '--color-surface-sunken', '--color-surface-raised'];

/** A fake Storage holding `value` under the theme key; `fail` makes it throw as a blocked storage does. */
const storage = (value: string | null, fail = false) => {
  const written: [string, string][] = [];
  return {
    written,
    getItem: (key: string) => {
      if (fail) throw new Error('blocked');
      return key === UI_THEME_STORAGE_KEY ? value : null;
    },
    setItem: (key: string, v: string) => {
      if (fail) throw new Error('blocked');
      written.push([key, v]);
    },
  };
};

describe('FR-969 the interface theme is view state: <html data-theme> and localStorage', () => {
  it('FR-965 four themes, Brick and parchment the default (the owner\'s pick, Q-17)', () => {
    expect(UI_THEMES).toEqual([
      { id: 'brick', label: 'Brick and parchment' },
      { id: 'walnut', label: 'Walnut and ledger' },
      { id: 'slate', label: 'Slate and brass' },
      { id: 'limestone', label: 'Limestone and sage' },
    ]);
    expect(DEFAULT_UI_THEME).toBe('brick');
    expect(UI_THEME_STORAGE_KEY).toBe('imperialism-remake.ui-theme');
  });

  it('FR-969 a stored theme comes back; nothing stored, an unknown value or a blocked storage gives the default', () => {
    for (const id of IDS) expect(storedUiTheme(storage(id))).toBe(id);
    expect(storedUiTheme(storage(null))).toBe('brick');
    expect(storedUiTheme(storage('mahogany'))).toBe('brick');
    expect(storedUiTheme(storage('Walnut'))).toBe('brick');
    expect(storedUiTheme(storage('walnut', true))).toBe('brick');
    expect(storedUiTheme(undefined)).toBe('brick');
  });

  it('FR-969 choosing a theme sets data-theme and stores it; a blocked storage still shows it', () => {
    const root = { dataset: {} as DOMStringMap } as HTMLElement;
    const store = storage(null);
    applyUiTheme('slate', root, store);
    expect(root.dataset.theme).toBe('slate');
    expect(store.written).toEqual([[UI_THEME_STORAGE_KEY, 'slate']]);
    expect(currentUiTheme(root)).toBe('slate');
    expect(() => applyUiTheme('walnut', root, storage(null, true))).not.toThrow();
    expect(root.dataset.theme).toBe('walnut');
    expect(currentUiTheme({ dataset: { theme: 'nonsense' } as DOMStringMap } as HTMLElement)).toBe('brick');
    expect(currentUiTheme(undefined)).toBe('brick');
  });

  it('FR-969 the boot script shows a stored theme before the first paint and ignores an invalid or blocked one', () => {
    const run = (store: ReturnType<typeof storage>) => {
      const attributes: Record<string, string> = { 'data-theme': 'brick' };
      const document = { documentElement: { setAttribute: (k: string, v: string) => (attributes[k] = v) } };
      new Function('document', 'localStorage', UI_THEME_BOOT_SCRIPT)(document, store);
      return attributes['data-theme'];
    };
    expect(run(storage('limestone'))).toBe('limestone');
    expect(run(storage('walnut'))).toBe('walnut');
    expect(run(storage('<script>'))).toBe('brick');
    expect(run(storage(null))).toBe('brick');
    expect(run(storage('slate', true))).toBe('brick');
  });

  it('FR-969 layout.tsx renders the default on <html> and runs the boot script in <head>; the store never names the theme', () => {
    const layout = readFileSync(join(ROOT, 'src/app/layout.tsx'), 'utf8');
    expect(layout).toMatch(/<html[^>]*data-theme=\{DEFAULT_UI_THEME\}/);
    expect(layout).toMatch(/<head>\s*<script dangerouslySetInnerHTML=\{\{ __html: UI_THEME_BOOT_SCRIPT \}\} \/>\s*<\/head>/);
    const gameState = readFileSync(join(ROOT, 'src/app/types/GameState.ts'), 'utf8');
    expect(gameState).not.toMatch(/uiTheme|ui-theme|data-theme/);
  });
});

describe('FR-965 FR-966 every theme block in tokens.css defines the same tokens', () => {
  const CHROME = [
    '--chrome-frame',
    '--chrome-frame-edge',
    '--chrome-frame-highlight',
    '--chrome-ribbon',
    '--chrome-ribbon-ink',
    '--chrome-ribbon-muted',
    '--chrome-brass',
    '--chrome-material',
    '--chrome-texture-size',
  ];
  const UI = [
    '--color-surface',
    '--color-surface-sunken',
    '--color-surface-raised',
    '--color-ink',
    '--color-ink-muted',
    '--color-line',
    '--color-border',
    '--color-border-strong',
    '--color-accent',
    '--color-accent-strong',
    '--color-on-accent',
    '--color-good',
    '--color-warn',
    '--color-bad',
    '--color-art-backing',
  ];

  it('FR-965 one block per theme id, each with exactly the chrome and interface tokens', () => {
    expect([...themeBlocks.keys()]).toEqual(IDS);
    for (const id of IDS) expect([...themeBlocks.get(id)!.keys()].sort(), id).toEqual([...CHROME, ...UI].sort());
  });

  it('FR-966 no theme touches the map, nation, minor, relation, army-arrow, ground or river colours', () => {
    const mapish = /^--color-(land|sea|nation|minor|relation|map|ground|river|army|arrow|rail|sea-name|military|province|flag|highlight|worker)/;
    for (const id of IDS) expect([...themeBlocks.get(id)!.keys()].filter((n) => mapish.test(n)), id).toEqual([]);
    // The map keeps the old accent for its selection (MapView.module.css .wrapper points --color-accent at it)
    expect(base.get('--color-map-accent')).toBe('#1f6f78');
    expect(base.get('--color-worker-selected')).toBe('var(--color-map-accent)');
    const map = readFileSync(join(ROOT, 'src/app/components/MapView.module.css'), 'utf8');
    const wrapper = map.slice(map.indexOf('.wrapper {'), map.indexOf('}', map.indexOf('.wrapper {')));
    expect(wrapper).toMatch(/--color-accent: var\(--color-map-accent\);/);
    expect(wrapper).toMatch(/--color-on-accent: var\(--color-map-on-accent\);/);
  });

  it('FR-966 the map keeps the base interface colours: .wrapper sets every themed token and every alias built on one', () => {
    const map = readFileSync(join(ROOT, 'src/app/components/MapView.module.css'), 'utf8');
    const at = map.indexOf('.wrapper {');
    const wrapper = declarations(map.slice(at, map.indexOf('}', at)));
    const themed = new Set([...themeBlocks.get('brick')!.keys()].filter((n) => n.startsWith('--color-')));
    // An alias in :root whose var() chain reaches a themed token is computed on <html> with the theme's value
    const reaches = (name: string): boolean => {
      if (themed.has(name)) return true;
      const ref = /var\((--[\w-]+)\)/.exec(base.get(name) ?? '')?.[1];
      return ref !== undefined && reaches(ref);
    };
    const needed = [...base.keys()].filter((n) => reaches(n) && n !== '--foreground' && n !== '--background');
    expect(needed.filter((n) => !wrapper.has(n))).toEqual([]);
    // Each themed colour points at its base copy, which equals the base palette's value
    for (const name of [...themed].filter((n) => !n.startsWith('--color-accent') && n !== '--color-on-accent')) {
      const copy = name.replace('--color-', '--color-base-');
      expect(wrapper.get(name), name).toBe(`var(${copy})`);
      expect(base.get(copy), copy).toBe(base.get(name));
    }
  });

  it('FR-971 each theme\'s material is a small WebP in public/assets/ui-kit, named after the theme', () => {
    for (const id of IDS) {
      expect(valueIn(id, '--chrome-material')).toBe(`url("/assets/ui-kit/${id}.webp")`);
      const file = join(ROOT, 'public/assets/ui-kit', `${id}.webp`);
      expect(existsSync(file), file).toBe(true);
      expect(readFileSync(file).subarray(8, 12).toString('ascii')).toBe('WEBP');
      expect(statSync(file).size).toBeLessThan(80_000);
    }
  });
});

describe('FR-094 FR-968 every theme keeps the text contrast on its own papers and ribbon', () => {
  for (const id of IDS) {
    it(`FR-094 ${id}: muted, good, warn, danger and body text at 4.5:1 or more on each paper`, () => {
      const pairs: [string, string][] = [
        ...SURFACES.flatMap((s): [string, string][] => [
          ['--color-ink', s],
          ['--color-ink-muted', s],
          ['--color-good', s],
          ['--color-warn', s],
          ['--color-text-danger', s],
        ]),
        ['--color-text-danger', '--color-bg-danger'],
        ['--color-on-accent', '--color-accent'],
        ['--color-on-accent', '--color-accent-strong'],
        ['--color-accent', '--color-surface'],
      ];
      const low = pairs
        .map(([text, bg]) => ({ pair: `${text} on ${bg}`, ratio: Math.round(contrast(valueIn(id, text), valueIn(id, bg)) * 100) / 100 }))
        .filter(({ ratio }) => ratio < 4.5);
      expect(low).toEqual([]);
    });

    it(`FR-968 ${id}: the ribbon's inks, and the top bar's good, bad and warn, at 4.5:1 or more on the ribbon`, () => {
      const ribbon = valueIn(id, '--chrome-ribbon');
      const low = ['--chrome-ribbon-ink', '--chrome-ribbon-muted', '--chrome-ribbon-good', '--chrome-ribbon-bad', '--chrome-ribbon-warn']
        .map((ink) => ({ ink, ratio: Math.round(contrast(valueIn(id, ink), ribbon) * 100) / 100 }))
        .filter(({ ratio }) => ratio < 4.5);
      expect(low).toEqual([]);
    });

    it(`FR-353 FR-807 ${id}: the goods backing stands off each paper (1.25:1 to 2:1) and every nation and minor colour reaches 3:1`, () => {
      const backing = SURFACES.map((s) => contrast(valueIn(id, '--color-art-backing'), valueIn(id, s)));
      expect(backing.every((r) => r >= 1.25 && r < 2), backing.join(', ')).toBe(true);
      const nations = [...base.keys()].filter((n) => /^--color-(nation|minor)-\d+$/.test(n));
      expect(nations.length).toBeGreaterThanOrEqual(23);
      const low = nations.flatMap((n) => SURFACES.map((s) => ({ n, s, ratio: contrast(valueIn(id, n), valueIn(id, s)) }))).filter(({ ratio }) => ratio < 3);
      expect(low).toEqual([]);
    });
  }
});

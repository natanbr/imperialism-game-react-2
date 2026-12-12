// NR-044: Windows and macOS file systems ignore letter case. `components/city` held both `CityView.tsx` and `cityView.ts`;
// an import of "./city/CityView" tried `CityView.ts` first, which on Windows is `cityView.ts`, so `tsc` and the build saw
// the wrong module (fixed by renaming it `cityLayout.ts`). No two modules in one folder may differ only by letter case.
import { describe, expect, it } from 'vitest';
import { readdirSync } from 'fs';
import { join, relative } from 'path';

const ROOT = join(__dirname, '..', '..');
/** The extensions an extensionless import resolves (TypeScript, Next and Vitest). */
const MODULE = /\.(tsx?|jsx?|mjs|cjs|json)$/;

/** Per folder below `dir`, the module names (extension dropped) that equal another one but for letter case. */
function caseClashes(dir: string): string[] {
  const entries = readdirSync(dir, { withFileTypes: true });
  const byLower = new Map<string, Set<string>>();
  for (const entry of entries) {
    if (!entry.isFile() || !MODULE.test(entry.name)) continue;
    const stem = entry.name.replace(MODULE, '');
    byLower.set(stem.toLowerCase(), (byLower.get(stem.toLowerCase()) ?? new Set()).add(stem));
  }
  const here = [...byLower.values()].filter(stems => stems.size > 1).map(stems => `${relative(ROOT, dir)}: ${[...stems].sort().join(', ')}`);
  return [...here, ...entries.filter(e => e.isDirectory()).flatMap(e => caseClashes(join(dir, e.name)))];
}

describe('NR-044 no two modules in one folder differ only by letter case', () => {
  it('NR-044 src, tests and e2e hold no such pair', () => {
    expect(['src', 'tests', 'e2e'].flatMap(folder => caseClashes(join(ROOT, folder)))).toEqual([]);
  });
});

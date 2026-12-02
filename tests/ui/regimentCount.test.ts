import { describe, expect, it } from 'vitest';
import { regimentCountText, REGIMENT_TYPES, REGIMENTS } from '@/engine';
import type { RegimentType } from '@/engine';

// FR-725 (roadmap IS-10, M18l open question 5): a count of regiments agrees with its number.
describe('FR-725 regiment counts', () => {
  it('FR-725 one regiment takes the singular noun, more take the plural', () => {
    expect(regimentCountText('regulars', 1)).toBe('1 Regular');
    expect(regimentCountText('regulars', 2)).toBe('2 Regulars');
    expect(regimentCountText('minutemen', 1)).toBe('1 Minuteman');
    expect(regimentCountText('minutemen', 4)).toBe('4 Minutemen');
    expect(regimentCountText('hussars', 1)).toBe('1 Hussar');
    expect(regimentCountText('combatEngineers', 1)).toBe('1 Combat Engineer');
  });

  it('FR-725 collective names stay as they are, and zero takes the plural', () => {
    expect(regimentCountText('artillery', 1)).toBe('1 Artillery');
    expect(regimentCountText('lightArtillery', 1)).toBe('1 Light Artillery');
    expect(regimentCountText('militia', 1)).toBe('1 Militia');
    expect(regimentCountText('guards', 1)).toBe('1 Guards');
    expect(regimentCountText('rifleInfantry', 1)).toBe('1 Rifle Infantry');
    expect(regimentCountText('regulars', 0)).toBe('0 Regulars');
  });

  it('FR-725 every type has a count text that starts with the number and keeps the plural name above one', () => {
    const all = Object.keys(REGIMENTS) as RegimentType[];
    expect(all.length).toBeGreaterThanOrEqual(REGIMENT_TYPES.length);
    for (const type of all) {
      expect(regimentCountText(type, 3)).toBe(`3 ${REGIMENTS[type].name}`);
      expect(regimentCountText(type, 1)).toMatch(/^1 [A-Z]/);
    }
  });
});

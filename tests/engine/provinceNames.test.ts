// FR-809: a Great Power's provinces on the Random map carry place names on land edition 2.
import { describe, expect, it } from 'vitest';
import { newGame } from '@/engine';

const names = (powers: 2 | 3 | 4, landEdition?: 2) =>
  newGame({ seed: 11, world: 'random', greatPowers: powers, ...(landEdition && { landEdition }) }).provinces;

describe('FR-809 named provinces on the Random map', () => {
  it.each([2, 3, 4] as const)('with %i Great Powers every power province has its own place name, minors keep theirs', powers => {
    const provinces = names(powers, 2);
    const power = provinces.filter(p => p.startOwnerId.startsWith('nation-'));
    expect(power).toHaveLength(powers * 4);
    for (const p of power) expect(p.name).not.toMatch(/Province \d/);
    expect(new Set(power.map(p => p.name.split(' ').slice(1).join(' '))).size).toBe(power.length);
    expect(provinces.find(p => p.id === 'province-nation-1-1')!.name).toBe('Testland Crownmere');
    expect(provinces.find(p => p.id === 'province-nation-2-4')!.name).toBe('Valdoria Saltreach');
    for (const p of provinces.filter(q => !q.startOwnerId.startsWith('nation-'))) expect(p.name).not.toMatch(/Province/);
  });

  it('edition 1 (engine baselines, saves made before FR-809) keeps "Province n"', () => {
    expect(names(4).find(p => p.id === 'province-nation-3-2')!.name).toBe('Corvenia Province 2');
  });
});

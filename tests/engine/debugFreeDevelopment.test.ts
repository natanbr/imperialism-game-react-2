// FR-681 (owner review round 2, 2026-11-30: "a Debug panel for free development"): on the Demo level the human may switch
// on free development: a level needs no invention and costs nothing. Refused on every other level (NR-037).
import { describe, expect, it } from 'vitest';
import { DEVELOPMENT_COST } from '@/definisions/workPrices';
import { applyOrder, tryApplyOrder } from '@/engine/orders/apply';
import { developsFree } from '@/engine/orders/debugOrders';
import type { Order } from '@/engine/orders/Order';
import { validateOrder } from '@/engine/orders/validate';
import type { GameState } from '@/types/GameState';
import { ResourceType as R } from '@/types/Resource';
import { TerrainType as Land } from '@/types/Tile';
import { WorkerType as W } from '@/types/Workers';
import { deepFreeze, game, N1, N2, put, setTechnologies, setTile, T, tileAt, treasury, workerId } from './fixtures';

const site = T.farm1;
const rancher = workerId(N1, W.Rancher);
const sw = (on: boolean, nationId = N1): Order => ({ kind: 'setDebugOption', nationId, option: 'freeDevelopment', on });
/** N1's Rancher on fertile hills with wool at `level`, no technology owned: the next level needs an invention. */
const woolSite = (level: number, difficulty: GameState['difficulty'] = 'demo'): GameState =>
  ({ ...setTechnologies(put(setTile(game(), site, { terrain: Land.FertileHills, resource: { type: R.Wool, discovered: true, level } }), rancher, site), N1), difficulty });
const develop: Order = { kind: 'startDevelopment', nationId: N1, workerId: rancher, tileId: site };

describe('FR-681 free development on Demo', () => {
  it('the fixture: N1 is the human; without the switch the wool level needs Spinning Jenny', () => {
    expect(game().nations.find(n => n.id === N1)?.controller).toBe('human');
    expect(validateOrder(woolSite(1), develop)).toEqual({ ok: false, reason: 'missing-technology', techId: 'spinningJenny' });
  });

  it('switched on, every level starts with no invention and no price; off again restores the rules', () => {
    for (const level of [0, 1, 2]) {
      const on = deepFreeze(applyOrder(woolSite(level), sw(true)));
      expect(developsFree(on, N1)).toBe(true);
      const { state, result } = tryApplyOrder(on, develop);
      expect(result).toEqual({ ok: true });
      expect(treasury(state, N1)).toBe(treasury(on, N1));
      expect(tileAt(state, site).developmentJob?.targetLevel).toBe(level + 1);
    }
    const off = applyOrder(applyOrder(woolSite(1), sw(true)), sw(false));
    expect(developsFree(off, N1)).toBe(false);
    expect(validateOrder(off, develop)).toEqual({ ok: false, reason: 'missing-technology', techId: 'spinningJenny' });
  });

  it('it skips the price even with an empty treasury, and only for the nation that switched it on', () => {
    const broke = applyOrder({ ...woolSite(0), nations: woolSite(0).nations.map(n => ({ ...n, treasury: 0 })) }, sw(true));
    expect(validateOrder(broke, develop)).toEqual({ ok: true });
    expect(DEVELOPMENT_COST[1]).toBeGreaterThan(0);
    expect(developsFree(broke, N2)).toBe(false);
  });

  it('NR-037 refused on Normal (and the state untouched); a computer nation may not switch it', () => {
    const normal = woolSite(1, 'normal');
    expect(validateOrder(normal, sw(true))).toEqual({ ok: false, reason: 'invalid-target' });
    expect(applyOrder(normal, sw(true))).toBe(normal);
    const computerN2 = { ...woolSite(1), nations: woolSite(1).nations.map(n => n.id === N2 ? { ...n, controller: 'scripted' as const } : n) };
    expect(validateOrder(computerN2, sw(true, N2))).toEqual({ ok: false, reason: 'not-owner' });
    // A stray flag in a Normal state does nothing
    expect(developsFree({ ...normal, debug: { freeDevelopment: [N1] } }, N1)).toBe(false);
  });

  it('the other checks still hold: the worker type, the site and one job per tile', () => {
    const on = applyOrder(woolSite(1), sw(true));
    const farmer = workerId(N1, W.Farmer);
    expect(validateOrder(put(on, farmer, site), { ...develop, workerId: farmer }).ok).toBe(false);
    const busy = applyOrder(on, develop);
    expect(validateOrder(busy, develop).ok).toBe(false);
  });
});

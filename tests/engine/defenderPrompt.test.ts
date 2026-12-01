// FR-704, FR-705 (the defender prompt, rules 08 section 7, rules 11 section 5.3). The continent, seed 1: Testland's
// North-East borders Arvelia (minor-1); its start army (2 Regulars, 1 Artillery) is in South-West; rail allowance 3.
import { describe, expect, it } from 'vitest';
import { defenceDeployment, deploymentSize, threatenedProvinces } from '@/engine/army/defence';
import { homeApproach, withFleets } from '@/engine/navy/fleets';
import { tryApplyOrder } from '@/engine/orders/apply';
import type { GameState } from '@/types/GameState';
import { deepFreeze, N1, N2, setPair } from './fixtures';
import { addRegiments, ARVELIA, ARVELIA_P, continent, NE1, SW1 } from './armyFixtures';
import { frigate } from './blockadeFixture';

const atWarWithArvelia = (): GameState => {
  const s = setPair(continent(), N1, ARVELIA, { war: { since: 1, aggressors: [ARVELIA] } });
  return addRegiments(s, ARVELIA, ARVELIA_P, ['regulars', 'regulars']);
};

describe('FR-704 threatened provinces', () => {
  it('none at peace', () => {
    expect(threatenedProvinces(continent(), N1)).toEqual([]);
  });

  it('a stronger enemy army across the border threatens the province, named with its owner', () => {
    expect(threatenedProvinces(atWarWithArvelia(), N1)).toEqual([{ provinceId: NE1, enemyId: ARVELIA, kind: 'border', enemyStrength: expect.any(Number) }]);
  });

  it('our own strength there at least as large: no threat', () => {
    const s = addRegiments(atWarWithArvelia(), N1, NE1, ['grenadiers', 'grenadiers', 'grenadiers', 'grenadiers']);
    expect(threatenedProvinces(s, N1)).toEqual([]);
  });

  it('an uncontested enemy landing site off the coast threatens it; a contested one does not', () => {
    let s = setPair(continent(), N1, N2, { war: { since: 1, aggressors: [N2] } });
    const home = homeApproach(s, N1)!;
    s = withFleets(s, [{ ...frigate(N2, home), siteSinceTurn: 1 }]);
    expect(threatenedProvinces(s, N1)).toEqual([{ provinceId: home.provinceId, enemyId: N2, kind: 'landing', enemyStrength: 0 }]);
    const contested = withFleets(s, [{ ...s.fleets[0], contested: true, contestedWith: ['x'] }]);
    expect(threatenedProvinces(contested, N1)).toEqual([]);
  });
});

describe('FR-705 the Defense Minister deploys by rail', () => {
  it('strongest free regiments first, within the rail allowance, each order valid in sequence', () => {
    const s = deepFreeze(atWarWithArvelia());
    const orders = defenceDeployment(s, N1, NE1);
    expect(orders).toEqual([{ kind: 'moveArmy', nationId: N1, fromProvinceId: SW1, toProvinceId: NE1, regimentIds: ['regiment-3', 'regiment-1'], via: 'rail' }]);
    let working = s;
    for (const order of orders) {
      const applied = tryApplyOrder(working, order);
      expect(applied.result).toEqual({ ok: true });
      working = applied.state;
    }
    expect(deploymentSize(s, orders)).toEqual({ regiments: 2, strength: 26 });
  });

  it('regiments already ordered this turn stay; nothing to send gives no order', () => {
    const s = atWarWithArvelia();
    const marched = tryApplyOrder(s, { kind: 'moveArmy', nationId: N1, fromProvinceId: SW1, toProvinceId: 'province-nation-1-se',
      regimentIds: ['regiment-1', 'regiment-2', 'regiment-3'] }).state;
    expect(defenceDeployment(marched, N1, NE1)).toEqual([]);
  });

  it('never from another threatened province, nor to a province not ours', () => {
    const s = atWarWithArvelia();
    expect(defenceDeployment(s, N1, ARVELIA_P)).toEqual([]);
    const sourceThreatened = setPair(addRegiments(s, N2, 'province-nation-2-nw', ['regulars']), N1, N2, { war: { since: 1, aggressors: [N2] } });
    const threats = threatenedProvinces(sourceThreatened, N1).map(t => t.provinceId);
    const orders = defenceDeployment(sourceThreatened, N1, NE1);
    for (const order of orders) expect(threats).not.toContain(order.kind === 'moveArmy' ? order.fromProvinceId : '');
  });
});

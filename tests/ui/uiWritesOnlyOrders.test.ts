// FR-022: components and hooks change the game only by submitting orders. A source scan, so a
// new component that writes the store or calls the engine's apply or resolve functions fails here.
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';

const ROOT = join(__dirname, '..', '..');
const UI_DIRS = ['src/app/components', 'src/app/hooks'];
const UI_FILES = ['src/app/page.tsx'];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

const files = [...UI_DIRS.flatMap((d) => sourceFiles(join(ROOT, d))), ...UI_FILES.map((f) => join(ROOT, f))];

describe('FR-022 the UI changes the game only through submitOrder', () => {
  it('scans the UI sources', () => {
    expect(files.length).toBeGreaterThan(20);
  });

  it('no component or hook writes the store state directly', () => {
    const offenders = files.filter((f) => /\.setState\s*\(/.test(readFileSync(f, 'utf8')));
    expect(offenders.map((f) => relative(ROOT, f))).toEqual([]);
  });

  it("no component or hook calls the engine's apply or resolve functions", () => {
    const offenders = files.filter((f) => /\b(applyOrder|tryApplyOrder|resolveTurn|applyTurnOrders|runTurnPhases)\b/.test(readFileSync(f, 'utf8')));
    expect(offenders.map((f) => relative(ROOT, f))).toEqual([]);
  });

  it('FR-178 FR-175 the diplomacy screens are scanned and send every order they build through submitOrder', () => {
    // M6 QA fix round (FR-237): the per-country card became the list (CountryList.tsx) and the details pane (CountryDetails.tsx)
    const screens = [
      'src/app/components/DiplomacyModal.tsx',
      'src/app/components/diplomacy/CountryList.tsx',
      'src/app/components/diplomacy/CountryDetails.tsx',
      'src/app/components/AcceptOfferModal.tsx',
    ];
    const scanned = files.map((f) => relative(ROOT, f).replace(/\\/g, '/'));
    expect(screens.filter((f) => !scanned.includes(f))).toEqual([]);
    // The two that send orders (the dialog hands submitOrder to the details pane) call submitOrder; none reaches the game
    // another way (the checks above cover setState and the engine's apply and resolve functions)
    const senders = ['src/app/components/diplomacy/CountryDetails.tsx', 'src/app/components/AcceptOfferModal.tsx'];
    const silent = senders.filter((f) => !/\bsubmitOrder\(/.test(readFileSync(join(ROOT, f), 'utf8')));
    expect(silent).toEqual([]);
  });

  it('FR-194 FR-195 the Board of Trade and the Deal Book are scanned; the board sends its bids and offers through submitOrder', () => {
    const screens = ['src/app/components/MarketModal.tsx', 'src/app/components/market/BoardOfTrade.tsx', 'src/app/components/DealBookModal.tsx'];
    const scanned = files.map((f) => relative(ROOT, f).replace(/\\/g, '/'));
    expect(screens.filter((f) => !scanned.includes(f))).toEqual([]);
    expect(/\bsubmitOrder\(/.test(readFileSync(join(ROOT, 'src/app/components/market/BoardOfTrade.tsx'), 'utf8'))).toBe(true);
    // FR-599/604: a read-only Deal Book → a read-only statement and exactly one live account Order.
    const book = readFileSync(join(ROOT, 'src/app/components/DealBookModal.tsx'), 'utf8');
    expect([...book.matchAll(/\bkind:\s*"([^"]+)"/g)].map(match => match[1])).toEqual(['openCredit']);
    expect(book.match(/\bsubmitOrder\s*\(/g)).toHaveLength(1);
    expect(book.match(/\bsubmitOrder\(order\)/g)).toHaveLength(1);
  });

  it('FR-210 FR-211 FR-212 FR-1055 the army markers, the Army screen and the Armoury are scanned; the two screens send their orders through submitOrder', () => {
    const screens = ['src/app/components/Tile/TileArmy.tsx', 'src/app/components/ArmyModal.tsx', 'src/app/components/ArmouryModal.tsx'];
    const scanned = files.map((f) => relative(ROOT, f).replace(/\\/g, '/'));
    expect(screens.filter((f) => !scanned.includes(f))).toEqual([]);
    // FR-1055: the Armoury hands submitOrder to the shared unit grid, which sends each arrow's Order through it
    const senders = ['src/app/components/ArmyModal.tsx', 'src/app/components/city/UnitGrid.tsx'];
    expect(senders.filter((f) => !/\bsubmitOrder\(/.test(readFileSync(join(ROOT, f), 'utf8')))).toEqual([]);
    expect(/<UnitGrid view=\{grid\} submitOrder=\{submitOrder\} \/>/.test(readFileSync(join(ROOT, 'src/app/components/ArmouryModal.tsx'), 'utf8'))).toBe(true);
    // A marker only opens the Army screen: it builds no order
    expect(/\bsubmitOrder\b/.test(readFileSync(join(ROOT, 'src/app/components/Tile/TileArmy.tsx'), 'utf8'))).toBe(false);
  });

  it('FR-230 FR-231 the Attack screen and the Battle screen are scanned; the Attack screen sends its attack through submitOrder, the Battle screen builds no order', () => {
    const screens = ['src/app/components/AttackModal.tsx', 'src/app/components/BattleModal.tsx'];
    const scanned = files.map((f) => relative(ROOT, f).replace(/\\/g, '/'));
    expect(screens.filter((f) => !scanned.includes(f))).toEqual([]);
    expect(/\bsubmitOrder\(/.test(readFileSync(join(ROOT, 'src/app/components/AttackModal.tsx'), 'utf8'))).toBe(true);
    // The replay reads the battle report only (FR-231)
    expect(/\bsubmitOrder\b/.test(readFileSync(join(ROOT, 'src/app/components/BattleModal.tsx'), 'utf8'))).toBe(false);
  });

  it('FR-298 FR-301 the Council screen and its view are scanned and build no order: the player does not vote (Imp1: the screen is a report)', () => {
    const screens = ['src/app/components/CouncilModal.tsx', 'src/app/components/council/councilView.ts', 'src/app/components/HUD/TurnIndicator.tsx'];
    const scanned = files.map((f) => relative(ROOT, f).replace(/\\/g, '/'));
    expect(screens.filter((f) => !scanned.includes(f))).toEqual([]);
    expect(screens.filter((f) => /\bsubmitOrder\b/.test(readFileSync(join(ROOT, f), 'utf8')))).toEqual([]);
  });

  it('the UI uses no pre-M1 worker action of the store', () => {
    const old = /\b(moveSelectedWorkerToTile|moveAndStartProspecting|moveAndStartDevelopment|moveAndStartConstruction|purchaseTransportCapacityIncrease|setTransportAllocations|cancelAction)\s*\(/;
    const offenders = files.filter((f) => old.test(readFileSync(f, 'utf8')));
    expect(offenders.map((f) => relative(ROOT, f))).toEqual([]);
  });
});

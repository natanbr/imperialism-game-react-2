import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { expect, it } from 'vitest';
import { NEW_GAME_ORIGINAL_RULES, newGame } from '@/engine/newGame';
import { readSave, saveOf, type SavedGame } from '@/store/persistence';
import { createGameStore } from '@/store/rootStore';
import { replaySession } from '@/store/sessionReplay';
import { CURRENT_LAND_EDITION } from '@/types/World';
import { COMPUTER_SETTINGS, type ComputerSettings } from '@/engine/ai/computerSettings';
import type { Difficulty } from '@/types/GameState';

const digest = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const saved = (store: ReturnType<typeof createGameStore>) => saveOf(store.getState(), new Date(0));
/** FR-1181 (J15): the save without the turn log's `trade-round` events, display data only: every older digest holds on it. */
const withoutRound = <T extends { eventLog: SavedGame['eventLog'] }>(save: T): T =>
  ({ ...save, eventLog: save.eventLog.map(report => ({ ...report, events: report.events.filter(e => e.type !== 'trade-round') })) });
const read = (value: unknown) => readSave({ getItem: () => JSON.stringify(value) });

it('FR-588 NR-038 passes Random size and seed through store creation and session replacement', () => {
  const options = { seed: 0, world: 'random', randomMapSize: 'large' } as const;
  const store = createGameStore(options);
  // FR-809: the app starts Random maps on its land edition too (2: named provinces; 3, FR-690: and mountains).
  // D3 (FR-1028): and with D3's computer answers
  const expected = newGame({ ...options, landEdition: CURRENT_LAND_EDITION, computerDiplomacy: true, militiaRegrowth: true, originalRules: NEW_GAME_ORIGINAL_RULES, originalCouncil: true });
  expect(store.getState().game).toEqual(expected);
  store.getState().startNewGame({ seed: 42 });
  store.getState().startNewGame(options);
  expect(store.getState().game).toEqual(expected);
});

it('NR-038 preserves the serialized seed-only, app, Normal and Demo fixed starts byte for byte', () => {
  const starts = {
    engine: newGame(7),
    app: createGameStore({ seed: 7 }).getState().game,
    // T1 (FR-1272): the app's start before militia regrowth (FR-1270) is still the same bytes
    appBeforeT1: newGame({ seed: 7, world: 'continent', landEdition: 5, levelStart: true, computerDiplomacy: true }),
    // T5 (FR-1291): the app's start before the original Council (41 turns) is still the same bytes
    appBeforeT5: newGame({ seed: 7, world: 'continent', landEdition: 5, levelStart: true, computerDiplomacy: true, militiaRegrowth: true }),
    // FR-1455: the app's start before land edition 6 is still the same bytes
    appEdition5: newGame({ seed: 7, world: 'continent', landEdition: 5, levelStart: true, computerDiplomacy: true, militiaRegrowth: true, originalCouncil: true }),
    // FR-1459: and before land edition 7
    appEdition6: newGame({ seed: 7, world: 'continent', landEdition: 6, levelStart: true, computerDiplomacy: true, militiaRegrowth: true, originalCouncil: true }),
    // FR-1560: and before the small original rules
    appBeforeR2: newGame({ seed: 7, world: 'continent', landEdition: 7, levelStart: true, computerDiplomacy: true, militiaRegrowth: true, originalCouncil: true }),
    // FR-1580: and before the bank's warnings
    appBeforeBank: newGame({ seed: 7, world: 'continent', landEdition: 7, levelStart: true, computerDiplomacy: true, militiaRegrowth: true, originalCouncil: true, originalRules: ['open-credit', 'colony-prices', 'minor-mines'] }),
    // FR-684: the app's start before FR-585, the original land, is still the same bytes.
    appOriginalLand: newGame({ seed: 7, world: 'continent' }),
    // FR-690: the app's start on land edition 2, before the hills and mountains, is still the same bytes.
    appEdition2: newGame({ seed: 7, world: 'continent', landEdition: 2 }),
    // FR-875: and on land edition 3, before the longer rivers
    appEdition3: newGame({ seed: 7, world: 'continent', landEdition: 3 }),
    // FR-933: and on land edition 4, before the full terrain and the town seats
    appEdition4: newGame({ seed: 7, world: 'continent', landEdition: 4 }),
    demoIslands: newGame({ seed: 7, world: 'two-islands', difficulty: 'demo' }),
    demoContinent: newGame({ seed: 7, world: 'continent', difficulty: 'demo' }),
  };
  expect(Object.fromEntries(Object.entries(starts).map(([id, game]) => [id, digest(game)]))).toEqual({
    // FR-585 FR-684 re-recorded: the app now starts on land edition 2 (rivers and new land), de74b00e… -> 8d465be2….
    // FR-690 re-recorded: the app now starts on land edition 3 (hills and mountains, the human without hill rail), 8d465be2… -> 77600402….
    // FR-875 re-recorded: the app now starts on land edition 4 (longer and more rivers), 77600402… -> a29645a4….
    // FR-930 to FR-933 re-recorded: the app now starts on land edition 5 (full terrain, gems, town seats), a29645a4… -> ed5324a2….
    // D3 (FR-1028) re-recorded: the app's game is now marked `computerDiplomacy` (D3's computer answers), ed5324a2… -> 85b906bc….
    // T1 (FR-1270) re-recorded: the app's game is now marked `militiaRegrowth`, 85b906bc… -> da2e3b0f… (the old bytes: appBeforeT1).
    // T5 (FR-1291) re-recorded: the app's game is now marked `originalCouncil` and lasts 41 turns, da2e3b0f… -> 98711455… (the old bytes: appBeforeT5).
    // FR-1455 re-recorded: the app now records land edition 6 (the continent's land is edition 5's), 98711455… -> 57ad32cc… (the old bytes: appEdition5).
    // FR-1459 re-recorded: the app now records land edition 7 (the continent's land is still edition 5's), 57ad32cc… -> 578fb182… (the old bytes: appEdition6).
    // FR-1560 re-recorded: the app's game now has the small original rules (credit open, the minors' ore at level 0), 578fb182… -> daea6657… (the old bytes: appBeforeR2).
    // FR-1580 re-recorded: the app's game now also has the bank's warnings, daea6657… -> f9c4e34c… (the old bytes: appBeforeBank).
    app: 'f9c4e34c39239b63e79f66462625a5e545d6d0fa50fcfcb7b7cbefdef2ddc321',
    appBeforeBank: 'daea66578d110edba5cb35ba51a7de1dcd794598ef403a7f63160d586bbae8bc',
    appBeforeR2: '578fb1828bfae235a0997342a21add498097660aebf8880580c0e3019958d6b4',
    appEdition6: '57ad32cc95a600a0e978bfaba4472a5a8ef627d42507a2fec48e85619c33d9b0',
    appEdition5: '98711455831cbe92b85db42fbac9672e6d69f65d1d1ad30b55e4db96319cfa74',
    appBeforeT5: 'da2e3b0fae9413d03cb58424403c95f6303fcecfcc03f8281a3672924fc05267',
    appBeforeT1: '85b906bcc6d32e81de42b66dfbb4ba2fc30ec691af7d54b9c8d38bf2b35752e0',
    appEdition4: 'a29645a441e97e9ccf7a15e8eed3b6d489d32f6002414b10702c5f250f91ada4',
    appEdition3: '7760040299952a342611592f6d5731e299813367a823ee693d50fb1530b97953',
    appEdition2: '8d465be253b6abebc15e61f3eebeb0fc54eef462f2aaad054ad9bae26d8df767',
    appOriginalLand: 'de74b00e5429cb7c21d65956af274bb6433c412c54a120fbbcd6dec774f7672b',
    demoContinent: '3143f1f4e9bcdb11b98055fce48922ee230dcd213eeefa547751c2ddf1a4abff',
    demoIslands: '49a12b09dcc542a2e75e13b8fb16332d36c77b2c659cf17aa06a126134bfce20',
    engine: 'ce71eedcc639aa1c02d3b5a33f9ab6ece2dc361ef8cc27e1835ec9a894ab1298',
  });
  for (const world of ['two-islands', 'continent'] as const) {
    for (const difficulty of ['demo', 'normal'] as const) {
      const options = { seed: 7, world, difficulty };
      const game = newGame(options);
      expect(newGame({ ...options, randomMapSize: 'large' })).toStrictEqual(game);
      expect(game).not.toHaveProperty('randomMapSize');
      expect(game).not.toHaveProperty('councilCalendar');
    }
  }
});

// D4 (FR-1019 to FR-1022): this chain pins the rules revisions on one campaign, so its Normal computer plays the row
// before D4 (every D4 knob off): D4's guard Order on turn 1 (FR-1019) would change every digest below without any rule
// changing. D4's own play and its replay are pinned in tests/engine/computerNavyArmy.test.ts (FR-1022).
function withNormalBeforeD4<T>(fn: () => T): T {
  const table = COMPUTER_SETTINGS as Record<Difficulty, ComputerSettings>;
  const d4 = table.normal;
  table.normal = { ...d4, war: { ...d4.war, generalToFront: false }, garrison: { ...d4.garrison, guardCapital: false },
    navy: { ...d4.navy, warFrigates: 0, contestFrigates: 0, repairBelowHull: 0 } };
  try {
    return fn();
  } finally {
    table.normal = d4;
  }
}

// T2 (FR-1125, FR-1273 to FR-1275): from turn 1 the deals settle at this turn's clearing price and Normal plans with its T2
// row, so the game played here changed and every digest of the marker chains below moved (each line keeps the old prefix).
it('NR-038 FR-616 FR-626 FR-627 pins the same unmarked custom 400-turn campaign under current rules, including its meeting at turn 10', () => {
  withNormalBeforeD4(() => {
    const old = createGameStore({ game: newGame({ seed: 7, world: 'continent', turnLimit: 400 }) });
    for (let turn = 1; turn < 10; turn++) old.getState().advanceTurn();
    // FR-735: last turn's prices (the Board's rise and fall marks) are session data the pinned save predates
    const { rankHistory: newHistory, lastTurnPrices: _marks, ...original } = saved(old);
    expect(_marks).toBeDefined();
    expect(newHistory?.map(record => record.turn)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    // FR-616: fishing changes freight, stock and later orders. The settled game also records the M18d rules revision.
    // Turn 10: 544df1968c34056c07e33246c47f5a50d2ed8206ba51d2cfa7b5215831c0aa3a -> e842158982c0889a30494b72cdd0bffcc6f85c2836f2bbb9619a0339fc282b05.
    // FR-626 / FR-627, seed 7 turn 10: e842158982c0889a30494b72cdd0bffcc6f85c2836f2bbb9619a0339fc282b05 -> 1cd5a212843f098b0fa773e108ac6977e5b5658eceb9496ae066dcb6d799219d.
    // Only the rules revision changed on these turns. Substituting the M18d marker must recover each old digest exactly.
    expect(digest({ ...withoutRound(original), game: { ...original.game, rulesRevision: 'm18d' } })).toBe('080cb71b88171a9599d5434a3ebc963c4866461e38dc1d4568f1ff3b3f69bc39'); // T2 (FR-1273): was e8421589…
    // Chain m18h -> m18i -> m18j, marker only at each step: substituting each older marker recovers its digest exactly.
    // FR-627 / FR-628: towns-first settlement gets its own revision. T10 M18h -> M18i:
    // 1cd5a212843f098b0fa773e108ac6977e5b5658eceb9496ae066dcb6d799219d -> f00cd079d245a34de9b82176c1a06086ffbe29d378c0dfa6b99a78b6a1d733da.
    expect(digest({ ...withoutRound(original), game: { ...original.game, rulesRevision: 'm18h' } })).toBe('403f57cc36ec2aa47bcb776f3446859aac97515f3a9c0aaaac4e6c929bbbe484'); // T2 (FR-1273): was 1cd5a212…
    expect(digest({ ...withoutRound(original), game: { ...original.game, rulesRevision: 'm18i' } })).toBe('7727eb1786b1ea0d98bf7f03733b9f5ed341a0cb5569257aa5b5a55586ba6b4b'); // T2 (FR-1273): was f00cd079…
    // FR-642 / FR-641, seed 7 turn 10: the settled game records the M18j rules revision; no Developer is granted by then.
    // T10 M18i -> M18j: f00cd079d245a34de9b82176c1a06086ffbe29d378c0dfa6b99a78b6a1d733da -> 8469011799cda7124c22c21b562c3dd4c925392faebceb2e7054e444f3415348.
    expect(digest({ ...withoutRound(original), game: { ...original.game, rulesRevision: 'm18j' } })).toBe('ad4ba1a7aff15b686f5aec37ef952d3cd1f93f4271b260b379787ceca23bba57'); // T2 (FR-1273): was 84690117…
    // FR-662: T10 M18j -> M18q, only the rules revision changed (no refinery runs in this campaign):
    // 8469011799cda7124c22c21b562c3dd4c925392faebceb2e7054e444f3415348 -> 57e56403f68df4ee0179b5e84dafaf89ee110ff1ade304f751d9f18a86aebf4c.
    expect(digest({ ...withoutRound(original), game: { ...original.game, rulesRevision: 'm18q' } })).toBe('95f02176d76d75ef9498a8276957b703e9866f9934160435a41d9670038f05ca'); // T2 (FR-1273): was 57e56403…
    // FR-671: T10 M18q -> M18r, only the rules revision changed (no blockade in this campaign):
    // 57e56403f68df4ee0179b5e84dafaf89ee110ff1ade304f751d9f18a86aebf4c -> 6c0e6aa1f62e44b6537a8280025d35fb6d87ec5984cc5ce3ceebeb244ff10e5e.
    expect(digest({ ...withoutRound(original), game: { ...original.game, rulesRevision: 'm18r' } })).toBe('21807c371c92d267b5f7f7ec4ce6e0368c609927599743349b96c6c45f334b3f'); // T2 (FR-1273): was 6c0e6aa1…
    // FR-748: T10 M18r -> M18t, only the rules revision changed (no Great Power offer was left unsold for the other to buy):
    // 6c0e6aa1f62e44b6537a8280025d35fb6d87ec5984cc5ce3ceebeb244ff10e5e -> 61c03f9825565ad452a994ba5586d99f8da3f22b2612a23f3d1593d4a45479cc.
    expect(digest({ ...withoutRound(original), game: { ...original.game, rulesRevision: 'm18t' } })).toBe('1d51920b8a48b24352b25aed8fd87a2d0549bddfa4a3ce43cabba98d1493fe9a'); // T2 (FR-1273): was 61c03f98…
    // FR-713 / FR-714: T10 M18t -> "medals", only the rules revision changed (no battle and no General by turn 10):
    // 61c03f9825565ad452a994ba5586d99f8da3f22b2612a23f3d1593d4a45479cc -> e66acc025a12d5aaa11c54e2fce6e7a2254143828782af139b1258bca7e3c6fa.
    expect(digest({ ...withoutRound(original), game: { ...original.game, rulesRevision: 'medals' } })).toBe('fa913ca28619c39dc3165a52e3e7701fee12477186763401132d186dc39a39c2'); // T2 (FR-1273): was e66acc02…
    // FR-688 / FR-689: T10 "medals" -> "conquest", only the rules revision changed (no conquest by turn 10):
    // e66acc025a12d5aaa11c54e2fce6e7a2254143828782af139b1258bca7e3c6fa -> 1a6905fd9073f39f0d73a1db12e5fb1d787bb7f27b24b30b16eda50ff31531e5.
    expect(digest({ ...withoutRound(original), game: { ...original.game, rulesRevision: 'conquest' } })).toBe('b35f0fd95fc66340fedd5d4f2385e988cfb786a14f63dfacbf98c56f8b23f043'); // T2 (FR-1273): was 1a6905fd…
    // FR-830: T10 "conquest" -> "ports", only the rules revision changed (no blockade by turn 10):
    // 1a6905fd9073f39f0d73a1db12e5fb1d787bb7f27b24b30b16eda50ff31531e5 -> 5a6a37889155859b563ed9ed229ff45fe613994c5216ae761313402a5e537069.
    expect(digest({ ...withoutRound(original), game: { ...original.game, rulesRevision: 'ports' } })).toBe('ebcba137830b595554c3ef23b092919191996a62708ac574e6bcfe0ce1a342e3'); // T2 (FR-1273): was 5a6a3788…
    // FR-1202 (J9): T10 "ports" -> "j9", only the rules revision changed (no port by turn 10, so no depot rides on one):
    // 5a6a37889155859b563ed9ed229ff45fe613994c5216ae761313402a5e537069 -> 9859e94bcc7c47623df1d3d2d902f49845bd046f453705a6640348f73cc6d59a.
    expect(digest({ ...withoutRound(original), game: { ...original.game, rulesRevision: 'j9' } })).toBe('a5d7802588b7cb6451d3c37bea23d9f46f0a2e9a03f41ad3cb8586dd8770f500'); // T2 (FR-1273): was 9859e94b…
    // FR-1162 (J11): T10 "j9" -> "j11", only the rules revision changed (no war on a minor by turn 10):
    // 9859e94bcc7c47623df1d3d2d902f49845bd046f453705a6640348f73cc6d59a -> d81d7ab6aeb216f2bd0a804164af105cd5caee20fa8756e520fb9b0cb6c1e1d4.
    expect(digest({ ...withoutRound(original), game: { ...original.game, rulesRevision: 'j11' } })).toBe('a2fa95d88f942afe0e3ff0d5c0c10e67480f32f3f186263e9e57cd8b14714648'); // T2 (FR-1273): was d81d7ab6…
    // FR-1198 (J10): T10 "j11" -> "j10", only the rules revision changed (no militia regrowth marker, colony march, Admiral or aggression yet):
    // d81d7ab6aeb216f2bd0a804164af105cd5caee20fa8756e520fb9b0cb6c1e1d4 -> 421a7fe48c0c216c7814b794d20e45e0ac5ab8e00e57a408007ac903ef259a31.
    expect(digest({ ...withoutRound(original), game: { ...original.game, rulesRevision: 'j10' } })).toBe('ab71487757df192f9b370a0366d15e4cfd4e6bb1ace6844a704a34d5766e73c3'); // T2 (FR-1273): was 421a7fe4…
    // FR-1231 (J4): T10 "j10" -> "j4", only the rules revision changed (no sale cut short by the holds; the computer orders as before):
    // 421a7fe48c0c216c7814b794d20e45e0ac5ab8e00e57a408007ac903ef259a31 -> 96e899b4591f14da2b91d25dead1254b38018913dda0fd2f7edc10f5bbdb31fc.
    expect(digest({ ...withoutRound(original), game: { ...original.game, rulesRevision: 'j4' } })).toBe('cf668966ceb4e2f9c7241d35b21ab38425967e95bdc9c305909402809df5cf17'); // T2 (FR-1273): was 96e899b4…
    // FR-1245 (J18): T10 "j4" -> "j18", only the rules revision changed (the computer picks no seller):
    // 96e899b4591f14da2b91d25dead1254b38018913dda0fd2f7edc10f5bbdb31fc -> 63f9c32bba6c1ad2e21f143543d6ca49c19df9ef072f864b4b8fe7f5830cadea.
    expect(digest({ ...withoutRound(original), game: { ...original.game, rulesRevision: 'j18' } })).toBe('fbf95d9a486752082e3d9ab3f1b9163c8295253faa11bef52f65b7642f7aa3d4'); // T2 (FR-1273): was 63f9c32b…
    // FR-1266 (J21): "j18" -> "j21", only the rules revision changed (no `tradeWithoutConsulate` marker); FR-1273 (T2): "j25" since T2:
    expect(digest(withoutRound(original))).toBe('007aebe4d7378caf829a8ccc26f4a92c36aaa188d3060360c19aee21d2eff098'); // FR-1665: "sqn", only the rules revision changed, was 7cf24731…; T2 (FR-1273): was d28b6398…
    // FR-1181 (J15): the latest turn's log gains its public `trade-round` event, nothing else:
    // FR-1231 (J4): was e257052337f18484e618f551efffa40264412fa017c1262a79d50eebcdf96328 under "j10"
    // FR-1254 (J20): the event also records each Great Power's holds: b02ed34e… -> c1c4c84f…
    // FR-1245 (J18): was b02ed34ee14592dc28a622240439b218808e40a4bef535f32e35068c97bc257e under "j4"
    expect(digest(original)).toBe('926689a8fcc1d7ce42eeb042757a25f43da1edbe8afcebdb199f3b08d71d1e08'); // FR-1665: "sqn", was 26a6c1b7…; T2 (FR-1273): was f6b3a2c7…
    const slot = read(original);
    if (slot.kind !== 'usable') throw new Error('Expected a usable v1 save');
    const restored = createGameStore({ seed: 1 });
    restored.getState().restoreGame(slot.save);
    expect(replaySession(slot.save)).toEqual(slot.save.game);
    restored.getState().advanceTurn();
    const { rankHistory: continuedHistory, lastTurnPrices: _afterMarks, ...after } = saved(restored);
    expect(_afterMarks).toBeDefined(); // FR-735: the marks' prices, as above
    expect(continuedHistory?.map(record => record.turn)).toEqual([10]);
    expect(after.eventLog.at(-1)?.events.some(e => e.type === 'council-met')).toBe(true);
    expect(replaySession(after)).toEqual(after.game);
    // FR-616, turn 11: 27dc351a2b8b4e08222d5de3d68c11397a9d39b2b94409e771b3f1fb739fd3b2 -> 15436a8c378d346598bda6ca9b41ac8aac1b14d9ec62981ee4638e2f63b8f847.
    // FR-626 / FR-627, seed 7 turn 11: 15436a8c378d346598bda6ca9b41ac8aac1b14d9ec62981ee4638e2f63b8f847 -> 78f6ae8d549f9361e8c46251b4f5e1a468a00bfc5582132936583218cf602b22.
    expect(digest({ ...withoutRound(after), game: { ...after.game, rulesRevision: 'm18d' } })).toBe('044e9fc6c9fd03368c170480b854f2f4dd63f73ddf14ab077fc675c0b7cf5ed2'); // T2 (FR-1273): was 15436a8c…
    // FR-627 / FR-628: T11 M18h -> M18i, again only the settlement revision changed:
    // 78f6ae8d549f9361e8c46251b4f5e1a468a00bfc5582132936583218cf602b22 -> a7bb70e7c341ce56dbd873ff83b86b11e7c9c359addad6f205cc5131989e91b8.
    expect(digest({ ...withoutRound(after), game: { ...after.game, rulesRevision: 'm18h' } })).toBe('bb17d1ab7229f36115fd419c561d07a49054a8b1ce6d7de24890ffdd2ff9d1e0'); // T2 (FR-1273): was 78f6ae8d…
    expect(digest({ ...withoutRound(after), game: { ...after.game, rulesRevision: 'm18i' } })).toBe('148b183dff5eebb7187fedf330a543d6558920c5d8466ff59ca6e436bd38a428'); // T2 (FR-1273): was a7bb70e7…
    // FR-642 / FR-641, seed 7 turn 11: T11 M18i -> M18j, only the rules revision changed again:
    // a7bb70e7c341ce56dbd873ff83b86b11e7c9c359addad6f205cc5131989e91b8 -> 779c9c01c3e8399f8ad62cb5ae4c6090228e00074c7d19d26e5d8a3b82231fce.
    expect(digest({ ...withoutRound(after), game: { ...after.game, rulesRevision: 'm18j' } })).toBe('fc7bfb67ba9759fb4f0e88fc87dedd01a61ad638eb79c6c33da736d01ae59d31'); // T2 (FR-1273): was 779c9c01…
    // FR-662, seed 7 turn 11: T11 M18j -> M18q, only the rules revision changed again:
    // 779c9c01c3e8399f8ad62cb5ae4c6090228e00074c7d19d26e5d8a3b82231fce -> d639a324ee51b35d54b365616006e8218bd14d0b74483558f701a06492fe9a72.
    expect(digest({ ...withoutRound(after), game: { ...after.game, rulesRevision: 'm18q' } })).toBe('fa329e38633714737563b0ac92323c1b022350cab6c2ae68706f09a32a21ccd8'); // T2 (FR-1273): was d639a324…
    // FR-671, seed 7 turn 11: T11 M18q -> M18r, only the rules revision changed again:
    // d639a324ee51b35d54b365616006e8218bd14d0b74483558f701a06492fe9a72 -> 4663ec3b01e55d40469a16151172ff4b4aac4f12cd845e770fef9ae38fd9caed.
    expect(digest({ ...withoutRound(after), game: { ...after.game, rulesRevision: 'm18r' } })).toBe('ea7c9f4177eabdb5fad670a2b2cc25ec06309dfd4446282c237c90b99be80e39'); // T2 (FR-1273): was 4663ec3b…
    // FR-748, seed 7 turn 11: T11 M18r -> M18t, only the rules revision changed again:
    // 4663ec3b01e55d40469a16151172ff4b4aac4f12cd845e770fef9ae38fd9caed -> 25a15395342da9876884b869bde4a7820341149e30e5cbec25bda623ffd9ab55.
    expect(digest({ ...withoutRound(after), game: { ...after.game, rulesRevision: 'm18t' } })).toBe('80218ca46756d7b219a210298255b9c5d9231fdf6e7f3f6d2884389f975c83c1'); // T2 (FR-1273): was 25a15395…
    // FR-713 / FR-714, seed 7 turn 11: T11 M18t -> "medals", only the rules revision changed again:
    // 25a15395342da9876884b869bde4a7820341149e30e5cbec25bda623ffd9ab55 -> d2b791eb4b2c14df0b7b131b92d66d68983d0635994039c8cf14dc104e95ffac.
    expect(digest({ ...withoutRound(after), game: { ...after.game, rulesRevision: 'medals' } })).toBe('cb1f86fa45b0834a15dd3a0085c9b0f25f2f2aa433ca2141359c70b4bd98b2f6'); // T2 (FR-1273): was d2b791eb…
    // FR-688 / FR-689, seed 7 turn 11: T11 "medals" -> "conquest", only the rules revision changed again:
    // d2b791eb4b2c14df0b7b131b92d66d68983d0635994039c8cf14dc104e95ffac -> 646bd96e124c03bb9f8752ba854d4fc09c6f5365e55af06f69e283f61e1eaa33.
    expect(digest({ ...withoutRound(after), game: { ...after.game, rulesRevision: 'conquest' } })).toBe('052534555fc8fedaf65ef5b8f6918688c1af0d35888fd87020da931abb98de7c'); // T2 (FR-1273): was 646bd96e…
    // FR-830, seed 7 turn 11: T11 "conquest" -> "ports", only the rules revision changed again:
    // 646bd96e124c03bb9f8752ba854d4fc09c6f5365e55af06f69e283f61e1eaa33 -> 2916fbed39e9b7f94fbafd0ccf86e592fcc43f28e22475cc67faa64dbd014b20.
    expect(digest({ ...withoutRound(after), game: { ...after.game, rulesRevision: 'ports' } })).toBe('2121f74c107dbd81c323aa2837178eb635e04e35282823066ee1a5c7701a99bb'); // T2 (FR-1273): was 2916fbed…
    // FR-1202 (J9), seed 7 turn 11: T11 "ports" -> "j9", only the rules revision changed again:
    // 2916fbed39e9b7f94fbafd0ccf86e592fcc43f28e22475cc67faa64dbd014b20 -> eb7df0a01c614ec7ec86676460710178bf0d4594bbeccbe45867cfcb6798768c.
    expect(digest({ ...withoutRound(after), game: { ...after.game, rulesRevision: 'j9' } })).toBe('ee5e5d8a934a8b9427f777e1ff9b550aa221f824ed9e2b8b3bed0115b9e51c30'); // T2 (FR-1273): was eb7df0a0…
    // FR-1162 (J11), seed 7 turn 11: T11 "j9" -> "j11", only the rules revision changed again:
    // eb7df0a01c614ec7ec86676460710178bf0d4594bbeccbe45867cfcb6798768c -> f8a2f13c90eefadab8845a62b1d64a676e0d9c9acd27bba1c725bea9f9d5bff0.
    expect(digest({ ...withoutRound(after), game: { ...after.game, rulesRevision: 'j11' } })).toBe('1240ad187fe2d2165e14a73c9d7e7cb10b8c18e0d81ce3775a69bbdc9780d2de'); // T2 (FR-1273): was f8a2f13c…
    // FR-1198 (J10): T11 "j11" -> "j10", only the rules revision changed (no militia regrowth marker, colony march, Admiral or aggression yet):
    // f8a2f13c90eefadab8845a62b1d64a676e0d9c9acd27bba1c725bea9f9d5bff0 -> e8ba0bfea242b7d869b19fc09630996f97d4905d5abf5744b3441f3e4a4d8400.
    expect(digest({ ...withoutRound(after), game: { ...after.game, rulesRevision: 'j10' } })).toBe('beca94b1cb49b9aa38bd60e9c12fcdfe6d44f2b1f4de99e5e862ab584d4ed0f0'); // T2 (FR-1273): was e8ba0bfe…
    // FR-1231 (J4): T11 "j10" -> "j4", only the rules revision changed (no sale cut short by the holds; the computer orders as before):
    // e8ba0bfea242b7d869b19fc09630996f97d4905d5abf5744b3441f3e4a4d8400 -> 348464996cca605d68400b67c2635a7fe7797e0a136363a698679f5957cb600d.
    expect(digest({ ...withoutRound(after), game: { ...after.game, rulesRevision: 'j4' } })).toBe('5a8af645be0db1396e6e11f3fdbbd0f81c7307a4ec757a828ecc7b9471d2feef'); // T2 (FR-1273): was 34846499…
    // FR-1245 (J18): T11 "j4" -> "j18", only the rules revision changed (the computer picks no seller):
    // 348464996cca605d68400b67c2635a7fe7797e0a136363a698679f5957cb600d -> afcfcf7ff9b56538997daf0ba3b1da4fc71cb6ad9d5ba914fbdee11172e008f3.
    expect(digest({ ...withoutRound(after), game: { ...after.game, rulesRevision: 'j18' } })).toBe('60f0dda074f3162f7a7221683f5148ecdf2206cea7a30db32644c82e2fe51f73'); // T2 (FR-1273): was afcfcf7f…
    // FR-1266 (J21): "j18" -> "j21", only the rules revision changed (no `tradeWithoutConsulate` marker); FR-1273 (T2): "j25" since T2:
    expect(digest(withoutRound(after))).toBe('2e7daccb325b6410fc79159788a50fb46ae0a7a9963a364f0116effbd56a1ebd'); // FR-1665: "sqn", was 47c1c327…; T2 (FR-1273): was a0738643…
    // FR-1181 (J15): the latest turn's log gains its public `trade-round` event, nothing else:
    // FR-1231 (J4): was 4460021cf8a07cee5a8673ad146a4f2cebacaf354de4ac280f85173119ebb9b0 under "j10"
    // FR-1254 (J20): the event also records each Great Power's holds: ef77e798… -> 4b2eee9c…
    // FR-1245 (J18): was ef77e7987fced16c3f0af7369b0f5aac95070bb4c59463085630c9ad19127508 under "j4"
    expect(digest(after)).toBe('72c1e3be013db8b6a5aaf3e558391521463a0b8426f17b37c10589deed1be7d2'); // FR-1665: "sqn", was f4522df4…; T2 (FR-1273): was 5115053d…
  });
});

it('FR-587 FR-616 loads the v1 save written by main, ships its first Fish, saves and replays the continued game', () => {
  // origin/main 765fcaa: seed 7, continent, turn limit 400, nine End Turns and saveOf at the Unix epoch.
  const raw = gunzipSync(readFileSync(join(__dirname, 'fixtures/main-765fcaa-turn-10.json.gz'))).toString();
  const original: SavedGame = JSON.parse(raw);
  const { rankHistory, ...historical } = original;
  expect(digest(historical)).toBe('544df1968c34056c07e33246c47f5a50d2ed8206ba51d2cfa7b5215831c0aa3a');
  const slot = read(original);
  if (slot.kind !== 'usable') throw new Error('Expected the historical main save to load');
  expect(original.version).toBe(1);
  expect(slot.save.game).toEqual(original.game);
  expect(slot.save.orderLog).toEqual(original.orderLog);
  expect(slot.save.eventLog).toEqual(original.eventLog);
  expect(slot.save.rankHistory).toEqual(rankHistory);
  // FR-616: different freight under fishing moves the replay start 1 -> 10 with zero pending orders.
  expect(slot.save.replayBoundary).toEqual({ turn: 10, appliedOrders: 0, checkpoint: original.game });
  const store = createGameStore({ seed: 1 });
  store.getState().restoreGame(slot.save);
  const nationId = original.activeNationId;
  expect(store.getState().submitOrder({ kind: 'setTransportAllocations', nationId, allocations: { fish: 1 } })).toEqual({ ok: true });
  store.getState().advanceTurn();
  const after = saved(store);
  expect(after.game.turn).toBe(11);
  expect(after.eventLog.at(-1)?.events.some(e => e.type === 'council-met')).toBe(true);
  expect(original.game.nations[0].warehouse.fish).toBe(0);
  expect(after.game.nations[0].warehouse.fish).toBe(1);
  const continued = read(after);
  if (continued.kind !== 'usable') throw new Error('Expected the continued save to reload');
  expect(continued.save).toEqual(after);
  expect(replaySession(continued.save)).toEqual(after.game);
});

it('NR-038 restores and replays a Large Random v1 save with a pending human Order and identical next-turn events', () => {
  const game = newGame({ seed: 2813929771, world: 'random', randomMapSize: 'large' });
  const control = createGameStore({ game });
  control.getState().advanceTurn();
  const order = { kind: 'setTransportAllocations', nationId: control.getState().activeNationId, allocations: { grain: 2 } } as const;
  expect(control.getState().submitOrder(order)).toEqual({ ok: true });
  const original = saved(control);
  expect(original.version).toBe(1);
  expect(read({ ...original, version: 2 })).toEqual({ kind: 'unusable' });
  const slot = read(original);
  if (slot.kind !== 'usable') throw new Error('Expected a usable v1 save');
  expect(slot.save.game.randomMapSize).toBe('large');
  expect(slot.save.ordersThisTurn).toEqual([order]);
  expect(slot.save).toEqual(original);
  expect(replaySession(slot.save)).toEqual(slot.save.game);
  const restored = createGameStore({ seed: 42 });
  restored.getState().restoreGame(slot.save);
  restored.getState().advanceTurn();
  control.getState().advanceTurn();
  expect(saved(restored)).toEqual(saved(control));
  expect(replaySession(saved(restored))).toEqual(control.getState().game);
});

it('NR-038 replays a Standard Random save that omits its optional size', () => {
  const game = newGame({ seed: 42, world: 'random', randomMapSize: 'standard' });
  delete game.randomMapSize;
  const session = saved(createGameStore({ game }));
  expect(replaySession(session)).toStrictEqual(game);
});

it.each(['unknown', 'constructor'])('FR-588 reads and replays a hand-edited Random size %s as Standard', randomMapSize => {
  const game = newGame({ seed: 42, world: 'random', randomMapSize: 'standard' });
  const session = saved(createGameStore({ game }));
  const slot = read({ ...session, game: { ...game, randomMapSize } });
  if (slot.kind !== 'usable') throw new Error('Expected a usable v1 save');
  expect(replaySession(slot.save)).toStrictEqual(game);
  expect(slot.save.game).toStrictEqual(game);
});

it.each([3, 4] as const)('FR-808 a Random save with %i Great Powers replays to the same game and reads without a replay boundary', greatPowers => {
  const store = createGameStore({ game: newGame({ seed: 42, world: 'random', randomMapSize: 'standard', greatPowers }) });
  const control = createGameStore({ game: newGame({ seed: 42, world: 'random', randomMapSize: 'standard', greatPowers }) });
  store.getState().advanceTurn();
  control.getState().advanceTurn();
  const session = saved(store);
  expect(replaySession(session)).toEqual(control.getState().game);
  const slot = read(session);
  if (slot.kind !== 'usable') throw new Error('Expected a usable v1 save');
  expect(slot.save.replayBoundary).toBeUndefined();
  expect(slot.save.game.nations).toHaveLength(greatPowers);
});

it('FR-847 a Large Random save with 7 Great Powers and 16 minors replays to the same game and reads without a replay boundary', () => {
  const options = { seed: 42, world: 'random', randomMapSize: 'large', greatPowers: 7, minorNations: 16, landEdition: 2 } as const;
  const store = createGameStore({ game: newGame(options) });
  const control = createGameStore({ game: newGame(options) });
  store.getState().advanceTurn();
  control.getState().advanceTurn();
  const session = saved(store);
  expect(replaySession(session)).toEqual(control.getState().game);
  const slot = read(session);
  if (slot.kind !== 'usable') throw new Error('Expected a usable v1 save');
  expect(slot.save.replayBoundary).toBeUndefined();
  expect([slot.save.game.nations.length, slot.save.game.minorNations.length]).toEqual([7, 16]);
}, 60_000);

it('FR-1150 a save of the original\'s world (7 powers of 8 provinces, 16 minors of 4) replays to the same game without a replay boundary', () => {
  const options = { seed: 42, world: 'random', randomMapSize: 'original', landEdition: CURRENT_LAND_EDITION, levelStart: true, computerDiplomacy: true } as const;
  const store = createGameStore({ game: newGame(options) });
  const control = createGameStore({ game: newGame(options) });
  store.getState().advanceTurn();
  control.getState().advanceTurn();
  const session = saved(store);
  expect(replaySession(session)).toEqual(control.getState().game);
  const slot = read(session);
  if (slot.kind !== 'usable') throw new Error('Expected a usable v1 save');
  expect(slot.save.replayBoundary).toBeUndefined();
  expect([slot.save.game.randomMapSize, slot.save.game.nations.length, slot.save.game.minorNations.length, slot.save.game.provinces.length])
    .toEqual(['original', 7, 16, 120]);
}, 60_000);

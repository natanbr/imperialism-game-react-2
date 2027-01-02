// Takes the marked screenshots of our game for the Differences tab (NR-049) and lists them in differences.json.
// Run the app, then: node docs/report/shots.mjs http://localhost:3000 [group ...]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const [url = "http://localhost:3000", ...only] = process.argv.slice(2);
const OUT = "docs/report/shots", DATA = "docs/report/differences.json";
const taken = [];
mkdirSync(OUT, { recursive: true });

const button = (p, name) => p.getByRole("button", { name }).first();
const id = (p, testId) => p.getByTestId(testId).first();
const dialog = (p) => p.getByRole("dialog").last();
const menu = async (p, name) => { await button(p, "Help").click(); await p.getByText(name, { exact: true }).last().click(); await p.waitForTimeout(600); };
const city = async (p, name) => { await button(p, "City").click(); await id(p, "city-scene").waitFor(); await button(p, new RegExp(name)).click(); await p.waitForTimeout(600); };
const army = (p) => p.locator("button[data-testid=army-marker]").evaluateAll((all) => all.find((x) => /Testland army/.test(x.getAttribute("aria-label")))?.click());
const look = (p, css) => p.addStyleTag({ content: css });

/** marks: row id -> a locator, a [x, y, width, height] box, or a list of them. clip: a locator or a box. */
async function shot(p, view, file, caption, marks, clip) {
  await p.waitForTimeout(500);
  const boxOf = async (m) => (Array.isArray(m) ? m : Object.values((await m.boundingBox({ timeout: 4000 })) ?? [])).map(Math.round);
  const boxes = [];
  for (const [row, target] of Object.entries(marks)) {
    const list = Array.isArray(target) && typeof target[0] !== "number" ? target : [target];
    for (const t of list) { const b = await boxOf(t); if (b.length !== 4) throw new Error(`${file}: nothing to mark for ${row}`); boxes.push([row, ...b]); }
  }
  const c = clip && await boxOf(clip);
  await p.evaluate((all) => {
    for (const [row, x, y, w, h] of all) {
      const box = document.createElement("div"), name = document.createElement("span");
      box.className = "shot-mark"; name.textContent = row;
      box.style.cssText = `position:fixed;z-index:2147483647;pointer-events:none;box-sizing:border-box;left:${x - 3}px;top:${y - 3}px;width:${w + 6}px;height:${h + 6}px;border:3px solid #e0115f;border-radius:5px;box-shadow:0 0 0 1px #fff`;
      name.style.cssText = `position:absolute;white-space:nowrap;font:700 13px/18px Arial,sans-serif;color:#fff;background:#e0115f;padding:0 5px;border-radius:3px;${x > 1330 ? "right:-3px" : "left:-3px"};${y > 24 ? "bottom:100%" : "top:100%"}`;
      box.append(name); document.body.append(box);
    }
  }, boxes);
  const pad = 26, clipBox = c && { x: Math.max(0, c[0] - pad), y: Math.max(0, c[1] - pad) };
  if (clipBox) { clipBox.width = Math.min(1440, c[0] + c[2] + pad) - clipBox.x; clipBox.height = Math.min(900, c[1] + c[3] + pad) - clipBox.y; }
  await p.screenshot({ path: `${OUT}/${file}.jpg`, type: "jpeg", quality: 78, ...(clipBox && { clip: clipBox }) });
  await p.evaluate(() => document.querySelectorAll(".shot-mark").forEach((e) => e.remove()));
  taken.push({ view, file: `shots/${file}.jpg`, caption, rows: Object.keys(marks) });
}

/** Several crops of the same place, each with a changed look, in one picture. */
async function options(p, view, file, caption, rows, clip, list) {
  const cells = [];
  for (const [name, css] of list) {
    const style = css && await look(p, css);
    await p.waitForTimeout(250);
    cells.push([name, (await p.screenshot({ type: "png", clip })).toString("base64")]);
    if (style) await style.evaluate((e) => e.remove());
  }
  const sheet = await p.context().newPage();
  await sheet.setViewportSize({ width: clip.width * 2 + 36, height: 200 });
  await sheet.setContent(`<body style="margin:0;padding:12px;background:#fff;display:grid;align-content:start;grid-template-columns:1fr 1fr;gap:12px;font:700 17px Arial">${cells.map(([n, b]) => `<div>${n}<img style="display:block;margin-top:6px" width="${clip.width}" src="data:image/png;base64,${b}"></div>`).join("")}`);
  await sheet.screenshot({ path: `${OUT}/${file}.jpg`, type: "jpeg", quality: 82, fullPage: true });
  await sheet.close();
  taken.push({ view, file: `shots/${file}.jpg`, caption, rows, options: true });
}

const groups = {
  async map(p) {
    await button(p, /^Prospector at/).click(); await p.mouse.move(1000, 700); await p.waitForTimeout(600);
    const towns = p.getByTestId("town-name"), name = (t) => towns.filter({ hasText: t }).first();
    await shot(p, "MAP", "map", "Demo level, turn 1, a civilian selected", {
      "MAP-2": [655, 190, 36, 120], "MAP-3": name("Harrowgate"), "MAP-4": p.getByRole("button", { name: /^Testland army/ }).first(),
      "MAP-5": [524, 138, 34, 38], "MAP-7": id(p, "worker-stack"), "MAP-16": [1332, 101, 64, 30],
    });
    await shot(p, "PANEL", "panel", "The side panel with a civilian selected", {
      "PANEL-1": [1204, 48, 228, 44], "PANEL-2": [1204, 132, 228, 140], "PANEL-3": [1335, 104, 92, 24], "PANEL-4": [1212, 340, 104, 44], "PANEL-9": [1320, 340, 102, 44],
      "PANEL-5": [1204, 803, 228, 30], "PANEL-7": id(p, "end-turn"),
    }, [1196, 40, 244, 860]);
    await shot(p, "CIV", "civilian", "A Prospector selected", { "CIV-1": [1212, 582, 210, 98], "CIV-2": [1294, 421, 130, 34], "CIV-3": [1212, 690, 210, 96] }, [1196, 330, 244, 480]);
    await options(p, "MAP", "options-borders", "Options for the country borders. B, C and D are drawn in the picture only, not built", ["MAP-2"], { x: 300, y: 380, width: 560, height: 390 }, [
      ["A: now", ""],
      ["B: the same, half as wide", "[data-testid=border-halo]{stroke-width:2!important}[data-testid=territory-border],[data-testid=minor-border]{stroke-width:1!important}[data-testid=province-border]{stroke-width:1!important}"],
      ["C: the original's way, a thin white line", "[data-testid=border-halo]{stroke:none!important}[data-testid=territory-border],[data-testid=minor-border]{stroke:#fff!important;stroke-width:1.1!important;stroke-dasharray:none!important}[data-testid=province-border]{stroke:#fff!important;stroke-width:.6!important;stroke-dasharray:none!important;opacity:.75}"],
      ["D: a thin country colour, thin white provinces", "[data-testid=border-halo]{stroke-width:2!important}[data-testid=territory-border],[data-testid=minor-border]{stroke-width:1.1!important;stroke-dasharray:none!important}[data-testid=province-border]{stroke:#fff!important;stroke-width:.6!important;stroke-dasharray:none!important;opacity:.75}"],
    ]);
    const plain = "background:none!important;border:0!important;box-shadow:none!important;";
    const ring = (c) => `text-shadow:${[[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1.5], [0, 1.5], [-1.5, 0], [1.5, 0]].map(([x, y]) => `${x}px ${y}px 1px ${c}`).join()}!important;`;
    await options(p, "MAP", "options-names", "Options for the town names. B, C and D are drawn in the picture only, not built", ["MAP-3"], { x: 300, y: 380, width: 560, height: 260 }, [
      ["A: now, a white plate", ""],
      ["B: the original's way, the name alone", `[data-testid=town-name],[data-testid=minor-name]{${plain}color:#1c130a!important}`],
      ["C: dark letters with a parchment edge", `[data-testid=town-name],[data-testid=minor-name]{${plain}color:#2a1b10!important;${ring("#f8efdc")}}`],
      ["D: parchment letters with a dark edge", `[data-testid=town-name],[data-testid=minor-name]{${plain}color:#fff6e0!important;${ring("#2a1b10")}}`],
    ]);
  },
  async map2(p) {
    await p.keyboard.press("Escape");
    await shot(p, "PANEL", "panel-idle", "The side panel with nothing selected", { "PANEL-8": [1212, 466, 212, 96] }, [1196, 330, 244, 480]);
    await id(p, "worker-stack").click();
    await shot(p, "MAP", "stack", "A click on several civilians, and the panel about the tile", { "MAP-7": [463, 504, 264, 130] });
  },
  async fish(p) {
    const fish = id(p, "fishing-ground");
    await fish.evaluate((e) => e.scrollIntoView({ block: "center", inline: "center" })); await p.waitForTimeout(800);
    const b = await fish.boundingBox();
    await p.evaluate(([x, y]) => { for (const e of document.elementsFromPoint(x, y)) if (e.getBoundingClientRect().width < 90 && !e.matches("[data-testid=fishing-ground], [data-testid=tile]") && !e.querySelector("[data-testid=fishing-ground]")) e.style.visibility = "hidden"; }, [b.x + b.width / 2, b.y + b.height / 2]);
    await shot(p, "MAP", "fish", "The fish picture on a sea tile. The ship that stands on it is hidden for this picture", { "MAP-10": fish }, [b.x - 200, b.y - 110, 440, 260]);
  },
  async tile(p) {
    await p.mouse.click(570, 275);
    await shot(p, "TILE", "tile", "A click on a farm", { "TILE-1": [1206, 334, 224, 466] }, [1196, 330, 244, 480]);
  },
  async engineer(p) {
    await button(p, /^Engineer at/).click();
    await shot(p, "CIV", "engineer", "The Engineer selected", { "CIV-4": [1212, 582, 212, 210] }, [1196, 330, 244, 480]);
    await shot(p, "MAP", "selected", "The Engineer selected on the map: a white edge, a larger figure", { "MAP-11": id(p, "worker-stack") }, [420, 400, 420, 200]);
  },
  async army(p) {
    await army(p); await p.waitForTimeout(600);
    await shot(p, "ARMY", "army", "The army in the capital selected", { "ARMY-4": [1212, 340, 212, 104] }, [1196, 330, 244, 480]);
    await shot(p, "BAR", "options-force-size-now", "Option A, now: the size stands in the side panel", { "BAR-4": [1292, 494, 130, 20] }, [786, 0, 628, 534]);
    await p.evaluate(() => { const h = document.querySelector("[data-testid=hover-hint]"); h.textContent = "Force Size: 6"; });
    await shot(p, "BAR", "options-force-size-original", "Option B, the original's way: the size stands in the top bar while the army is selected. Drawn in the picture only, not built", { "BAR-4": [1338, 8, 96, 22] }, [786, 0, 628, 534]);
    await id(p, "army-details").click();
    await shot(p, "ARMY", "army-details", "The army's Details window", { "ARMY-1": p.getByRole("tablist", { name: "Regiment lists" }), "ARMY-3": [836, 408, 106, 152], "ARMY-5": dialog(p).getByText(/^Rail: up to/).first() }, dialog(p));
  },
  async fleet(p) {
    await p.mouse.click(625, 538); await p.waitForTimeout(600);
    await shot(p, "FLEET", "fleet", "The squadron selected", { "FLEET-4": [1212, 570, 212, 230] }, [1196, 330, 244, 480]);
    await button(p, /^Details/).click(); await p.waitForTimeout(600);
    await shot(p, "FLEET", "fleet-details", "The squadron's Details window", { "FLEET-7": dialog(p).getByText("Destination coast"), "FLEET-8": dialog(p).getByText(/^Aggression/).first() }, dialog(p));
  },
  async city(p) {
    await button(p, "City").click(); await id(p, "city-scene").waitFor();
    await shot(p, "CITY", "city", "The City on turn 1", {
      "CITY-3": [296, 841, 52, 18], "CITY-4": [1276, 108, 54, 450], "CITY-6": [1095, 508, 112, 38], "CITY-7": [[108, 440, 250, 88], [105, 546, 400, 56]], "CITY-10": [395, 88, 260, 130],
    });
  },
  async mill(p) { await city(p, "Steel mill"); await shot(p, "MILL", "mill", "The Steel mill", { "MILL-2": dialog(p).getByText("Level 1"), "MILL-5": dialog(p).getByText("12", { exact: true }).first(), "MILL-3": button(p, "Upgrade Steel mill") }, dialog(p)); },
  async armoury(p) { await city(p, "Armoury"); await shot(p, "ARMOURY", "armoury", "The Armoury", { "ARMOURY-1": [308, 520, 110, 72], "ARMOURY-3": [436, 520, 48, 72], "ARMOURY-4": dialog(p).getByText(/^Army upkeep/) }, dialog(p)); },
  async school(p) { await button(p, "City").click(); await id(p, "city-scene").waitFor(); await p.mouse.click(470, 180); await shot(p, "SCHOOL", "school", "The Trade School, opened from the left half of the Capitol", { "SCHOOL-1": dialog(p).getByText("Migrant", { exact: true }).first(), "SCHOOL-2": dialog(p).getByText("Trained worker", { exact: true }).first() }, dialog(p)); },
  async university(p) { await city(p, "University"); await shot(p, "UNI", "university", "The University", { "UNI-2": [484, 572, 62, 78] }, dialog(p)); },
  async shipyard(p) { await city(p, "Shipyard"); await shot(p, "YARD", "shipyard", "The Shipyard", { "YARD-1": [dialog(p).getByText("Cargo ships", { exact: true }), dialog(p).getByText("Warships", { exact: true })] }, dialog(p)); },
  async store(p) { await city(p, "Warehouse"); await shot(p, "STORE", "warehouse", "The Warehouse", { "STORE-1": [dialog(p).getByText("Cotton", { exact: true }), dialog(p).getByText("Wool", { exact: true })] }, dialog(p)); },
  async capital(p) {
    await button(p, "Help").click();
    await shot(p, "STORE", "help-menu", "The Help menu", { "STORE-2": [1226, 344, 204, 82] }, [1196, 40, 244, 390]);
    await p.getByText("Capital", { exact: true }).last().click();
    await shot(p, "STORE", "capital-window", "The older Capital window, still opened from the Help menu", { "STORE-3": dialog(p).getByRole("heading").first() }, dialog(p));
  },
  async transport(p) {
    await button(p, "Transportation of Commodities").click(); await p.waitForTimeout(700);
    await shot(p, "TRANS", "transport", "Transport on turn 1", { "TRANS-2": dialog(p).getByText("Timber", { exact: true }), "TRANS-3": id(p, "transport-flow"), "TRANS-4": dialog(p).getByText("taken from stock"), "TRANS-5": dialog(p).getByText("Feed workers first") });
  },
  async trade(p) {
    await button(p, "Open Market").click(); await p.waitForTimeout(700);
    await button(p, "Buy Cotton").click(); await button(p, "Sell Clothing").click(); await dialog(p).getByText("Details").last().click();
    await shot(p, "TRADE", "trade", "The Board of Trade with one order to sell and one to buy", { "TRADE-5": [33, 240, 160, 180], "TRADE-6": [1275, 340, 130, 200], "TRADE-7": [575, 568, 360, 34], "TRADE-9": [31, 131, 384, 34], "TRADE-10": [25, 838, 760, 40] });
    await p.locator("[role=dialog]").getByText("Trade policies", { exact: true }).first().click();
    await shot(p, "ACT", "trade-policies-board", "The second place of the trade policies: a tab of the Board of Trade", { "ACT-3": dialog(p).getByText("Trade policies", { exact: true }).first() });
  },
  async diplomacy(p) {
    await button(p, "Diplomacy").click(); await p.waitForTimeout(900);
    await shot(p, "DIP", "diplomacy", "Diplomacy, Information, our own page", { "DIP-3": [33, 129, 690, 46], "DIP-7": id(p, "country-list-button"), "DIP-8": [1003, 628, 212, 88] });
    await id(p, "screen-tab-military").click();
    await shot(p, "DIP", "diplomacy-military", "Diplomacy, Military", { "DIP-5": id(p, "screen-tab-military") });
    await id(p, "screen-tab-grants").click();
    await shot(p, "ACT", "grants", "Diplomacy, Grants: the colours show how each country feels about us at the start", { "ACT-4": [1003, 790, 390, 60] });
    await id(p, "screen-tab-policies").click();
    await shot(p, "ACT", "trade-policies-diplomacy", "The first place of the trade policies: a tab of Diplomacy", { "ACT-3": id(p, "screen-tab-policies") });
    await id(p, "screen-tab-overtures").click(); await id(p, "country-list-button").click(); await p.getByText("Pellis", { exact: true }).last().click();
    await shot(p, "ACT", "treaties", "Diplomacy, Treaties, with Pellis", { "ACT-1": [1003, 510, 390, 68], "ACT-6": [1003, 602, 390, 78] });
    await shot(p, "DIP", "their-view", "The button that shows the world as Pellis sees it", { "DIP-6": button(p, "Their view") }, [985, 185, 425, 560]);
  },
  async tactical(p) { await button(p, "Tactical map").click(); await shot(p, "TACT", "tactical", "The tactical map", { "TACT-2": [215, 220, 45, 190], "TACT-3": [[12, 48, 1150, 38], [160, 826, 995, 24]] }); },
  async tech(p) { await button(p, "Technology").click(); await shot(p, "TECH", "technology", "Technology on turn 1", { "TECH-2": dialog(p).getByText(/^Farmers can raise/), "TECH-3": [376, 400, 680, 478] }, dialog(p)); },
  async status(p) {
    await menu(p, "Status");
    await shot(p, "HELP", "status", "Status", { "HELP-2": dialog(p).getByText("Overview", { exact: true }).first(), "HELP-1": dialog(p).getByText("Rankings", { exact: true }).first(), "HELP-3": dialog(p).getByText("Garrison Book", { exact: true }).first() }, dialog(p));
  },
  async turn(p) {
    await button(p, "Open Market").click(); await p.waitForTimeout(600);
    await button(p, "Sell Clothing").click(); await p.keyboard.press("Escape");
    await button(p, /Advance Turn/).click(); await p.getByRole("dialog").waitFor();
    await shot(p, "BOOK", "market-between-turns", "The market page that opens between turns", { "BOOK-3": [988, 105, 100, 285] }, dialog(p));
    await p.keyboard.press("Escape"); await p.waitForTimeout(900);
    await shot(p, "BAR", "top-bar", "The top bar on turn 2", { "BAR-1": id(p, "topbar-nation"), "BAR-2": [112, 11, 83, 18], "BAR-3": [318, 20, 92, 16] }, [0, 0, 640, 60]);
    await menu(p, "Deal Book");
    await shot(p, "DEAL", "deal-book", "The Deal Book after a sale", { "DEAL-3": dialog(p).getByText("Current credit line").first() }, dialog(p));
  },
  async war(p) {
    await button(p, "Diplomacy").click(); await p.waitForTimeout(800);
    await id(p, "screen-tab-overtures").click(); await id(p, "country-list-button").click(); await p.getByText("Pellis", { exact: true }).last().click();
    await button(p, "Declare war").click(); await button(p, "Declare war").click(); await p.keyboard.press("Escape");
    await button(p, /Advance Turn/).click(); await p.getByRole("dialog", { name: /Garrison/ }).waitFor();
    await shot(p, "ATTACK", "garrison-threatened", "The defence question, a turn before an attack can come", { "ATTACK-2": dialog(p).getByRole("heading").first() }, dialog(p));
    await p.keyboard.press("Escape"); await menu(p, "Newspaper");
    await shot(p, "TIMES", "newspaper", "The newspaper after a declaration of war, opened from the Help menu", { "TIMES-2": dialog(p).getByRole("heading").first() }, dialog(p));
  },
};

const browser = await chromium.launch();
const page = async (state) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...(state && { storageState: state }) });
  const p = await context.newPage(); p.setDefaultTimeout(15000);
  await p.goto(url, { timeout: 90000 });
  return p;
};
const first = await page();
await first.getByRole("dialog", { name: "Imperialism" }).waitFor({ timeout: 60000 });
await shot(first, "START", "start", "The start menu", { "START-1": [24, 90, 380, 200], "START-2": button(first, "Start the tutorial") });
await first.getByRole("dialog", { name: "Imperialism" }).getByRole("button", { name: "New game" }).click();
const form = first.getByRole("dialog", { name: "New game" });
await shot(first, "NEW", "new-game", "The New game form", { "NEW-2": form.getByLabel("Difficulty"), "NEW-3": button(first, "Start Demo game"), "NEW-5": [form.getByLabel("Map", { exact: true }), form.getByLabel("Seed", { exact: true })] }, form);
await form.getByLabel("Seed", { exact: true }).fill("1815");
await form.getByLabel("Difficulty").selectOption("Demo").catch(() => form.getByLabel("Difficulty").selectOption({ label: "Demo" }));
await form.getByRole("button", { name: "Start new game" }).click();
const how = first.getByRole("dialog", { name: "How to play" }); await how.waitFor({ timeout: 40000 }); await first.waitForTimeout(3000);
await shot(first, "SITE", "how-to-play", "The first thing a new game shows", { "SITE-2": how });
await how.getByRole("button", { name: "Close" }).click();
const site = first.getByRole("dialog", { name: "Choose the city site" });
if (await site.count()) { await site.getByRole("button", { name: "OK" }).click(); await button(first, "Use the suggested site").click(); }
await first.waitForTimeout(1500);
const state = await first.context().storageState();
const names = Object.keys(groups).filter((g) => !only.length || only.includes(g));
const failed = [];
const worker = async () => {
  for (let g = names.shift(); g; g = names.shift()) {
    const p = await page(state);
    try {
      await p.getByRole("dialog", { name: "Saved game" }).getByRole("button", { name: "Continue" }).click({ timeout: 60000 });
      await p.waitForTimeout(3000); await p.mouse.move(0, 0);
      await groups[g](p);
    } catch (e) { failed.push(`${g}: ${e.message.split("\n").slice(0, 3).join(" ")}`); }
    await p.context().close();
  }
};
await Promise.all([1, 2, 3, 4].map(worker));
await browser.close();

const data = JSON.parse(readFileSync(DATA, "utf8"));
const order = (s) => taken.findIndex((t) => t.file === s.file);
for (const v of data.views) {
  const fresh = taken.filter((t) => t.view === v.id).map((t) => ({ file: t.file, caption: t.caption, rows: t.rows, ...(t.options && { options: true }) }));
  const kept = (v.shots ?? []).filter((s) => order(s) < 0);
  if (fresh.length + kept.length) v.shots = [...kept, ...fresh].sort((a, b) => a.file.localeCompare(b.file));
}
writeFileSync(DATA, JSON.stringify(data, null, 1) + "\n");
console.log(`${taken.length} pictures`, failed.length ? `\nFAILED\n${failed.join("\n")}` : "");

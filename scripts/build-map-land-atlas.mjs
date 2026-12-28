// FR-1650 to FR-1654: the map's land drawn as one picture (owner 2026-12-28, look 1). This sheet holds what the land layer
// and the buildings on it draw: whole terrain pictures at their size on the map, the same pictures taken apart (a tree, a
// cow) for the banks of a river, the beds of the new farms, and each improvement's buildings cut out of their field. All of
// it is cut from the approved pack, which is not changed. The places are written to
// src/app/components/map/landSprites.json, read by map/landSprites.ts. Run from the checkout root after changing a list.
import { writeFile } from "node:fs/promises";
import sharp from "sharp";

const PACK = "public/assets/ink-and-wash/";
/** Sprite px on one map tile: about three times the 42 px a tile is drawn at. */
const TILE = 128;
const SHEET_WIDTH = 1024;
const GAP = 2;

const load = async (file) => {
  const { data, info } = await sharp(PACK + file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
};
const copy = (p) => ({ ...p, data: Buffer.from(p.data) });
const toSharp = (p) => sharp(p.data, { raw: { width: p.w, height: p.h, channels: 4 } });

/** Cut to the box of what shows. */
function trim({ data, w, h }, least = 20) {
  let [x0, y0, x1, y1] = [w, h, -1, -1];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > least) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const [cw, ch] = [x1 - x0 + 1, y1 - y0 + 1];
  const out = Buffer.alloc(cw * ch * 4);
  for (let y = 0; y < ch; y++) data.copy(out, y * cw * 4, ((y + y0) * w + x0) * 4, ((y + y0) * w + x0 + cw) * 4);
  return { data: out, w: cw, h: ch };
}

/** The part of a picture inside the polygons, whose points are in 300ths of the picture. */
async function cut(file, ...polygons) {
  const p = await load(file);
  const shapes = polygons.map((ps) => `<polygon points="${ps.map(([x, y]) => `${(x * p.w) / 300},${(y * p.h) / 300}`).join(" ")}"/>`).join("");
  const mask = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${p.w}" height="${p.h}">${shapes}</svg>`)).ensureAlpha().raw().toBuffer();
  for (let i = 3; i < p.data.length; i += 4) p.data[i] = Math.round((p.data[i] * mask[i]) / 255);
  return trim(p);
}

/** A picture's separate parts (its trees, its cows), the largest first. */
async function parts(file, least) {
  const p = await load(file);
  const label = new Int32Array(p.w * p.h);
  const found = [];
  for (let s = 0; s < label.length; s++) {
    if (label[s] || p.data[s * 4 + 3] <= 60) continue;
    const id = found.length + 1;
    const stack = [s];
    label[s] = id;
    let size = 0;
    while (stack.length) {
      const i = stack.pop();
      size++;
      const [x, y] = [i % p.w, Math.floor(i / p.w)];
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        const j = ny * p.w + nx;
        if (nx < 0 || ny < 0 || nx >= p.w || ny >= p.h || label[j] || p.data[j * 4 + 3] <= 60) continue;
        label[j] = id;
        stack.push(j);
      }
    }
    found.push({ id, size });
  }
  return found.filter((f) => f.size > least).sort((a, b) => b.size - a.size).map(({ id }) => {
    const q = copy(p);
    // The part and its one px soft rim
    for (let i = 0; i < label.length; i++) {
      const x = i % p.w;
      const near = label[i] === id || (x > 0 && label[i - 1] === id) || (x < p.w - 1 && label[i + 1] === id) || label[i - p.w] === id || label[i + p.w] === id;
      if (!near) q.data[i * 4 + 3] = 0;
    }
    return trim(q);
  });
}

/** Recolour each showing pixel. */
function recolour(p, fn) {
  const q = copy(p);
  for (let i = 0; i < q.data.length; i += 4) {
    if (!q.data[i + 3]) continue;
    const c = fn([q.data[i], q.data[i + 1], q.data[i + 2]], Math.floor(i / 4 / q.w) / q.h);
    for (let k = 0; k < 3; k++) q.data[i + k] = Math.min(255, Math.max(0, Math.round(c[k])));
  }
  return q;
}
const tinted = (p, mul, sat) => recolour(p, (c) => {
  const grey = (c[0] + c[1] + c[2]) / 3;
  return c.map((v, k) => (grey + (v - grey) * sat) * mul[k]);
});
const isFruit = ([r, g], at) => r - g > 22 && at < 0.68;
/** Riper fruit and lighter leaves, so an orchard's rows read at a glance. */
const riper = (p) => recolour(p, (c, at) => {
  const red = at < 0.7 ? Math.min(1, Math.max(0, (c[0] - c[1] - 26) / 30)) : 0;
  const leaf = [c[0] * 1.06 + 2, c[1] * 1.06 + 8, c[2] * 1.06];
  const glow = Math.min(1.25, Math.max(0.55, (leaf[0] + leaf[1] + leaf[2]) / 345));
  return leaf.map((v, k) => v * (1 - red) + [206, 58, 38][k] * glow * red);
});
/** The same tree without its fruit: each fruit pixel takes the leaves around it. */
function bare(p) {
  const q = copy(p);
  const at = (i) => Math.floor(i / q.w) / q.h;
  let todo = new Set();
  for (let i = 0; i < q.w * q.h; i++) if (q.data[i * 4 + 3] > 60 && isFruit([q.data[i * 4], q.data[i * 4 + 1]], at(i))) {
    for (const j of [i, i - 1, i + 1, i - q.w, i + q.w]) if (j >= 0 && j < q.w * q.h) todo.add(j);
  }
  while (todo.size) {
    const done = [];
    for (const i of todo) {
      const near = [i - 1, i + 1, i - q.w, i + q.w].filter((j) => j >= 0 && j < q.w * q.h && !todo.has(j) && q.data[j * 4 + 3] > 60);
      if (near.length) done.push([i, [0, 1, 2].map((k) => near.reduce((s, j) => s + q.data[j * 4 + k], 0) / near.length)]);
    }
    if (!done.length) break;
    for (const [i, c] of done) { for (let k = 0; k < 3; k++) q.data[i * 4 + k] = Math.round(c[k]); todo.delete(i); }
  }
  return q;
}

const sprites = [];
const put = (name, picture, width) => sprites.push({ name, picture, width });

// ---- the terrains, whole, at their width on the map in 128ths of a tile
for (const [stem, width] of Object.entries({
  mountains: 156, "barren-hills": 124, "fertile-hills": 124, "hardwood-forest": 116, "scrub-forest": 100, plantation: 98,
  "open-range": 102, "horse-ranch": 102, "wool-pasture": 100, swamp: 108, desert: 84, tundra: 100, "dry-plains": 84,
})) {
  const p = await load(`terrain/${stem}.png`);
  for (let i = 3; i < p.data.length; i += 4) if (p.data[i] < 14) p.data[i] = 0;
  put(stem, trim(p), width);
}
// ---- the same pictures taken apart
const apples = await parts("terrain/orchard.png", 300);
apples.slice(0, 5).forEach((a, i) => put(`apple-${i + 1}`, riper(a), 35));
apples.slice(0, 5).forEach((a, i) => put(`tree-${i + 1}`, bare(a), 58));
for (const [name, file, least, count, width] of [
  ["bush", "terrain/scrub-forest.png", 500, 3, 38], ["cotton", "terrain/plantation.png", 900, 3, 42], ["cow", "terrain/open-range.png", 900, 2, 46],
  ["horse", "terrain/horse-ranch.png", 900, 2, 48], ["sheep", "terrain/wool-pasture.png", 900, 3, 38],
]) (await parts(file, least)).slice(0, count).forEach((p, i) => put(`${name}-${i + 1}`, p, width));
// ---- a farm's beds: ripe and green
const bed = await cut("improvements/farm-2.png", [[83, 210], [90, 201], [195, 152], [247, 157], [253, 171], [246, 181], [137, 248], [89, 227]]);
put("bed-ripe-1", bed, 84);
put("bed-ripe-2", tinted(bed, [1.03, 1, 0.92], 0.92), 84);
put("bed-green-1", tinted(bed, [0.68, 0.84, 0.62], 0.78), 84);
put("bed-green-2", tinted(bed, [0.76, 0.86, 0.6], 0.7), 84);
// ---- the buildings of each improvement at levels 1 to 3, without their land
const BUILDINGS = {
  "farm-1": [46, [[148, 90], [174, 61], [222, 53], [251, 85], [246, 99], [244, 130], [198, 133], [157, 128], [154, 97]]],
  "farm-2": [58, [[134, 114], [146, 89], [171, 70], [186, 66], [188, 49], [202, 43], [217, 54], [216, 65], [235, 65], [259, 96], [254, 136], [207, 155], [157, 150], [152, 142], [142, 139], [142, 115]]],
  "farm-3": [72, [[118, 105], [130, 82], [156, 70], [170, 66], [172, 51], [187, 46], [200, 54], [198, 66], [213, 66], [234, 95], [231, 108], [262, 126], [258, 162], [222, 167], [200, 162], [189, 148], [166, 152], [138, 148], [122, 140]]],
  "ranch-1": [46, [[101, 106], [150, 67], [160, 65], [158, 48], [180, 24], [202, 45], [199, 58], [217, 58], [245, 90], [238, 97], [236, 142], [187, 163], [110, 158], [110, 109]]],
  "ranch-2": [64, [[67, 113], [86, 82], [142, 82], [143, 66], [156, 54], [170, 66], [168, 82], [221, 82], [246, 109], [239, 117], [237, 146], [210, 161], [77, 161], [77, 119]]],
  "ranch-3": [74, [[61, 119], [82, 90], [146, 90], [148, 74], [160, 63], [173, 74], [170, 90], [238, 90], [259, 116], [250, 123], [249, 147], [222, 161], [72, 161], [72, 125]]],
  "orchard-1": [46, [[173, 225], [207, 197], [253, 207], [256, 222], [250, 236], [260, 246], [259, 265], [231, 270], [178, 262], [180, 230]]],
  "orchard-2": [80, [[54, 232], [92, 203], [127, 211], [133, 226], [128, 241], [143, 250], [141, 267], [112, 274], [59, 265], [61, 238]], [[173, 231], [211, 201], [247, 210], [253, 225], [248, 240], [261, 250], [259, 267], [230, 274], [178, 264], [180, 238]]],
  "orchard-3": [92, [[32, 232], [69, 203], [102, 211], [108, 225], [103, 240], [109, 248], [107, 264], [82, 268], [38, 262], [39, 238]], [[113, 232], [151, 203], [181, 211], [187, 225], [182, 240], [189, 248], [187, 264], [162, 268], [118, 262], [120, 238]], [[195, 232], [232, 203], [262, 211], [268, 225], [263, 240], [272, 248], [270, 264], [244, 268], [200, 262], [202, 238]]],
  "plantation-1": [42, [[169, 83], [184, 67], [230, 59], [255, 84], [247, 92], [247, 113], [212, 126], [180, 118], [180, 90]]],
  "plantation-2": [56, [[125, 93], [162, 64], [216, 49], [256, 81], [251, 91], [248, 124], [198, 139], [180, 139], [135, 114], [132, 95]]],
  "plantation-3": [72, [[100, 92], [118, 70], [190, 54], [218, 83], [213, 101], [250, 98], [267, 118], [261, 125], [261, 142], [228, 150], [206, 144], [201, 132], [176, 142], [120, 133], [110, 127], [110, 98]]],
  "wool-1": [48, [[122, 87], [155, 41], [226, 52], [247, 81], [240, 88], [240, 130], [203, 146], [133, 133], [132, 91]]],
  "wool-2": [62, [[106, 88], [142, 48], [232, 66], [258, 91], [250, 97], [249, 128], [222, 147], [118, 128], [116, 94]]],
  "wool-3": [74, [[82, 98], [108, 58], [232, 80], [261, 104], [254, 109], [253, 136], [232, 151], [92, 128], [92, 103]]],
  "forestry-1": [52, [[114, 169], [140, 147], [191, 122], [235, 159], [232, 202], [186, 227], [174, 225], [168, 217], [123, 211], [120, 175]]],
  "forestry-2": [62, [[102, 162], [160, 122], [206, 120], [250, 156], [242, 163], [241, 204], [198, 224], [112, 212], [112, 168]]],
  "forestry-3": [72, [[86, 162], [160, 126], [196, 120], [256, 158], [248, 165], [247, 202], [212, 221], [98, 206], [98, 168]]],
  "mine-1": [42, [[114, 143], [187, 142], [190, 157], [184, 160], [190, 205], [113, 208], [122, 158], [114, 157]]],
  "mine-2": [56, [[110, 117], [181, 121], [181, 136], [174, 139], [179, 184], [160, 186], [136, 196], [133, 217], [82, 232], [56, 222], [76, 202], [78, 167], [116, 166], [120, 135], [112, 133]]],
  "mine-3": [86, [[86, 158], [122, 94], [119, 64], [146, 57], [171, 66], [166, 92], [184, 158], [212, 150], [213, 120], [232, 120], [235, 151], [262, 152], [262, 212], [190, 220], [152, 234], [130, 226], [90, 241], [52, 241], [70, 200], [84, 194]]],
};
for (const [name, [width, ...polygons]] of Object.entries(BUILDINGS)) put(`on:${name}`, await cut(`improvements/${name}.png`, ...polygons), width);
for (const [level, width] of [[1, 46], [2, 52], [3, 76]]) put(`on:oil-well-${level}`, trim(await load(`improvements/oil-well-${level}.png`)), width);

// ---- on shelves, the tallest first
const drawn = await Promise.all(sprites.map(async ({ name, picture, width }) => {
  const height = Math.max(1, Math.round((picture.h * width) / picture.w));
  return { name, width, height, png: await toSharp(picture).resize(width, height, { kernel: "lanczos3" }).png().toBuffer() };
}));
drawn.sort((a, b) => b.height - a.height || (a.name < b.name ? -1 : 1));
const places = {};
const composite = [];
let [x, y, shelf] = [0, 0, 0];
for (const s of drawn) {
  if (x + s.width > SHEET_WIDTH) { x = 0; y += shelf + GAP; shelf = 0; }
  places[s.name] = [x, y, s.width, s.height];
  composite.push({ input: s.png, left: x, top: y });
  shelf = Math.max(shelf, s.height);
  x += s.width + GAP;
}
const height = y + shelf;
const webp = await sharp({ create: { width: SHEET_WIDTH, height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite(composite).webp({ quality: 92, alphaQuality: 100, effort: 6 }).toBuffer();
await writeFile("public/assets/map-atlases/map-land.webp", webp);
const names = Object.keys(places).sort();
await writeFile("src/app/components/map/landSprites.json",
  `{\n  "tile": ${TILE},\n  "width": ${SHEET_WIDTH},\n  "height": ${height},\n  "sprites": {\n${names.map((n) => `    ${JSON.stringify(n)}: [${places[n].join(", ")}]`).join(",\n")}\n  }\n}\n`);
console.log(`map-land: ${names.length} sprites, ${SHEET_WIDTH} × ${height}, ${webp.length} bytes`);

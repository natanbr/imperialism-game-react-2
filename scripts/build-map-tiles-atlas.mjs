// FR-739 (replaces the capital-farmland and wool-town sheets of FR-339 and FR-585): every picture a map tile can show,
// the terrains' and the improvements' at levels 1 to 3, is a 128 px frame of one lossless WebP, so the whole map costs one
// request of the FR-339 first-paint budget and a developed tile never asks for a new file. 128 px is above twice the
// 40 to 48 px a tile draws them at. The frame order is written beside the sheet (map-tiles.json) and must equal
// MAP_TILE_FRAMES in src/app/components/art/inkArt.ts (tests/ui/mapTilesAtlas.test.tsx). The coal and fish marks keep
// their own 128 px sheet. Run from the checkout root after changing a list. The pack itself is not changed.
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const pack = "public/assets/ink-and-wash";
async function buildAtlas(name, files, size, { sidecar = false } = {}) {
  const stride = size * 4;
  const atlas = Buffer.alloc(size * stride * files.length);

  for (const [column, file] of files.entries()) {
    const info = await sharp(`${pack}/${file}`).metadata();
    if (info.width !== info.height || info.width < size) throw new Error(`Unexpected dimensions for ${file}`);
    // A larger square is reduced; one already at the frame's size is copied as it is
    const picture = sharp(`${pack}/${file}`).ensureAlpha();
    const data = await (info.width === size ? picture : picture.resize(size, size, { kernel: "lanczos3" })).raw().toBuffer();
    for (let y = 0; y < size; y++) {
      data.copy(atlas, (y * files.length + column) * stride, y * stride, (y + 1) * stride);
    }
  }

  const raw = { width: size * files.length, height: size, channels: 4 };
  const webp = await sharp(atlas, { raw }).webp({ lossless: true, effort: 6 }).toBuffer();
  const decoded = await sharp(webp).ensureAlpha().raw().toBuffer();
  for (let i = 0; i < atlas.length; i += 4) {
    // WebP can discard the RGB behind fully transparent pixels. Every visible channel must match exactly.
    if (atlas[i + 3] !== decoded[i + 3] || (atlas[i + 3] && !atlas.subarray(i, i + 3).equals(decoded.subarray(i, i + 3)))) {
      throw new Error(`Lossless atlas verification failed at pixel ${i / 4}`);
    }
  }
  await writeFile(`public/assets/map-atlases/${name}.webp`, webp);
  if (sidecar) await writeFile(`public/assets/map-atlases/${name}.json`, JSON.stringify({ frame: size, frames: files }, null, 2) + "\n");
  console.log(`${name}: verified ${raw.width} × ${raw.height}, ${webp.length} bytes`);
}

// The order of TERRAIN_ART, the wool pasture, then IMPROVEMENT_STEM's stems at levels 1, 2 and 3 (inkArt.ts)
const TERRAIN = [
  "dry-plains", "open-range", "horse-ranch", "plantation", "farm", "orchard", "fertile-hills", "barren-hills", "mountains",
  "hardwood-forest", "scrub-forest", "swamp", "desert", "tundra", "town", "capital", "wool-pasture",
].map((stem) => `terrain/${stem}.png`);
const IMPROVEMENTS = ["farm", "ranch", "orchard", "plantation", "wool", "forestry", "mine", "oil-well"].flatMap((stem) =>
  [1, 2, 3].map((level) => `improvements/${stem}-${level}.png`)
);

await mkdir("public/assets/map-atlases", { recursive: true });
// FR-732, FR-733: the town sizes and the river pieces, after the rest so the frames before keep their places
const ADDED = ["town-hamlet", "town-village", "river-straight", "river-bend", "river-source", "river-mouth"].map((stem) => `terrain/${stem}.png`);
await buildAtlas("map-tiles", [...TERRAIN, ...IMPROVEMENTS, ...ADDED], 128, { sidecar: true });
await buildAtlas("coal-fish", ["goods/coal.png", "goods/fish.png"], 128);

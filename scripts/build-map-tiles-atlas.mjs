// FR-739, FR-1650: the pictures a map tile itself draws, a town, a capital, a hamlet and a village, as 128 px frames of one
// lossless WebP: above twice the 40 to 56 px they are drawn at. The land and the buildings on it are on the map-land sheet
// (build-map-land-atlas.mjs). The frame order is written beside the sheet (map-tiles.json) and must equal MAP_TILE_FRAMES in
// src/app/components/art/inkArt.ts (tests/ui/mapTilesAtlas.test.tsx). The coal and fish marks keep their own 128 px sheet.
// Run from the checkout root after changing a list. The pack itself is not changed.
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

await mkdir("public/assets/map-atlases", { recursive: true });
const TOWNS = ["town", "capital", "town-hamlet", "town-village"].map((stem) => `terrain/${stem}.png`);
await buildAtlas("map-tiles", TOWNS, 128, { sidecar: true });
await buildAtlas("coal-fish", ["goods/coal.png", "goods/fish.png"], 128);

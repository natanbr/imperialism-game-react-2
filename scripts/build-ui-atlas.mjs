// FR-664: the interface icons and the top bar's three building pictures share one request. Each pack picture is reduced
// to a 48 px square frame (2x the 20 to 24 px it is shown at) and the frames are laid side by side in one lossless WebP.
// The frame order is written beside it (ui-icons.json) and must equal UI_ATLAS_FRAMES in src/app/components/art/inkArt.ts
// (tests/ui/uiAtlas.test.tsx). Run from the checkout root after changing the list. The pack itself is not changed.
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const pack = "public/assets/ink-and-wash";
const FRAME = 48;
export const FRAMES = [
  "ui/market.png",
  "ui/deal-book.png",
  "ui/diplomacy.png",
  "ui/center.png",
  "ui/advance-turn.png",
  "ui/final-scores.png",
  "ui/about.png",
  "ui/new-game.png",
  "ui/council.png",
  "ui/stats.png",
  "ui/dashboard.png",
  "ui/attack.png",
  "ui/battle.png",
  "buildings/warehouse.png",
  "buildings/capitol.png",
  "buildings/railyard.png",
];

const stride = FRAME * 4;
const atlas = Buffer.alloc(FRAME * stride * FRAMES.length);
for (const [column, file] of FRAMES.entries()) {
  // A full-body building keeps its bottom-centre anchor: scaled whole into the frame, standing on its bottom edge
  const data = await sharp(`${pack}/${file}`)
    .ensureAlpha()
    .resize(FRAME, FRAME, { fit: "contain", position: "bottom", background: { r: 0, g: 0, b: 0, alpha: 0 }, kernel: "lanczos3" })
    .raw()
    .toBuffer();
  for (let y = 0; y < FRAME; y++) data.copy(atlas, (y * FRAMES.length + column) * stride, y * stride, (y + 1) * stride);
}
const raw = { width: FRAME * FRAMES.length, height: FRAME, channels: 4 };
const webp = await sharp(atlas, { raw }).webp({ lossless: true, effort: 6 }).toBuffer();
const decoded = await sharp(webp).ensureAlpha().raw().toBuffer();
for (let i = 0; i < atlas.length; i += 4) {
  if (atlas[i + 3] !== decoded[i + 3] || (atlas[i + 3] && !atlas.subarray(i, i + 3).equals(decoded.subarray(i, i + 3)))) {
    throw new Error(`Lossless atlas verification failed at pixel ${i / 4}`);
  }
}
await mkdir("public/assets/map-atlases", { recursive: true });
await writeFile("public/assets/map-atlases/ui-icons.webp", webp);
await writeFile("public/assets/map-atlases/ui-icons.json", JSON.stringify({ frame: FRAME, frames: FRAMES }, null, 2) + "\n");
console.log(`ui-icons: verified ${raw.width} × ${raw.height}, ${webp.length} bytes`);

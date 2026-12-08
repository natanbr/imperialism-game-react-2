// FR-664, FR-665: small pictures used together share one request. Each pack picture is reduced to a 48 px square frame
// (2x the 12 to 24 px it is shown at) and the frames are laid side by side in one lossless WebP per sheet: ui-icons (the
// top bar's and dialogs' icons and the HUD's three buildings) and map-marks (the map's and Tile Info's small marks). Each
// sheet's frame order is written beside it (<sheet>.json) and must equal the table's list in
// src/app/components/art/inkArt.ts (SHEETS, tests/ui/uiAtlas.test.tsx). Run from the checkout root after changing a list.
// The pack itself is not changed.
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const pack = "public/assets/ink-and-wash";
const FRAME = 48;
const SHEETS = {
  "ui-icons": [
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
  ],
  "map-marks": [
    "workers/group.png",
    "map-ui/job-prospect.png",
    "map-ui/job-develop.png",
    "map-ui/job-construct.png",
    "map-ui/survey-empty.png",
    "army/camp-1.png",
    "army/camp-2.png",
    "army/camp-3.png",
    "army/camp-4.png",
    "map-ui/militia.png",
    "map-ui/town-idle.png",
    "map-ui/town-developing.png",
    "map-ui/town-producing.png",
    "map-ui/town-disconnected.png",
    "map-ui/town-seat.png",
    "status/worker-available.png",
    "status/worker-moved.png",
    "status/worker-working.png",
    "infrastructure/fort-1.png",
    "infrastructure/fort-2.png",
    "infrastructure/fort-3.png",
    "terrain/river-source.png",
    "map-ui/port-open.png",
    "map-ui/port-blockaded.png",
  ],
};

await mkdir("public/assets/map-atlases", { recursive: true });
for (const [name, FRAMES] of Object.entries(SHEETS)) {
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
  await writeFile(`public/assets/map-atlases/${name}.webp`, webp);
  await writeFile(`public/assets/map-atlases/${name}.json`, JSON.stringify({ frame: FRAME, frames: FRAMES }, null, 2) + "\n");
  console.log(`${name}: verified ${raw.width} × ${raw.height}, ${webp.length} bytes`);
}

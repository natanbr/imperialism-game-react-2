// FR-1658: the army on the map is a mounted commander in his country's colour (owner 2026-12-29). One picture serves every
// country: the pack's general with the navy cloth of his uniform turned into shade alone (black and white, see-through),
// and the shape of that cloth, a mask in the stylesheet, which the map fills with the country's colour under him
// (Tile/CommanderDrawing.tsx). The pack is not changed. Run from the checkout root.
import { writeFile } from "node:fs/promises";
import sharp from "sharp";

const HEIGHT = 128;
const { data, info } = await sharp("public/assets/ink-and-wash/army/general.png").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const [w, h] = [info.width, info.height];
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

let [x0, y0, x1, y1] = [w, h, -1, -1];
const man = Buffer.alloc(data.length);
const cloth = Buffer.alloc(data.length);
for (let i = 0; i < w * h; i++) {
  const [r, g, b, a] = data.subarray(i * 4, i * 4 + 4);
  if (a > 60) {
    const [x, y] = [i % w, Math.floor(i / w)];
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  // How much of the pixel is navy cloth, and how light it is beside the cloth's middle tone
  const navy = Math.max(r, g, b) < 150 ? clamp((b - r + 4) / 8, 0, 1) : 0;
  const light = clamp((0.3 * r + 0.59 * g + 0.11 * b) / 48, 0.35, 1.7);
  const shade = light <= 1 ? 1 - light : (light - 1) * 0.15;
  const tone = light <= 1 ? 0 : 255;
  const cover = 1 - navy + navy * shade;
  const mix = (c) => (cover === 0 ? 0 : Math.round((c * (1 - navy) + tone * navy * shade) / cover));
  man.set([mix(r), mix(g), mix(b), Math.round(a * cover)], i * 4);
  cloth.set([0, 0, 0, navy > 0 ? a : 0], i * 4);
}
const box = { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
const width = Math.round((HEIGHT * box.width) / box.height);
const half = (pixels) => sharp(pixels, { raw: { width: w, height: h, channels: 4 } }).extract(box).resize(width, HEIGHT).png().toBuffer();
const file = "public/assets/map-atlases/commander.webp";
const out = await sharp(await half(man)).webp({ lossless: true }).toFile(file);
// The shape goes into the stylesheet: a browser fetches a mask apart from a picture, so in a file it would load twice (FR-339)
const shape = await sharp(await half(cloth)).webp({ quality: 1, alphaQuality: 80 }).toBuffer();
await writeFile("src/app/components/Tile/commanderCloth.module.css", `/* Written by scripts/build-commander-sheet.mjs: the shape of the commander's uniform (FR-1658) */
.cloth {
  mask-image: url("data:image/webp;base64,${shape.toString("base64")}");
}
`);
console.log(`${file}: ${width} x ${HEIGHT}, ${out.size} bytes; shape ${shape.length} bytes`);

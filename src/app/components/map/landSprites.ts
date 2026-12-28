// The map-land sheet (FR-1650 to FR-1654, scripts/build-map-land-atlas.mjs): the land layer's pictures and the buildings
// that stand on them, cut from the approved pack. A sprite's size on the sheet is its size on the map in 128ths of a tile.
import sheet from "./landSprites.json";

export const MAP_LAND_ATLAS = "/assets/map-atlases/map-land.webp";
/** Sheet px on one tile: the unit every place in `landDrawing.ts` is worked out in. */
export const LAND_UNIT = sheet.tile;

const SPRITES = sheet.sprites as unknown as Readonly<Record<string, readonly [number, number, number, number]>>;
export const LAND_SPRITE_NAMES: readonly string[] = Object.keys(SPRITES);

export interface LandSprite {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const landSprite = (name: string): LandSprite => {
  const at = SPRITES[name];
  if (!at) throw new Error(`Not on the map-land sheet: ${name}`);
  return { x: at[0], y: at[1], width: at[2], height: at[3] };
};

/** The buildings of a pack improvement picture (its file as `artFileOf` names it) without its field; undefined when it has none. */
export const buildingSprite = (packFile: string | undefined): string | undefined => {
  const name = /^improvements\/(.+)\.png$/.exec(packFile ?? "")?.[1];
  return name && SPRITES[`on:${name}`] ? `on:${name}` : undefined;
};

const round = (n: number) => Math.round(n * 100) / 100;

/** The inline style that shows one sprite in a box `width` px wide (the sheet's URL is the layer's or the element's own). */
export function spriteBox(name: string, width: number): React.CSSProperties & { width: number; height: number } {
  const s = landSprite(name);
  const k = width / s.width;
  return {
    width: round(width),
    height: round(s.height * k),
    backgroundSize: `${round(sheet.width * k)}px ${round(sheet.height * k)}px`,
    backgroundPosition: `${round(-s.x * k)}px ${round(-s.y * k)}px`,
  };
}

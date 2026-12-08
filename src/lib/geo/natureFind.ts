// Woods, lone trees and water on a photo's pixels (pure: no page needed, so it can run in a
// worker). With a near-infrared band (NAIP's) leaves, shadows and water are told apart by it;
// without, by color and texture.
import { canopyMask, components, detectTrees, distanceTransform, morph, shapeSize, treesAlong, waterRegions, woodsRegions, type DetectedTree, type DetectImage, type Region } from "./detect";
import { shadeBeside, shadowDirection, treeHeights } from "./shadows";

/** The most trees found on a photo that come in on their own (outside woods). */
const MAX_PHOTO_TREES = 400;
// A lone tree has at least this share of sure leaves at its middle, and of shade beside it.
const LONE_LEAF = 0.5;
const LONE_SHADE = 0.15;
// Without the infrared: a lone crown at least this wide (m, radius), and this dark for the lawn.
const LONE_RGB_R = 2;
const LONE_RGB_DARK = 0.65;
/** The most trees in rows and belts on a photo. */
const MAX_ROW_TREES = 2500;
// A row of single crowns: crowns up to ROW_GAP_M apart (m) in a line at least ROW_MIN_M long and
// ROW_LONG times as long as wide; each crown at least ROW_MIN_R across (m, radius). Its leaves: by
// the infrared, ROW_LEAF of it sure leaves; by color, darker than ROW_DARK of the lawn.
const ROW_GAP_M = 3;
const ROW_MIN_M = 15;
const ROW_LONG = 4;
const ROW_MIN_R = 1.2;
const ROW_LEAF = 0.4;
const ROW_DARK = 0.8;

export type PhotoFound = {
  w: number;
  h: number;
  /** Tree canopy, per pixel (null: too little vegetation to tell). */
  mask: Uint8Array | null;
  woods: Region[];
  water: Region[];
  /** The trees standing on their own (pixels): crown radius, and height where its shadow says. */
  trees: { x: number; y: number; radiusPx: number; heightFt?: number }[];
  /** Which way shadows fall on the photo (unit vector, pixels: x east, y south), when it shows. */
  shadow: { dx: number; dy: number } | null;
};

/**
 * Woods, lone trees and water on a photo's pixels. `date` (YYYY-MM-DD) and `lat`, when known,
 * let a tree's shadow measure its height (the sun's height from the day and the shadows' own
 * direction). Without an infrared band, lone trees aren't looked for on a photo taken bare
 * (`season` "leaf-off"): there a tree and its long winter shadow are one dark blob, like many
 * that aren't trees. `canopy` with `waterOnly`: the tree canopy's mask with the water.
 */
export const findNature = (photo: { pixels: DetectImage; nir?: Uint8Array; mpp: number }, opts: { date?: string; lat?: number; waterOnly?: boolean; season?: string; canopy?: boolean } = {}): PhotoFound => {
  const { pixels, nir, mpp } = photo;
  const w = pixels.width, h = pixels.height;
  const o = { metersPerPx: mpp, nir };
  // (water sends back almost no near-infrared, less than red: shadows and blue roofs do)
  const data = pixels.data;
  const water = waterRegions(pixels, nir ? { ...o, exclude: (x, y) => { const i = y * w + x; return nir[i] > 70 || nir[i] > data[i * 4]; } } : o);
  // (with only the water: the tree canopy too, when asked, for the trees a bare survey missed)
  if (opts.waterOnly) return { w, h, mask: opts.canopy ? canopyMask(pixels, o)?.mask ?? null : null, woods: [], water, trees: [], shadow: null };
  const canopy = canopyMask(pixels, o);
  if (!canopy) return { w, h, mask: null, woods: [], water, trees: [], shadow: null };
  const stand = new Uint8Array(w * h);
  // (a long narrow stand, a tree belt along a field, is trees in a row)
  const belts: DetectedTree[] = [];
  const woods = woodsRegions(canopy, undefined, stand, belts);
  const rows = rowsOf(canopy, stand);
  const shadow = shadowDirection(pixels, canopy.mask, mpp, nir);
  // The trees in a stand are the woods now; the rest stand on their own
  const inWoods = (x: number, y: number) => stand[Math.min(h - 1, Math.max(0, Math.round(y))) * w + Math.min(w - 1, Math.max(0, Math.round(x)))] === 1;
  // A tree on its own: mostly sure leaves at its middle (by the infrared, where there is one, not
  // only lumpy green), and, where the shadows show, shade beside it on their side (a patch of
  // tall grass or a dark lawn stands up from nothing)
  const leaf = canopy.leaf;
  // (color alone: a crown a couple of meters across at least, and clearly darker than the lawn,
  // as a tree's shaded leaves are, where a clump of tall grass or a bush isn't)
  const leafy = (t: { x: number; y: number; radiusPx: number }) => {
    if (!leaf && t.radiusPx * mpp < LONE_RGB_R) return false;
    const r = Math.max(1, Math.round(t.radiusPx * 0.6));
    let on = 0, all = 0, light = 0;
    for (let y = Math.max(0, Math.round(t.y) - r); y <= Math.min(h - 1, Math.round(t.y) + r); y++)
      for (let x = Math.max(0, Math.round(t.x) - r); x <= Math.min(w - 1, Math.round(t.x) + r); x++) {
        if ((x - t.x) ** 2 + (y - t.y) ** 2 > r * r) continue;
        all++;
        if (leaf) on += leaf[y * w + x];
        else light += canopy.luma[y * w + x];
      }
    if (!all) return false;
    return leaf ? on / all >= LONE_LEAF : light / all < canopy.lawn * LONE_RGB_DARK;
  };
  const beside = shadow ? shadeBeside(pixels, canopy.mask, shadow, mpp, nir) : null;
  const inRow = (x: number, y: number) => rows.mask[Math.min(h - 1, Math.max(0, Math.round(y))) * w + Math.min(w - 1, Math.max(0, Math.round(x)))] === 1;
  const bare = !leaf && opts.season === "leaf-off";
  const lone = bare ? [] : detectTrees(pixels, { ...o, maxTrees: Infinity, canopy }).filter(t => !inWoods(t.x, t.y) && !inRow(t.x, t.y) && leafy(t) && (!beside || beside(t) >= LONE_SHADE)).slice(0, MAX_PHOTO_TREES);
  const found = [...(bare ? [] : [...belts, ...rows.trees].slice(0, MAX_ROW_TREES)), ...lone];
  const heights = shadow ? treeHeights(pixels, canopy.mask, found, shadow, mpp, opts, nir) : [];
  const trees = found.map((t, k) => ({ ...t, heightFt: heights[k] }));
  return { w, h, mask: canopy.mask, woods, water, trees, shadow };
};

/**
 * Rows of single crowns outside the woods (a line of trees along a road or a field, a hedgerow of
 * trees): canopy in a long narrow line, its crowns no more than a few meters apart, leafy (by the
 * infrared, or darker than the lawn), as trees along it. `mask`: 1 on every row.
 */
const rowsOf = (canopy: NonNullable<ReturnType<typeof canopyMask>>, stand: Uint8Array) => {
  const { w, h, mpp, leaf, luma, lawn } = canopy;
  const n = w * h;
  const free = new Uint8Array(n);
  for (let i = 0; i < n; i++) free[i] = canopy.mask[i] && !stand[i] ? 1 : 0;
  // (crowns a gap apart joined into one line, to tell its length; the trees from the crowns)
  const r = Math.max(1, Math.round(ROW_GAP_M / 2 / mpp));
  const joined = morph(morph(free, w, h, r, "grow"), w, h, r, "shrink");
  const dtJ = distanceTransform(joined, w, h), dt = distanceTransform(free, w, h);
  const mask = new Uint8Array(n);
  const trees: DetectedTree[] = [];
  for (const c of components(joined, w, h, Math.ceil((ROW_MIN_M * 2) / (mpp * mpp)))) {
    const { width, length } = shapeSize(c, dtJ, mpp);
    if (length < ROW_MIN_M || length < ROW_LONG * width) continue;
    const own = c.filter(i => free[i]);
    if (!own.length) continue;
    let sure = 0;
    for (const i of own) sure += leaf ? leaf[i] : luma[i] < lawn * ROW_DARK ? 1 : 0;
    if (sure / own.length < (leaf ? ROW_LEAF : 0.5)) continue;
    for (const i of c) mask[i] = 1;
    trees.push(...treesAlong(own, dt, w, ROW_MIN_R / mpp));
  }
  return { mask, trees };
};

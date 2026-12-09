// A tee sign's or hole page's own map style: the fields it sets over the course map's, the rest
// the course map's still (a field set to null: left unset there, not the course map's value).
import type { CourseDoc, MapStyle, OwnStyle } from "../types";
import { hillshadeUrl } from "./relief";

/** The style a printout draws with: the base (the course map's, or every sign's over it), its own over it. */
type Parts = Record<string, unknown>;
const partsOf = (v: unknown): Parts => (v && typeof v === "object" ? (v as Parts) : {});

export const withOwnStyle = (base: MapStyle, own?: OwnStyle | null): MapStyle => {
  if (!own) return base;
  const s: Record<string, unknown> = { ...base };
  for (const [k, v] of Object.entries(own)) {
    // (each part's own look over the base's, part by part: the others still follow it)
    if (k === "lookParts" && v) {
      const lp = { ...partsOf(base.lookParts) };
      for (const [p, x] of Object.entries(v as Parts)) if (x === null) delete lp[p]; else if (x !== undefined) lp[p] = x;
      s.lookParts = Object.keys(lp).length ? lp : undefined;
    } else if (v === null) delete s[k];
    else if (v !== undefined) s[k] = v;
  }
  return s as unknown as MapStyle;
};

export const sameValue = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** A printout's own style with a change: a field the same as the base's follows the base again
 * (left out), one unset where the base sets it kept as null; undefined when nothing is its own. */
export const ownWith = (own: OwnStyle | undefined, base: MapStyle, patch: Partial<MapStyle>): OwnStyle | undefined => {
  const o: Record<string, unknown> = { ...own };
  for (const [k, v] of Object.entries(patch)) {
    if (k === "lookParts") {
      // (part by part: a part as the base draws it follows the base again)
      const bl = partsOf(base.lookParts), pl = partsOf(v), ol = { ...partsOf(own?.lookParts) };
      for (const p of new Set([...Object.keys(bl), ...Object.keys(pl), ...Object.keys(ol)])) if (sameValue(pl[p], bl[p])) delete ol[p]; else ol[p] = pl[p] ?? null;
      if (Object.keys(ol).length) o.lookParts = ol; else delete o.lookParts;
      continue;
    }
    if (sameValue(v, (base as unknown as Record<string, unknown>)[k])) delete o[k];
    else o[k] = v === undefined ? null : v;
  }
  return Object.keys(o).length ? (o as OwnStyle) : undefined;
};

/** A hole's own style with what a change for every hole changes taken out (so it follows that
 * change), and the rest of its own kept: `before`, every hole's style as it was. */
export const ownWithout = (own: OwnStyle | undefined, before: MapStyle, patch: Partial<MapStyle>): OwnStyle | undefined => {
  if (!own) return own;
  const o: Record<string, unknown> = { ...own };
  for (const [k, v] of Object.entries(patch)) {
    if (k === "lookParts") {
      const was = partsOf(before.lookParts), now = partsOf(v), ol = { ...partsOf(o.lookParts) };
      for (const p of Object.keys(ol)) if (!sameValue(now[p], was[p])) delete ol[p];
      if (Object.keys(ol).length) o.lookParts = ol; else delete o.lookParts;
    } else if (!sameValue(v, (before as unknown as Record<string, unknown>)[k])) delete o[k];
  }
  return Object.keys(o).length ? (o as OwnStyle) : undefined;
};

// (the hill shading for a printout whose Hills differ from the course map's: made once per terrain and Hills)
const shades = new WeakMap<object, Map<number, string | null>>();
/** The hill shading picture for a printout's map: the course map's, or its own Hills'. */
export const hillsOf = (md: CourseDoc, doc: CourseDoc, shade: string | null): string | null => {
  const hills = md.style.reliefScale ?? 1;
  if (hills === (doc.style.reliefScale ?? 1) || typeof document === "undefined") return hills > 0 ? shade : null;
  if (hills <= 0) return null;
  const at = shades.get(md.terrainHeights) ?? new Map<number, string | null>();
  shades.set(md.terrainHeights, at);
  if (!at.has(hills)) at.set(hills, hillshadeUrl(md.terrainHeights, md.gridSize, md.canvas.width, md.canvas.height, hills));
  return at.get(hills)!;
};

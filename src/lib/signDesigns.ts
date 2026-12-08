// Three more tee sign looks (lib/teeSign, lib/signLooks), each set out for any size, tall or wide:
// Column: a column down the side (the course's name, the number big, the length, par, each tee's
// length, the rules, the hole's sponsors at its foot) beside the painted hole, edge to edge.
// Medallion: the course's logo in a ring and the number in a disc on a colored column, par and
// the length under a rule, the hole in a frame with rings of distance round the basket.
// Banner: the course's name across the top, the number, par and each tee's length on pills down
// the side with the rules and the sponsors, the hole in a rounded frame.
import { fitAttr } from "./fitText";
import { TEE_LEVELS } from "../constants";
import type { CourseDoc, Sponsor } from "../types";
import { taglineOf } from "./course";
import { dist, rotatePoint } from "./geom";
import { northArrow, palette, scaleBar, wrapSvg } from "./mapSvg";
import { fmtElev } from "./units";
import { piecer } from "./pieces";
import { teeLengths } from "./signLooks";
import { autoRules, bigLength, cardStyle, courseNameAs, designedBy, esc, holeMap, holeOfText, signExtras, signOf, SIGN_SIZES, wrap, type SignArt, type SignSize } from "./teeSign";

const n = (v: number) => (Math.round(v * 100) / 100).toString();
type Box = { x: number; y: number; w: number; h: number };
type Sign = { svg: string; width: number; height: number };

/** What every look starts from: the page, the hole and its map, the pieces. */
const setUp = (doc: CourseDoc, holeId: string, size: SignSize, key: string) => {
  const hole = doc.holes.find(h => h.id === holeId);
  if (!hole) return null;
  const page = SIGN_SIZES[size];
  const W = page.w * 72, H = page.h * 72, wide = W > H;
  // (s: 1 on an A4 sheet's short side; u: 1 on a 12 in side, as the other looks have it)
  const s = Math.min(W, H) / 595, u = Math.min(W, H) / 864;
  const sign = signOf(doc, holeId);
  const P = piecer(sign.place, W, H, `${key}${holeId}`);
  return { hole, W, H, wide, s, u, sign, show: sign.show, P, card: cardStyle(doc), sty: doc.style };
};
type Ctx = NonNullable<ReturnType<typeof setUp>>;

/** The hole's rules: its notes, else what's drawn round it. */
const rulesOf = (doc: CourseDoc, c: Ctx, holeId: string) =>
  c.show("notes") && !c.P.hidden("notes") ? [c.hole.notes ?? "", ...(c.hole.notes ? [] : autoRules(doc, holeId))].filter(Boolean).join(" ") : "";

/** "▲ +4 FT" / "▼ 6 FT" / "LEVEL". */
const climbText = (ft: number, units: "ft" | "m") => {
  const e = fmtElev(ft, units);
  return e === "level" ? "LEVEL" : `${ft >= 0 ? "▲" : "▼"} ${e.replace(/^[+−-]/, ft >= 0 ? "+" : "").toUpperCase()}`;
};

/** The hole's sponsors in a panel: a small heading over their logos (or names) side by side
 * (`stack`: one over the other). Nothing when the hole has none. */
const sponsorsIn = (sponsors: Sponsor[], b: Box, c: Ctx, o: { panel: string | null; ink: string; head: boolean; stack?: boolean; gap: number; cells?: string }) => {
  if (!sponsors.length) return "";
  const { s, card } = c;
  const out: string[] = [];
  if (o.panel) out.push(`<rect x="${n(b.x)}" y="${n(b.y)}" width="${n(b.w)}" height="${n(b.h)}" rx="${n(10 * s)}" fill="${o.panel}" data-fill="1"/>`);
  const ip = o.panel ? 9 * s : 0;
  let top = b.y + ip;
  const head = o.head ? c.P.head("sponsors", sponsors.length > 1 ? "HOLE SPONSORS" : "HOLE SPONSOR").trim() : "";
  if (head) {
    out.push(`<text${fitAttr(b.w - 2 * ip)} x="${n(b.x + ip)}" y="${n(top + 7 * s)}" font-family="${card.body}" font-weight="700" font-size="${n(7.5 * s)}" letter-spacing="${n(2 * s)}" fill="${o.ink}" fill-opacity="0.75">${esc(head)}</text>`);
    top += 14 * s;
  }
  const area: Box = { x: b.x + ip, y: top, w: b.w - 2 * ip, h: b.y + b.h - ip - top };
  const k = sponsors.length;
  const cell = (i: number): Box => o.stack
    ? { x: area.x, y: area.y + i * ((area.h - o.gap * (k - 1)) / k + o.gap), w: area.w, h: (area.h - o.gap * (k - 1)) / k }
    : { x: area.x + i * ((area.w - o.gap * (k - 1)) / k + o.gap), y: area.y, w: (area.w - o.gap * (k - 1)) / k, h: area.h };
  sponsors.forEach((sp, i) => {
    const cb = cell(i);
    if (o.cells) out.push(`<rect x="${n(cb.x)}" y="${n(cb.y)}" width="${n(cb.w)}" height="${n(cb.h)}" rx="${n(10 * s)}" fill="${o.cells}" data-fill="1"/>`);
    if (sp.logo) {
      out.push(`<image href="${sp.logo}" x="${n(cb.x + 3 * s)}" y="${n(cb.y + 3 * s)}" width="${n(cb.w - 6 * s)}" height="${n(cb.h - 6 * s)}" preserveAspectRatio="xMidYMid meet"/>`);
    } else {
      const name = (sp.text?.trim() || sp.name).toUpperCase();
      const fs = Math.min(cb.h * 0.32, (cb.w / Math.max(4, name.length)) * 1.7);
      out.push(`<text${fitAttr(cb.w - 8 * s)} x="${n(cb.x + cb.w / 2)}" y="${n(cb.y + cb.h / 2)}" text-anchor="middle" dominant-baseline="central" font-family="${card.head}" font-weight="700" font-size="${n(fs)}" fill="${o.ink}">${esc(name)}</text>`);
    }
  });
  return out.join("");
};

/** The hole's sponsors (those on every hole and its own). */
const sponsorsOf = (doc: CourseDoc, holeId: string) => (doc.style.sponsors ?? []).filter(sp => !sp.holes?.length || sp.holes.includes(holeId));

/** The way to the next tee on a chip (an arrow pointing to it, its number and how far). */
const nextTeeChip = (doc: CourseDoc, map: ReturnType<typeof holeMap>, c: Ctx, at: { x: number; y: number }, bg: string, fg: string) => {
  const st = map.st, next = map.stats[map.stats.indexOf(st) + 1], s = c.s;
  if (!c.show("nextTee") || !next?.complete || !st.complete) return "";
  const from = st.line[st.line.length - 1], to = next.line[0];
  const dir = rotatePoint({ x: to.x - from.x, y: to.y - from.y }, -map.rotation);
  const ang = (Math.atan2(dir.y, dir.x) * 180) / Math.PI;
  const w = 118 * s, h = 26 * s, x = at.x - w, y = at.y - h;
  return c.P.wrap("nextTee", `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${n(h / 2)}" fill="${bg}" fill-opacity="0.88" data-fill="1"/>`
    + `<g transform="translate(${n(x + 16 * s)} ${n(y + h / 2)}) rotate(${n(ang)})"><path d="M${n(-7 * s)} 0H${n(6 * s)}M${n(2 * s)} ${n(-5 * s)}L${n(7 * s)} 0L${n(2 * s)} ${n(5 * s)}" fill="none" stroke="${fg}" stroke-width="${n(2.2 * s)}" stroke-linecap="round" stroke-linejoin="round"/></g>`
    + `<text${fitAttr(w - 34 * s)} x="${n(x + 30 * s)}" y="${n(y + h / 2)}" dominant-baseline="central" font-family="${c.card.head}" font-weight="600" font-size="${n(11 * s)}" letter-spacing="${n(0.8 * s)}" fill="${fg}">HOLE ${esc(next.label)} · ${esc(bigLength(dist(from, to), doc.units))}</text>`);
};

/** The hole's map drawn into `b` (clipped with rounded corners `r`, a line round it), its north
 * arrow and scale bar; the map itself is the piece "map". */
const holeIn = (doc: CourseDoc, holeId: string, c: Ctx, parts: string[], b: Box, opts: SignArt, key: string, r: number, line?: { color: string; width: number }) => {
  const { P, s, u, sty, show } = c;
  const map = holeMap(doc, holeId, { w: b.w, h: b.h }, opts, 1.5 * u, `${key}${holeId.slice(-4)}`, true);
  const clip = `${key}map${holeId.slice(-4)}`;
  const at = parts.length;
  parts.push(`<clipPath id="${clip}"><rect x="${n(b.x)}" y="${n(b.y)}" width="${n(b.w)}" height="${n(b.h)}" rx="${n(r)}"/></clipPath><g clip-path="url(#${clip})" data-part="hole-map"><g transform="translate(${n(b.x)} ${n(b.y)})">${map.svg}</g></g>`);
  if (line) parts.push(`<rect x="${n(b.x + line.width / 2)}" y="${n(b.y + line.width / 2)}" width="${n(b.w - line.width)}" height="${n(b.h - line.width)}" rx="${n(Math.max(0, r - line.width / 2))}" fill="none" stroke="${line.color}" stroke-width="${n(line.width)}"/>`);
  P.group(parts, at, "map");
  if (show("north")) parts.push(P.wrap("north", `<g transform="translate(${n(b.x + b.w - 26 * s)} ${n(b.y + 28 * s)}) rotate(${n(-map.rotation)})">${northArrow(0, 0, 14 * s, palette(sty))}</g>`));
  if (show("scale")) parts.push(P.wrap("scale", scaleBar(b.x + 14 * s, b.y + b.h - 16 * s, map.scale * P.sizeOf("map"), 1.1 * u, palette(sty), doc.units)));
  return map;
};

/** Column: a column down the side, the painted hole beside it edge to edge. */
export const renderColumn = (doc: CourseDoc, holeId: string, size: SignSize, opts: SignArt): Sign | null => {
  const c = setUp(doc, holeId, size, "co");
  if (!c) return null;
  const { W, H, wide, s, P, card, sty, show } = c;
  const dark = card.header, light = card.paper, accent = card.accent;
  const colW = Math.min(W * 0.42, (wide ? 250 : 210) * s);
  const parts: string[] = [P.wrap("band", `<rect width="${n(W)}" height="${n(H)}" fill="${dark}" data-fill="1"/>`)];
  const map = holeIn(doc, holeId, c, parts, { x: colW, y: 0, w: W - colW, h: H }, opts, "co", 0);
  const st = map.st;
  parts.push(nextTeeChip(doc, map, c, { x: W - 14 * s, y: H - 14 * s }, dark, light));

  const pad = 20 * s, x = pad, cw = colW - 2 * pad;
  let y = pad;
  // The course's name, its tagline under it
  const course = (sty.title || doc.name || "").trim().replace(/\s+disc\s+golf(\s+course)?$/i, ""), cn = courseNameAs(sty, card.head);
  if (show("courseName") && course) {
    const name = cn.caps(course), fs = Math.min(21 * s, (cw / Math.max(6, name.length)) * 1.75);
    parts.push(P.wrap("courseName", `<text${fitAttr(cw)} x="${n(x)}" y="${n(y + fs * 0.85)}" font-family="${cn.font}" font-weight="600" font-size="${n(fs)}" letter-spacing="${n(cn.spaced ? fs * 0.07 : 0)}" fill="${accent}">${esc(name)}</text>`));
    y += fs + 2 * s;
    if (taglineOf(sty)) { parts.push(P.wrap("tagline", `<text${fitAttr(cw)} x="${n(x)}" y="${n(y + 8 * s)}" font-family="${card.body}" font-weight="700" font-size="${n(7.5 * s)}" letter-spacing="${n(2.2 * s)}" fill="${accent}" fill-opacity="0.75">${esc(taglineOf(sty))}</text>`)); y += 12 * s; }
  }
  // The number big, the length under it
  if (show("number")) {
    const fs = (st.label.length > 2 ? 110 : st.label.length > 1 ? 150 : 205) * s * Math.min(1, colW / (210 * s));
    parts.push(P.wrap("number", `<text${fitAttr(cw)} x="${n(x - fs * 0.04)}" y="${n(y + fs * 0.9)}" font-family="${card.head}" font-weight="700" font-size="${n(fs)}" fill="${light}">${esc(st.label)}</text>`));
    y += fs * 0.98;
  }
  const lens = teeLengths(doc, holeId, st);
  const main = lens.find(l => l.main);
  if (main?.len) {
    const [num, unit] = bigLength(main.len, doc.units).split(" ");
    parts.push(P.wrap("length", `<text${fitAttr(cw)} x="${n(x)}" y="${n(y + 50 * s)}" font-family="${card.head}" font-weight="700" font-size="${n(58 * s)}" fill="${light}">${esc(num)}<tspan font-size="${n(30 * s)}"> ${esc(unit)}</tspan></text>`));
    y += 62 * s;
  }
  // Par, the climb beside it
  if (show("par")) parts.push(P.wrap("par", `<text${fitAttr(cw * 0.6)} x="${n(x)}" y="${n(y + 26 * s)}" font-family="${card.head}" font-weight="700" font-size="${n(30 * s)}" fill="${accent}">PAR ${st.complete ? st.par : "–"}</text>`));
  if (show("elevation") && st.complete) parts.push(P.wrap("elevation", `<text${fitAttr(cw * 0.4)} x="${n(x + cw)}" y="${n(y + 24 * s)}" text-anchor="end" font-family="${card.body}" font-weight="700" font-size="${n(11 * s)}" fill="${light}" fill-opacity="0.85">${esc(climbText(st.elevationChange, doc.units))}</text>`));
  if (show("par") || show("elevation")) y += 40 * s;
  // Each tee's length on a pill in its color
  let at = parts.length;
  if (show("lengths")) lens.forEach(l => {
    const L = TEE_LEVELS[l.t.level];
    parts.push(`<g data-part="tee-row"><rect x="${n(x)}" y="${n(y)}" width="${n(cw)}" height="${n(22 * s)}" rx="${n(11 * s)}" fill="${L.color}"${L.color === "#f8fafc" ? ` stroke="${dark}" stroke-opacity="0.3"` : ""}/>`
      + `<text${fitAttr(cw * 0.5)} x="${n(x + 10 * s)}" y="${n(y + 11 * s)}" dominant-baseline="central" font-family="${card.head}" font-weight="600" font-size="${n(12 * s)}" fill="${L.ink}">${esc(L.label.toUpperCase())}</text>`
      + `<text${fitAttr(cw * 0.45)} x="${n(x + cw - 10 * s)}" y="${n(y + 11 * s)}" text-anchor="end" dominant-baseline="central" font-family="${card.head}" font-weight="600" font-size="${n(12 * s)}" fill="${L.ink}">${l.len ? esc(bigLength(l.len, doc.units)) : "–"}</text></g>`);
    y += 27 * s;
  });
  P.group(parts, at, "lengths");
  y += 6 * s;
  // The rules
  // (in a box of seven lines, set smaller to fit; its edges dragged on the page)
  const fs = 11 * s, rules = rulesOf(doc, c, holeId);
  if (rules) parts.push(P.wrap("notes", P.block("notes", rules, { x, y: y + fs * 0.1, w: cw, h: 7 * fs * 1.4 - fs * 0.4 }, { fs, lh: 1.4, charW: 0.5, attrs: `font-family="${card.body}" font-weight="500" fill="${light}" fill-opacity="0.92"` }).svg));
  // At the foot: which hole of how many, the hole's sponsors
  const sps = show("sponsors") ? sponsorsOf(doc, holeId) : [];
  const spH = sps.length ? (sps.length > 2 ? 120 : 82) * s : 0;
  if (sps.length) parts.push(P.wrap("sponsors", sponsorsIn(sps.slice(0, 4), { x, y: H - pad - spH, w: cw, h: spH }, c, { panel: light, ink: card.ink, head: true, gap: 8 * s })));
  if (show("holeOf")) parts.push(P.wrap("holeOf", `<text${fitAttr(cw)} x="${n(x)}" y="${n(H - pad - spH - (sps.length ? 10 : 0) * s)}" font-family="${card.head}" font-weight="600" font-size="${n(9 * s)}" letter-spacing="${n(1.8 * s)}" fill="${accent}" fill-opacity="0.75">${esc(holeOfText(doc, st.label, map.stats))}</text>`));
  if (doc.designer && show("designer")) parts.push(P.wrap("designer", `<text${fitAttr(W * 0.4)} x="${n(W - 14 * s)}" y="${n(14 * s)}" text-anchor="end" font-family="${card.body}" font-weight="600" font-size="${n(7 * s)}" fill="#ffffff" fill-opacity="0.7">${esc(designedBy(P, doc.designer))}</text>`));
  parts.push(signExtras(doc, holeId, st, W, H, P.wrap, light));
  return { svg: wrapSvg(W, H, P.page(parts.join(""))), width: W, height: H };
};

/** Medallion: the logo in a ring and the number in a disc on a colored column, the hole framed. */
export const renderMedallion = (doc: CourseDoc, holeId: string, size: SignSize, opts: SignArt): Sign | null => {
  const c = setUp(doc, holeId, size, "md");
  if (!c) return null;
  const { W, H, wide, s, P, card, sty, show } = c;
  const ground = card.accent, disc = card.header, light = card.paper, ink = card.ink;
  const pad = 16 * s, colW = Math.min(W * 0.42, (wide ? 250 : 215) * s);
  const parts: string[] = [P.wrap("band", `<rect width="${n(W)}" height="${n(H)}" fill="${ground}" data-fill="1"/>`)];
  const mb: Box = { x: colW + 15 * s, y: pad, w: W - colW - 15 * s - pad, h: H - 2 * pad };
  const map = holeIn(doc, holeId, c, parts, mb, opts, "md", 18 * s, { color: disc, width: 3 * s });
  const st = map.st;
  parts.push(nextTeeChip(doc, map, c, { x: mb.x + mb.w - 12 * s, y: mb.y + mb.h - 12 * s }, disc, light));
  const cx = colW / 2;
  let y = pad + 10 * s;
  // The course's logo in a ring (its name, without one)
  const R = 62 * s, course = (sty.title || doc.name || "").trim();
  const ringed = sty.logo
    ? `<circle cx="${n(cx)}" cy="${n(y + R)}" r="${n(R)}" fill="${light}" fill-opacity="0.18" stroke="${ink}" stroke-width="${n(3 * s)}" data-fill="1"/><image href="${sty.logo}" x="${n(cx - R * 0.72)}" y="${n(y + R * 0.28)}" width="${n(R * 1.44)}" height="${n(R * 1.44)}" preserveAspectRatio="xMidYMid meet"/>`
    : course ? `<circle cx="${n(cx)}" cy="${n(y + R)}" r="${n(R)}" fill="${light}" fill-opacity="0.18" stroke="${ink}" stroke-width="${n(3 * s)}" data-fill="1"/>${wrap(course.toUpperCase(), 11).slice(0, 3).map((l, i, all) => `<text${fitAttr(R * 1.6)} x="${n(cx)}" y="${n(y + R + (i - (all.length - 1) / 2) * 17 * s)}" text-anchor="middle" dominant-baseline="central" font-family="Libre Baskerville, Georgia, serif" font-weight="700" font-size="${n(14 * s)}" fill="${ink}">${esc(l)}</text>`).join("")}` : "";
  if (ringed && show("courseName")) { parts.push(P.wrap("logo", ringed)); y += 2 * R + 14 * s; }
  // The number in a disc
  if (show("number")) {
    const r = 64 * s;
    parts.push(P.wrap("number", `<circle cx="${n(cx)}" cy="${n(y + r)}" r="${n(r + 3 * s)}" fill="${disc}"/><circle cx="${n(cx)}" cy="${n(y + r)}" r="${n(r - 2 * s)}" fill="${disc}" stroke="${light}" stroke-width="${n(4 * s)}" data-fill="1"/><text${fitAttr(r * 1.6)} x="${n(cx)}" y="${n(y + r + 3 * s)}" text-anchor="middle" dominant-baseline="central" font-family="Libre Baskerville, Georgia, serif" font-weight="700" font-size="${n((st.label.length > 2 ? 46 : st.label.length > 1 ? 62 : 84) * s)}" fill="${light}">${esc(st.label)}</text>`));
    y += 2 * r + 18 * s;
  }
  // Par over a rule, the length and the climb under it
  if (show("par")) { parts.push(P.wrap("par", `<text${fitAttr(colW - 30 * s)} x="${n(cx)}" y="${n(y + 26 * s)}" text-anchor="middle" font-family="Libre Baskerville, Georgia, serif" font-weight="700" font-size="${n(30 * s)}" fill="${ink}">Par ${st.complete ? st.par : "–"}</text><line x1="${n(cx - 75 * s)}" x2="${n(cx + 75 * s)}" y1="${n(y + 38 * s)}" y2="${n(y + 38 * s)}" stroke="${ink}" stroke-width="${n(2 * s)}"/>`)); y += 42 * s; }
  const lens = teeLengths(doc, holeId, st), main = lens.find(l => l.main);
  if (main?.len) { parts.push(P.wrap("length", `<text${fitAttr(colW - 30 * s)} x="${n(cx)}" y="${n(y + 28 * s)}" text-anchor="middle" font-family="Libre Baskerville, Georgia, serif" font-weight="700" font-size="${n(28 * s)}" fill="${ink}">${esc(bigLength(main.len, doc.units).toLowerCase())}</text>`)); y += 36 * s; }
  if (show("elevation") && st.complete) { parts.push(P.wrap("elevation", `<text${fitAttr(colW - 30 * s)} x="${n(cx)}" y="${n(y + 14 * s)}" text-anchor="middle" font-family="Libre Baskerville, Georgia, serif" font-size="${n(14 * s)}" fill="${ink}">${esc(`↕ ${fmtElev(st.elevationChange, doc.units)}`)}</text>`)); y += 26 * s; }
  // Each tee's length, a dot in its color
  const lw = Math.min(170 * s, colW - 40 * s), lx = cx - lw / 2;
  let at = parts.length;
  if (show("lengths") && lens.length > 1) lens.forEach(l => {
    const L = TEE_LEVELS[l.t.level];
    parts.push(`<g data-part="tee-row"><circle cx="${n(lx + 5 * s)}" cy="${n(y + 5 * s)}" r="${n(5 * s)}" fill="${L.color}" stroke="${ink}" stroke-opacity="0.4" stroke-width="${n(0.8 * s)}"/><text${fitAttr(lw * 0.5)} x="${n(lx + 16 * s)}" y="${n(y + 5 * s)}" dominant-baseline="central" font-family="${card.body}" font-weight="700" font-size="${n(11 * s)}" fill="${ink}">${esc(L.label)}</text><text${fitAttr(lw * 0.45)} x="${n(lx + lw)}" y="${n(y + 5 * s)}" text-anchor="end" dominant-baseline="central" font-family="${card.body}" font-weight="700" font-size="${n(11 * s)}" fill="${ink}">${l.len ? esc(bigLength(l.len, doc.units).toLowerCase()) : "–"}</text></g>`);
    y += 18 * s;
  });
  P.group(parts, at, "lengths");
  y += 8 * s;
  // The rules
  const fs = 11 * s, cw = colW - 30 * s;
  const sps = show("sponsors") ? sponsorsOf(doc, holeId) : [];
  const spH = sps.length ? Math.min(64, 30 + 34 * sps.length) * s : 0;
  // (as many lines as there's room for, up to six, set smaller to fit; its edges dragged on the page)
  const rules = rulesOf(doc, c, holeId), lines = Math.max(1, Math.min(6, Math.floor((H - pad - spH - 12 * s - y) / (fs * 1.4))));
  if (rules) parts.push(P.wrap("notes", P.block("notes", rules, { x: cx - cw / 2, y: y + fs * 0.1, w: cw, h: lines * fs * 1.4 - fs * 0.4 }, { fs, lh: 1.4, charW: 0.5, anchor: "middle", attrs: `font-family="${card.body}" font-weight="500" fill="${ink}"` }).svg));
  // The hole's sponsors at the foot
  if (sps.length) parts.push(P.wrap("sponsors", sponsorsIn(sps.slice(0, 3), { x: cx - 90 * s, y: H - pad - spH, w: 180 * s, h: spH }, c, { panel: null, ink: "#1c1917", head: false, stack: true, gap: 4 * s, cells: "#ffffff" })));
  if (doc.designer && show("designer")) parts.push(P.wrap("designer", `<text${fitAttr(W * 0.4)} x="${n(mb.x + mb.w - 10 * s)}" y="${n(H - 5 * s)}" text-anchor="end" font-family="${card.body}" font-weight="600" font-size="${n(7 * s)}" fill="${ink}" fill-opacity="0.7">${esc(designedBy(P, doc.designer))}</text>`));
  parts.push(signExtras(doc, holeId, st, W, H, P.wrap, ink));
  return { svg: wrapSvg(W, H, P.page(parts.join(""))), width: W, height: H };
};

/** Banner: the course's name across the top, pills down the side, the hole in a rounded frame. */
export const renderBanner = (doc: CourseDoc, holeId: string, size: SignSize, opts: SignArt): Sign | null => {
  const c = setUp(doc, holeId, size, "bn");
  if (!c) return null;
  const { W, H, wide, s, P, card, sty, show } = c;
  const ground = card.header, light = card.paper, ink = card.ink, edge = "#111111";
  const pad = 16 * s;
  const parts: string[] = [P.wrap("band", `<rect width="${n(W)}" height="${n(H)}" fill="${ground}" data-fill="1"/>`)];
  // The course's name across the top, the tagline under it
  const course = (sty.title || doc.name || "").trim().replace(/\s+disc\s+golf(\s+course)?$/i, ""), cn = courseNameAs(sty, card.head);
  let top = pad;
  if (show("courseName") && course) {
    const fs = Math.min(70 * s, ((W - 2 * pad) / Math.max(6, course.length)) * 1.9);
    parts.push(P.wrap("courseName", `<text${fitAttr(W - 2 * pad)} x="${n(W / 2)}" y="${n(top + fs * 0.86)}" text-anchor="middle" font-family="${cn.font}" font-weight="700" font-size="${n(fs)}" fill="${light}">${esc(course)}</text>`));
    top += fs + 2 * s;
    if (taglineOf(sty)) { parts.push(P.wrap("tagline", `<text${fitAttr(W - 2 * pad)} x="${n(W / 2)}" y="${n(top + 15 * s)}" text-anchor="middle" font-family="${card.head}" font-weight="600" font-size="${n(17 * s)}" letter-spacing="${n(3 * s)}" fill="${light}">${esc(taglineOf(sty))}</text>`)); top += 22 * s; }
    top += 12 * s;
  }
  const colW = Math.min(W * 0.4, (wide ? 230 : 190) * s);
  const mb: Box = { x: pad + colW + 14 * s, y: top, w: W - 2 * pad - colW - 14 * s, h: H - top - pad };
  const map = holeIn(doc, holeId, c, parts, mb, opts, "bn", 26 * s, { color: "#ffffff", width: 5 * s });
  const st = map.st;
  parts.push(nextTeeChip(doc, map, c, { x: mb.x + mb.w - 14 * s, y: mb.y + mb.h - 14 * s }, ground, light));
  const x = pad, cw = colW;
  let y = top;
  const pill = (h: number, r: number, border: string, bw: number, body: string) =>
    `<rect x="${n(x + bw / 2)}" y="${n(y + bw / 2)}" width="${n(cw - bw)}" height="${n(h - bw)}" rx="${n(r)}" fill="${light}" stroke="${border}" stroke-width="${n(bw)}" data-fill="1"/>${body}`;
  // The number, par, each tee's length (its color round it)
  if (show("number")) {
    const h = 110 * s;
    parts.push(P.wrap("number", pill(h, 16 * s, edge, 4 * s, `<text${fitAttr(cw - 24 * s)} x="${n(x + cw / 2)}" y="${n(y + h / 2 + 3 * s)}" text-anchor="middle" dominant-baseline="central" font-family="${card.head}" font-weight="700" font-size="${n((st.label.length > 2 ? 56 : 84) * s)}" fill="${ink}">${esc(st.label)}</text>`)));
    y += h + 9 * s;
  }
  if (show("par")) {
    const h = 46 * s;
    parts.push(P.wrap("par", pill(h, 14 * s, edge, 4 * s, `<text${fitAttr(cw - 24 * s)} x="${n(x + cw / 2)}" y="${n(y + h / 2 + 1 * s)}" text-anchor="middle" dominant-baseline="central" font-family="${card.head}" font-weight="700" font-size="${n(28 * s)}" fill="${ink}">PAR ${st.complete ? st.par : "–"}</text>`)));
    y += h + 9 * s;
  }
  const lens = teeLengths(doc, holeId, st);
  let at = parts.length;
  if (show("lengths")) lens.forEach(l => {
    const L = TEE_LEVELS[l.t.level], h = 56 * s;
    const [num] = bigLength(l.len, doc.units).split(" ");
    parts.push(`<g data-part="tee-row">${pill(h, h / 2, L.color === "#f8fafc" ? "#cbd5e1" : L.color, 6 * s, `<text${fitAttr(cw - 40 * s)} x="${n(x + cw / 2)}" y="${n(y + h * 0.44)}" text-anchor="middle" dominant-baseline="central" font-family="${card.head}" font-weight="700" font-size="${n(26 * s)}" fill="${ink}">${l.len ? esc(num) : "–"}</text><text x="${n(x + cw / 2)}" y="${n(y + h * 0.78)}" text-anchor="middle" dominant-baseline="central" font-family="${card.body}" font-weight="700" font-size="${n(10 * s)}" fill="${ink}">${doc.units === "m" ? "meters" : "feet"}</text>`)}</g>`);
    y += h + 9 * s;
  });
  P.group(parts, at, "lengths");
  // The rules under a heading
  const sps = show("sponsors") ? sponsorsOf(doc, holeId) : [];
  const spH = sps.length ? Math.min(3, sps.length) * 58 * s + (Math.min(3, sps.length) - 1) * 9 * s : 0;
  const fs = 12 * s;
  // (under a heading, as many lines as there's room for, up to eight, set smaller to fit)
  const rules = rulesOf(doc, c, holeId), lines = Math.max(1, Math.min(8, Math.floor((H - pad - spH - 14 * s - y - 22 * s) / (fs * 1.35))));
  if (rules) {
    parts.push(P.wrap("notes", `<text${fitAttr(cw)} x="${n(x + cw / 2)}" y="${n(y + 15 * s)}" text-anchor="middle" font-family="${card.body}" font-weight="800" font-size="${n(13 * s)}" fill="${light}">${esc(P.head("notes", "Hole rules").trim())}</text>`
      + P.block("notes", rules, { x, y: y + 22 * s + fs * 0.1, w: cw, h: lines * fs * 1.35 - fs * 0.35 }, { fs, attrs: `font-family="${card.body}" font-weight="600" fill="${light}"` }).svg));
  }
  // The hole's sponsors, one over another at the foot
  if (sps.length) parts.push(P.wrap("sponsors", sponsorsIn(sps.slice(0, 3), { x, y: H - pad - spH, w: cw, h: spH }, c, { panel: null, ink: "#1c1917", head: false, stack: true, gap: 9 * s, cells: "#ffffff" })));
  if (show("holeOf")) parts.push(P.wrap("holeOf", `<text${fitAttr(W * 0.4)} x="${n(W - pad)}" y="${n(pad + 6 * s)}" text-anchor="end" font-family="${card.head}" font-weight="600" font-size="${n(8 * s)}" letter-spacing="${n(1.6 * s)}" fill="${light}" fill-opacity="0.8">${esc(holeOfText(doc, st.label, map.stats))}</text>`));
  parts.push(signExtras(doc, holeId, st, W, H, P.wrap, light));
  return { svg: wrapSvg(W, H, P.page(parts.join(""))), width: W, height: H };
};

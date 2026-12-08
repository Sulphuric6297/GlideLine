// Printouts laid out by hand (tee signs, hole pages): every piece of a page can be moved, sized,
// recolored, set in another font or hidden, over where its look puts it. A piece's place is kept
// as a shift (shares of the page) and a size (times its own, about the page's corner), so a look
// lays out each hole as it always has and the changes ride on top of it.
import { fitAttr } from "./fitText";
import qrcode from "qrcode-generator";
import type { PiecePlace, PrintExtra, Sponsor, TextAlign, TextVAlign } from "../types";
import { titleStack } from "./mapSvg";

const n = (v: number) => (Math.round(v * 100) / 100).toString();

/** The fonts a piece can be set in: the app's own (the course's lettering by default), or any
 * Google font by its family name. */
const OWN = new Set(["", "Oswald", "Inter", "Bitter", "Script"]);
/** A piece drawn only at its own size, whatever it was asked: a scale bar sized by hand would
 * measure wrong (moved and turned, it still measures true). */
export const keepsItsSize = (id: string) => id === "scale";
/** A piece never turned by hand: a north arrow turned would point the wrong way. */
export const keepsItsTurn = (id: string) => id === "north";

/** The pieces drawn under another until they're moved on their own (the tagline under the
 * course's name, or under the scorecard's logo): their own place, else the other's, its font,
 * words and eye aside (a piece's font is its own). */
export const followName = (place: (id: string) => PiecePlace | undefined, parent = "courseName") => (id: string): PiecePlace | undefined => {
  const p = place(id);
  if (id !== "tagline" || p) return p;
  const q = place(parent);
  if (!q) return undefined;
  const { font: _f, text: _t, words: _w, hidden: _h, ...rest } = q;
  return Object.keys(rest).length ? rest : undefined;
};

export const pieceFont = (f: string) => (OWN.has(f) ? titleStack(f) : `'${f.replace(/'/g, "")}', Inter, Arial, sans-serif`);

/** A piece's place, with what the page editor keeps beside it: its heading's words (unset: the
 * look's own; "": none) and its lettering bold or not (unset: as the look draws it). */
export type Place = PiecePlace & { text?: string; bold?: boolean };
/** Something added to a page, with a panel behind its words (unset: none). */
export type Extra = PrintExtra & { fill?: string };

/**
 * Pieces for one page: `wrap` puts a piece's drawing in its own group (moved, sized, restyled as
 * placed; nothing when hidden), `group` does it for everything pushed onto `parts` since `from`,
 * and `style` is the page's restyling (scoped to this page, `uid`, so pages shown side by side
 * keep their own).
 */
/** A piece's drawing turned about its own middle (`rot` degrees clockwise) and as solid as
 * `opacity`; as it is when neither is set. (Turned with CSS on a group of its own, so it turns
 * about its middle wherever it's moved and however big it is; the page's pictures and PDFs are
 * drawn from the page, which keeps it.) */
export const turned = (content: string, rot?: number, opacity?: number) => {
  const r = rot ? Math.round(rot * 10) / 10 : 0, o = opacity !== undefined && opacity < 1 ? Math.max(0, opacity) : null;
  if (!r && o === null) return content;
  return `<g data-turn="${r}"${r ? ` style="transform-box:fill-box;transform-origin:center;transform:rotate(${r}deg)"` : ""}${o !== null ? ` opacity="${n(o)}"` : ""}>${content}</g>`;
};

export const piecer = (place: (id: string) => Place | undefined, W: number, H: number, uid: string) => {
  const css: string[] = [];
  const scope = `pc${uid.replace(/[^a-z0-9]/gi, "")}`;
  /** `copy`: a second drawing of the same piece (the scorecard's second card), placed and
   * restyled alike but not picked on the page. */
  const wrap = (id: string, content: string, copy = false) => {
    if (!content) return "";
    const p = place(id);
    if (p?.hidden) return "";
    const k = keepsItsSize(id) ? 1 : p?.scale ?? 1, dx = (p?.dx ?? 0) * W, dy = (p?.dy ?? 0) * H;
    const t = dx || dy || k !== 1 ? ` transform="translate(${n(dx)} ${n(dy)}) scale(${n(k)})"` : "";
    const a = `#${scope} [data-el="${id}"]`, b = `#${scope} [data-pc="${id}"]`;
    const both = (inner: string) => `${a} ${inner},${b} ${inner}`;
    if (p?.font && !css.some(c => c.startsWith(`${a} text`) && c.includes("font-family"))) css.push(`${both("text")},${both("tspan")}{font-family:${pieceFont(p.font)} !important}`);
    if (p?.color && !css.some(c => c.startsWith(`${a} text`) && c.includes("fill:"))) css.push(`${both("text")},${both("tspan")}{fill:${p.color} !important}`);
    if (p?.fill && !css.some(c => c.startsWith(`${a} [data-fill]`))) css.push(`${both("[data-fill]")}{fill:${p.fill} !important}`);
    if (p?.italic && !css.some(c => c.startsWith(`${a} text`) && c.includes("font-style"))) css.push(`${both("text")},${both("tspan")}{font-style:italic !important}`);
    if (p?.bold !== undefined && !css.some(c => c.startsWith(`${a} text`) && c.includes("font-weight"))) css.push(`${both("text")},${both("tspan")}{font-weight:${p.bold ? 700 : 400} !important}`);
    return `<g ${copy ? "data-pc" : "data-el"}="${id}"${t}>${turned(content, keepsItsTurn(id) ? undefined : p?.rot, p?.opacity)}</g>`;
  };
  const group = (parts: string[], from: number, id: string, copy = false) => {
    const c = parts.splice(from).join("");
    const w = wrap(id, c, copy);
    if (w) parts.push(w);
  };
  /** The page's drawing with its restyling, for wrapSvg. */
  const page = (body: string) => `<g id="${scope}">${css.length ? `<style>${css.join("")}</style>` : ""}${body}</g>`;
  /** How much bigger a piece is drawn than its look has it (a scale bar follows its picture's). */
  const sizeOf = (id: string) => place(id)?.scale ?? 1;
  /** A piece's heading as typed in its settings, else the look's own (`own`). */
  const head = (id: string, own: string) => place(id)?.text ?? own;
  /** Another of its printed words (`key`) as typed in its settings, else the look's own. */
  const word = (id: string, key: string, own: string) => place(id)?.words?.[key] ?? own;
  /** Whether a piece is hidden on this page. */
  const hidden = (id: string) => !!place(id)?.hidden;
  /** A piece's words in their box (`base`: as its look has it), sized by hand (lib: textBlock). */
  const block = (id: string, text: string, base: Box, o: BlockStyle) => {
    const p = place(id);
    return textBlock(text, { ...base, w: base.w * (p?.bw ?? 1), h: base.h * (p?.bh ?? 1) }, { ...o, fs: o.fs * (p?.fs ?? 1), anchor: p?.align ?? o.anchor, valign: p?.valign ?? o.valign, as: { font: p?.font, bold: p?.bold, italic: p?.italic || undefined } });
  };
  return { wrap, group, page, sizeOf, head, word, hidden, block, place };
};

type Box = { x: number; y: number; w: number; h: number };
/** How a block of words is set: its letter size and line height (times the size), how small it may
 * get to fit (times the size), how its lines line up across and down its box, the rest of each
 * line's attributes (font, weight, fill), how wide a letter is about (times the size) where it
 * can't be measured, and (`as`) the font, weight and slant it's really drawn in where the page's
 * restyling sets them over `attrs`. */
export type BlockStyle = { fs: number; lh?: number; least?: number; anchor?: TextAlign; valign?: TextVAlign; attrs: string; charW?: number; as?: { font?: string; bold?: boolean; italic?: boolean } };

/** Words wrapped to `chars` letters a line (their own line breaks kept). */
export const wrapLines = (text: string, chars: number) => wrapBy(text, chars, w => w.length, 1).map(l => l.text);

type Line = { text: string; words: string[]; end: boolean };
/** Words wrapped to lines no wider than `most` (`width` of a word, `space` between two), their own
 * line breaks kept; `end`: a paragraph's last line. */
const wrapBy = (text: string, most: number, width: (w: string) => number, space: number): Line[] => {
  const out: Line[] = [];
  for (const par of text.split("\n")) {
    let cur: string[] = [], at = 0;
    for (const w of par.split(/\s+/).filter(Boolean)) {
      const ww = width(w);
      if (cur.length && at + space + ww > most) { out.push({ text: cur.join(" "), words: cur, end: false }); cur = [w]; at = ww; }
      else { at += (cur.length ? space : 0) + ww; cur.push(w); }
    }
    out.push({ text: cur.join(" "), words: cur, end: true });
  }
  return out.filter((l, i, all) => l.text || (i > 0 && i < all.length - 1));
};

let pen: CanvasRenderingContext2D | null | undefined;
/** How wide a word is drawn in a block's font, at size 100 (null where it can't be measured: no
 * page, or its font not in yet; the page is drawn again once it is). */
const measurer = (attrs: string, as: BlockStyle["as"]) => {
  if (typeof document === "undefined") return null;
  const family = as?.font ? pieceFont(as.font) : /font-family="([^"]*)"/.exec(attrs)?.[1];
  if (!family) return null;
  const weight = as?.bold !== undefined ? (as.bold ? "700" : "400") : /font-weight="([^"]*)"/.exec(attrs)?.[1] ?? "400";
  const italic = as?.italic ?? /font-style="italic"/.test(attrs);
  const spec = `${italic ? "italic " : ""}${weight} 100px ${family}`;
  try {
    if (document.fonts && !document.fonts.check(spec)) return null;
    pen ??= document.createElement("canvas").getContext("2d");
  } catch { return null; }
  if (!pen) return null;
  const p = pen, known = new Map<string, number>();
  return (w: string) => {
    let v = known.get(w);
    if (v === undefined) { p.font = spec; v = p.measureText(w).width; known.set(w, v); }
    return v;
  };
};

/** A block of words in a box: wrapped to its width (measured in its font where it can be), set
 * smaller (down to `least` of its size) until it fits the box's height, then cut with "…"; its
 * lines left, centered, right or justified, at the box's top, middle or bottom. The box is drawn
 * unseen with it, so the piece is the box's size on the page and its edges can be dragged.
 * `height`: how tall its lines are. */
export const textBlock = (text: string, box: Box, o: BlockStyle) => {
  const lh = o.lh ?? 1.35, cw = o.charW ?? 0.52, least = o.fs * (o.least ?? 0.45);
  const m = measurer(o.attrs, o.as);
  // (widths at size 100: k/100 of it at size k)
  const wordW = m ?? ((w: string) => w.length * cw * 100), spaceW = m ? m(" ") || 28 : cw * 100;
  const linesAt = (fs: number) => wrapBy(text, (box.w * 100) / fs, wordW, spaceW);
  let fs = o.fs, lines = linesAt(fs);
  const tall = (k: number, size: number) => k * size * lh - size * (lh - 1);
  while (lines.length && tall(lines.length, fs) > box.h + 0.5 && fs * 0.93 >= least) { fs *= 0.93; lines = linesAt(fs); }
  const most = Math.max(1, Math.floor((box.h + fs * (lh - 1)) / (fs * lh) + 0.001));
  if (lines.length > most) {
    lines = lines.slice(0, most);
    const t = `${lines[most - 1].text.replace(/[\s.,;:…]+$/, "")}…`;
    lines[most - 1] = { text: t, words: t.split(" "), end: true };
  }
  const al = o.anchor ?? "start", anchor = al === "justify" ? "start" : al;
  const x = anchor === "middle" ? box.x + box.w / 2 : anchor === "end" ? box.x + box.w : box.x;
  // (a box with no height of its own: as tall as its words)
  const height = lines.length ? tall(lines.length, fs) : 0, bh = Number.isFinite(box.h) ? box.h : height;
  const down = Math.max(0, bh - height) * (o.valign === "middle" ? 0.5 : o.valign === "bottom" ? 1 : 0);
  const frame = `<rect data-textbox="1" data-pt="${n(o.fs)}" data-align="${al}" data-valign="${o.valign ?? "top"}" x="${n(box.x)}" y="${n(box.y)}" width="${n(box.w)}" height="${n(bh)}" fill="none"/>`;
  const svg = frame + lines.map((l, i) => {
    const y = `y="${n(box.y + down + fs * 0.9 + i * fs * lh)}"`, tail = `${o.attrs} font-size="${n(fs)}" text-rendering="geometricPrecision"`;
    // (justified: each full line from side to side, the room shared out between its words; set
    // with true widths at any zoom, as they were measured, not to the screen's whole pixels)
    if (al === "justify" && !l.end && l.words.length > 1) {
      if (!m) return `<text x="${n(box.x)}" ${y} textLength="${n(box.w)}" lengthAdjust="spacing" ${tail}>${esc(l.text)}</text>`;
      const k = fs / 100, ink = l.words.reduce((a, w) => a + wordW(w) * k, 0), gap = (box.w - ink) / (l.words.length - 1);
      let at = box.x;
      const spans = l.words.map(w => { const s = `<tspan x="${n(at)}">${esc(w)}</tspan>`; at += wordW(w) * k + gap; return s; });
      return `<text ${y} ${tail}>${spans.join("")}</text>`;
    }
    return `<text${fitAttr(box.w)} x="${n(x)}" ${y}${anchor !== "start" ? ` text-anchor="${anchor}"` : ""} ${tail}>${esc(l.text)}</text>`;
  }).join("");
  return { svg, lines: lines.map(l => l.text), fs, box: { ...box, h: bh }, height };
};

/** A piece sized by `f` about the page point `a` (from its place before). */
export const sizedPlace = (p: PiecePlace | undefined, f: number, a: { x: number; y: number }, W: number, H: number): PiecePlace => {
  const k = p?.scale ?? 1, dx = (p?.dx ?? 0) * W, dy = (p?.dy ?? 0) * H;
  const r = (v: number) => Math.round(v * 10000) / 10000;
  return { ...p, scale: r(Math.max(0.1, Math.min(10, k * f))), dx: r((a.x * (1 - f) + f * dx) / W), dy: r((a.y * (1 - f) + f * dy) / H) };
};

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** What a hole's text fills in: {hole}, {par}, {length}, {course}, {name}. */
export type HoleFacts = { hole: string; par: string; length: string; course: string; name: string };
export const fillIn = (text: string, f: HoleFacts) => text.replace(/\{(hole|par|length|course|name)\}/gi, (_, k: string) => f[k.toLowerCase() as keyof HoleFacts] ?? "");

/** A QR code on a hole's sign or page that opens this course's public page: it says which hole's
 * sign it's on (?from=sign-7), for the course's visitor stats. Any other link stays as typed. */
export const fromSign = (url: string, hole: string) => {
  if (!hole || typeof location === "undefined") return url;
  try {
    const u = new URL(url);
    if (u.origin !== location.origin || u.searchParams.has("from")) return url;
    u.searchParams.set("from", `sign-${hole}`);
    return u.toString();
  } catch { return url; }
};

/** A QR code as squares of a path, `size` across, a quiet margin of light round it. */
export const qrSvg = (url: string, x: number, y: number, size: number) => {
  const q = qrcode(0, "M");
  q.addData(url || " ");
  q.make();
  const c = q.getModuleCount(), cell = size / (c + 2);
  let d = "";
  for (let r = 0; r < c; r++) for (let k = 0; k < c; k++) if (q.isDark(r, k)) d += `M${n(x + (k + 1) * cell)} ${n(y + (r + 1) * cell)}h${n(cell)}v${n(cell)}h${n(-cell)}z`;
  return `<rect x="${n(x)}" y="${n(y)}" width="${n(size)}" height="${n(size)}" fill="#ffffff" data-fill="1"/><path d="${d}" fill="#111111"/>`;
};

/** The extras on a page (text, pictures, sponsors, QR codes) for one hole, each its own piece
 * ("x:ID"). `font`: what their lettering is set in when they have no font of their own (the
 * headings font on signs, pages and the scorecard; the labels font on the course map). */
export const extrasSvg = (extras: PrintExtra[] | undefined, sponsors: Sponsor[] | undefined, holeId: string, facts: HoleFacts, W: number, H: number, font: string, wrap: (id: string, content: string) => string, ink = "#111111") => {
  const onHole = (holes?: string[]) => !holeId || !holes?.length || holes.includes(holeId);
  const out: string[] = [];
  for (const e of (extras ?? []) as Extra[]) {
    // (hidden in Layers: not on the page)
    if (e.hidden || !onHole(e.holes)) continue;
    const X = e.x * W, Y = e.y * H, w = e.w * W;
    let body = "";
    if (e.kind === "text" && (e.wrap || e.bh !== undefined)) {
      // (in a box: wrapped to its width, set smaller to fit its height)
      const size = e.size ?? 24, h = e.bh !== undefined ? e.bh * H : Infinity;
      const b = textBlock(fillIn(e.text ?? "", facts), { x: X, y: Y, w, h }, { fs: size, lh: 1.2, least: 0.25, charW: e.bold ? 0.6 : 0.55, anchor: e.align, valign: e.valign, attrs: `font-family="${pieceFont(e.font || font)}" font-weight="${e.bold ? 700 : 500}"${e.italic ? ` font-style="italic"` : ""} fill="${e.color ?? ink}"` });
      const pad = size * 0.4;
      if (e.fill) body += `<rect x="${n(X - pad)}" y="${n(Y - pad)}" width="${n(w + pad * 2)}" height="${n(b.box.h + pad * 2)}" rx="${n(pad)}" fill="${e.fill}" data-fill="1"/>`;
      body += b.svg;
    } else if (e.kind === "text") {
      const size = e.size ?? 24, lines = fillIn(e.text ?? "", facts).split("\n");
      const ax = e.align === "middle" ? X + w / 2 : e.align === "end" ? X + w : X;
      // (a panel behind it: as wide as its box, or as its longest line when that's wider)
      if (e.fill) {
        const tw = Math.max(w, Math.max(...lines.map(l => l.length)) * size * (e.bold ? 0.6 : 0.55)), pad = size * 0.4;
        const left = e.align === "middle" ? X + w / 2 - tw / 2 : e.align === "end" ? X + w - tw : X;
        body += `<rect x="${n(left - pad)}" y="${n(Y - pad)}" width="${n(tw + pad * 2)}" height="${n(lines.length * size * 1.2 + pad * 2)}" rx="${n(pad)}" fill="${e.fill}" data-fill="1"/>`;
      }
      body += lines.map((l, i) => `<text x="${n(ax)}" y="${n(Y + size * (0.9 + i * 1.2))}" text-anchor="${e.align === "justify" ? "start" : e.align ?? "start"}" font-family="${pieceFont(e.font || font)}" font-weight="${e.bold ? 700 : 500}"${e.italic ? ` font-style="italic"` : ""} font-size="${n(size)}" fill="${e.color ?? ink}">${esc(l)}</text>`).join("");
    } else if (e.kind === "image" && e.src) {
      body = `<image href="${e.src}" x="${n(X)}" y="${n(Y)}" width="${n(w)}" height="${n(w * (e.aspect ?? 1))}" preserveAspectRatio="xMidYMid meet"${e.opacity !== undefined && e.opacity < 1 ? ` opacity="${n(e.opacity)}"` : ""}/>`;
    } else if (e.kind === "sponsor") {
      // (one sponsor, on its own holes: its logo, its line of text, or both)
      const sp = (sponsors ?? []).find(x => x.id === e.sponsorId);
      if (!sp || !onHole(sp.holes)) continue;
      const size = e.size ?? 16, parts: string[] = [];
      let y = Y;
      if (sp.logo) {
        const lh = w * (sp.aspect ?? 0.5);
        parts.push(`<image href="${sp.logo}" x="${n(X)}" y="${n(y)}" width="${n(w)}" height="${n(lh)}" preserveAspectRatio="xMidYMid meet"/>`);
        y += lh + size * 0.35;
      }
      const line = sp.text?.trim() || (sp.logo ? "" : sp.name);
      if (line) parts.push(`<text${fitAttr(w)} x="${n(X + w / 2)}" y="${n(y + size * 0.9)}" text-anchor="middle" font-family="${pieceFont(e.font || font)}" font-weight="700" font-size="${n(size)}" fill="${e.color ?? ink}">${esc(line)}</text>`);
      body = parts.join("");
    } else if (e.kind === "qr") {
      body = qrSvg(fromSign(e.url ?? "", holeId ? facts.hole : ""), X, Y, w);
      if (e.text) body += `<text${fitAttr(w * 1.6)} x="${n(X + w / 2)}" y="${n(Y + w + (e.size ?? 12) * 1.2)}" text-anchor="middle" font-family="${pieceFont(e.font || font)}" font-weight="600" font-size="${n(e.size ?? 12)}" fill="${e.color ?? ink}">${esc(fillIn(e.text, facts))}</text>`;
    } else if (e.kind === "sponsors") {
      // (this hole's sponsors side by side under a small heading: each its logo, its line of text, or both)
      const here = (sponsors ?? []).filter(sp => onHole(sp.holes));
      if (!here.length) continue;
      const size = e.size ?? 14, gap = size * 0.8, cw = (w - gap * (here.length - 1)) / here.length;
      // (its heading as typed on the page; none once it's cleared)
      const head = e.text !== undefined ? fillIn(e.text, facts).trim() : here.length > 1 ? "HOLE SPONSORS" : "HOLE SPONSOR";
      const parts = head ? [`<text${fitAttr(w)} x="${n(X)}" y="${n(Y + size * 0.8)}" font-family="${pieceFont(e.font || font)}" font-weight="700" font-size="${n(size * 0.7)}" letter-spacing="${n(size * 0.12)}" fill="${e.color ?? ink}" fill-opacity="0.7">${esc(head)}</text>`] : [];
      here.forEach((sp, i) => {
        const cx = X + i * (cw + gap), top = Y + (head ? size * 1.4 : 0);
        let y = top;
        if (sp.logo) {
          const lh = Math.min(cw * (sp.aspect ?? 0.5), size * 6);
          parts.push(`<image href="${sp.logo}" x="${n(cx)}" y="${n(y)}" width="${n(cw)}" height="${n(lh)}" preserveAspectRatio="xMidYMid meet"/>`);
          y += lh + size * 0.4;
        }
        const line = sp.text?.trim() || (sp.logo ? "" : sp.name);
        if (line) parts.push(`<text${fitAttr(cw)} x="${n(cx + cw / 2)}" y="${n(y + size * 0.9)}" text-anchor="middle" font-family="${pieceFont(e.font || font)}" font-weight="700" font-size="${n(size)}" fill="${e.color ?? ink}">${esc(line)}</text>`);
      });
      body = parts.join("");
    }
    // (a picture's own opacity is on the picture; anything else's on the whole of it)
    if (body) out.push(wrap(`x:${e.id}`, turned(body, e.rot, e.kind === "image" ? undefined : e.opacity)));
  }
  return out.join("");
};

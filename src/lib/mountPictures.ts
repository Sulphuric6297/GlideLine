// What a raised basket stands on, as small side drawings to pick from (a 6 ft figure for scale).
import type { BasketMount } from "../types";

const W = 300, H = 200, FT = 9, G = 156;
const wood = "#a07c5a", woodDk = "#6f5238", stone = "#9a968c", stoneDk = "#6d6a62";
const back = `<defs><linearGradient id="mk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c3a2a"/><stop offset="1" stop-color="#3f5237"/></linearGradient><linearGradient id="me" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a4a33"/><stop offset="1" stop-color="#3a2f20"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#mk)"/>`;
const ground = (pts: number[][]) => {
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0]} ${p[1]}`).join("");
  return `<path d="${d}L${W} ${H}L0 ${H}Z" fill="url(#me)"/><path d="${d}" fill="none" stroke="#7fa055" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`;
};
const flat = () => ground([[0, G], [W, G]]);
const person = (x: number, y: number) => {
  const h = 6 * FT;
  return `<g fill="#f4f1ea" opacity=".5"><circle cx="${x}" cy="${y - h + 4.5}" r="4.5"/><path d="M${x - 5} ${y - h + 11}h10l1.5 20h-3l-1 ${h - 31}h-2.6l-.9 ${-(h - 33)}l-.9 ${h - 33}h-2.6l-1 ${-(h - 31)}h-3Z"/></g>`;
};
/** A basket standing at y, `up` px higher on a longer pole; `hung`: no pole under it. */
const basket = (x: number, y: number, up = 0, hung = false) => {
  const rim = y - 2.7 * FT - up, top = y - 4.4 * FT - up, tray = rim + 7;
  let s = `<rect x="${x - 1.4}" y="${top}" width="2.8" height="${(hung ? tray : y) - top}" fill="#c9ced2"/>`;
  for (let i = -4; i <= 4; i++) s += `<path d="M${x + i * 2.6} ${top + 4}Q${x + i * 1.6} ${(top + rim) / 2} ${x + i * 0.9} ${rim + 2}" stroke="#dfe3e6" stroke-width=".7" fill="none"/>`;
  s += `<rect x="${x - 12}" y="${top - 1}" width="24" height="5" rx="1.5" fill="#f2c230"/>`;
  s += `<path d="M${x - 12.5} ${rim}h25l-2.5 ${tray - rim}h-20Z" fill="none" stroke="#dfe3e6" stroke-width="1.2"/><path d="M${x - 12.5} ${rim}h25" stroke="#fff" stroke-width="1.8"/>`;
  for (let i = -3; i <= 3; i++) s += `<path d="M${x + i * 3.4} ${rim}l${-i * 0.3} ${tray - rim}" stroke="#dfe3e6" stroke-width=".6"/>`;
  return s;
};

const X = 176;
const DRAW: Record<BasketMount | "ground", () => string> = {
  ground: () => flat() + basket(X, G) + person(112, G),
  pole: () => flat() + basket(X, G, 3.3 * FT) + person(112, G),
  mound: () => { const h = 3.2 * FT; return ground([[0, G], [X - 62, G], [X - 40, G - h * 0.55], [X - 16, G - h], [X + 16, G - h], [X + 40, G - h * 0.55], [X + 62, G], [W, G]]) + basket(X, G - h) + person(86, G); },
  pyramid: () => { let s = flat(); const th = 11; for (let i = 0; i < 3; i++) { const w = 86 - i * 26; s += `<rect x="${X - w / 2}" y="${G - (i + 1) * th}" width="${w}" height="${th}" fill="${i % 2 ? wood : woodDk}"/><rect x="${X - w / 2}" y="${G - (i + 1) * th}" width="${w}" height="2.5" fill="#b89572"/>`; } return s + basket(X, G - 3 * th) + person(92, G); },
  stump: () => { const h = 2.6 * FT; return flat() + `<path d="M${X - 20} ${G}l3 ${-h}h34l3 ${h}Z" fill="${woodDk}"/><ellipse cx="${X}" cy="${G - h}" rx="17" ry="4" fill="#b89572"/><ellipse cx="${X}" cy="${G - h}" rx="9" ry="2" fill="none" stroke="${woodDk}" stroke-width=".8"/>` + basket(X, G - h) + person(106, G); },
  boulder: () => { const h = 3 * FT; return flat() + `<path d="M${X - 36} ${G}l6 -16l14 ${-(h - 18)}l18 -2l16 8l12 ${h - 12}l4 6Z" fill="${stone}"/><path d="M${X - 16} ${G - h + 2}l8 14l-6 ${h - 16}M${X + 2} ${G - h}l10 18" stroke="${stoneDk}" stroke-width="1.2" fill="none"/>` + basket(X, G - h) + person(100, G); },
  platform: () => { const d = G - 3.6 * FT; let s = ground([[0, G - 2], [98, G], [130, G + 9], [W, G + 12]]) + `<path d="M128 ${G + 9}H${W}V${H}H128Z" fill="#2f5f73" opacity=".85"/>`; for (const x of [X - 30, X + 30]) s += `<rect x="${x - 2}" y="${d}" width="4" height="${G + 16 - d}" fill="${woodDk}"/>`; return s + `<rect x="${X - 38}" y="${d}" width="76" height="6" fill="${wood}"/>` + basket(X, d) + person(86, G - 1); },
  hanging: () => { const up = 2.6 * FT, top = G - 4.4 * FT - up, beam = top - 20; let s = flat(); for (const x of [X - 34, X + 34]) s += `<rect x="${x - 2.5}" y="${beam}" width="5" height="${G - beam}" fill="${woodDk}"/>`; return s + `<rect x="${X - 42}" y="${beam - 6}" width="84" height="6" fill="${wood}"/><path d="M${X} ${beam}V${top}" stroke="#dfe3e6" stroke-width="1.2" stroke-dasharray="2.5 2"/>` + basket(X, G, up, true) + person(104, G); }
};

const made = new Map<string, string>();
/** A mount's picture (in the ground: none), as an image address. */
export const mountPicture = (m: BasketMount | null): string => {
  const k = m ?? "ground";
  let url = made.get(k);
  if (!url) made.set(k, (url = `data:image/svg+xml;utf8,${encodeURIComponent(`<svg viewBox="72 55 195 130" xmlns="http://www.w3.org/2000/svg">${back}${DRAW[k]()}</svg>`)}`));
  return url;
};

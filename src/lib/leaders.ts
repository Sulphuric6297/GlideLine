import type { Leader } from "../types";

type P = { x: number; y: number };

/** A leader line's settings with nothing left unsaid: the map's, then a mark's own over them. */
export type LeaderSet = Required<Omit<Leader, "color">> & { color?: string };
export const LEADER_DEFAULT: LeaderSet = { show: true, line: "dotted", shape: "straight", end: "circle", width: 1, opacity: 1 };

const clean = (l?: Leader) => Object.fromEntries(Object.entries(l ?? {}).filter(([, v]) => v !== undefined)) as Leader;
export const leaderOf = (map?: Leader, own?: Leader): LeaderSet => ({ ...LEADER_DEFAULT, ...clean(map), ...clean(own) });
/** Only what differs from the defaults (none: undefined), to keep. */
export const leaderDiff = (l: Leader): Leader | undefined => {
  const o = Object.fromEntries(Object.entries(clean(l)).filter(([k, v]) => LEADER_DEFAULT[k as keyof LeaderSet] !== v)) as Leader;
  return Object.keys(o).length ? o : undefined;
};

/** Things marked by a symbol on one spot (an amenity, a drop zone, a mando): moved off it, a
 * leader line goes back to where it is. A gate (two posts) and a basket stay where they are. */
export const leaderKind = (id: string) => /^(am|dz|mando):/.test(id);

const n = (v: number) => Math.round(v * 100) / 100;

/** A leader line from a mark at `from` (`r` across, or `square`: a sign `r` from its middle to a
 * side) to the spot it marks, `to`; "" when it's on the spot, or the line is off. */
export const leaderSvg = (from: P, to: P, r: number, L: LeaderSet & { color: string; halo: string; square?: boolean }, ts: number) => {
  const dx = to.x - from.x, dy = to.y - from.y, d = Math.hypot(dx, dy);
  if (!L.show || d < r * 1.3 + 3 * ts) return "";
  const w = 0.9 * ts * L.width;
  const gap = (ux: number, uy: number) => (L.square ? r / Math.max(Math.abs(ux), Math.abs(uy), 1e-6) : r) + 1.2 * ts;
  const head = L.end === "arrow" ? Math.max(3.6 * ts, 3.4 * w) : 0;
  let path: string, dir: P;
  // (too close for a line after the gap at the mark and the arrowhead: none)
  const pull = head * 0.85, room = 2 * ts;
  if (d - gap(dx / d, dy / d) - pull < room) return "";
  if (L.shape === "elbow" && Math.abs(dx) > gap(1, 0) + room && Math.abs(dy) > pull + room) {
    // (across from the mark, then straight up or down to the spot, as a map's callout)
    const sx = Math.sign(dx), sy = Math.sign(dy), s = { x: from.x + sx * gap(1, 0), y: from.y };
    dir = { x: 0, y: sy };
    path = `M${n(s.x)} ${n(s.y)}H${n(to.x)}V${n(to.y - sy * head * 0.85)}`;
  } else if (L.shape === "curved") {
    // (bowed a little to one side, the same side every time)
    const c = { x: from.x + dx / 2 - (dy / d) * d * 0.28, y: from.y + dy / 2 + (dx / d) * d * 0.28 };
    const a = { x: c.x - from.x, y: c.y - from.y }, la = Math.hypot(a.x, a.y), ua = { x: a.x / la, y: a.y / la }, g = gap(ua.x, ua.y);
    const b = { x: to.x - c.x, y: to.y - c.y }, lb = Math.hypot(b.x, b.y);
    dir = { x: b.x / lb, y: b.y / lb };
    path = `M${n(from.x + ua.x * g)} ${n(from.y + ua.y * g)}Q${n(c.x)} ${n(c.y)} ${n(to.x - dir.x * head * 0.85)} ${n(to.y - dir.y * head * 0.85)}`;
  } else {
    dir = { x: dx / d, y: dy / d };
    const g = gap(dir.x, dir.y);
    path = `M${n(from.x + dir.x * g)} ${n(from.y + dir.y * g)}L${n(to.x - dir.x * head * 0.85)} ${n(to.y - dir.y * head * 0.85)}`;
  }
  const dash = L.line === "dotted" ? ` stroke-dasharray="0.01 ${n(2.5 * w + 0.6 * ts)}" stroke-linecap="round"` : L.line === "dashed" ? ` stroke-dasharray="${n(3.6 * w + 1.4 * ts)} ${n(2.4 * w + 1.2 * ts)}" stroke-linecap="butt"` : ` stroke-linecap="round"`;
  const halo = 1.3 * ts;
  const line = (stroke: string, sw: number, extra = "") => `<path d="${path}" fill="none" stroke="${stroke}" stroke-width="${n(sw)}" stroke-linejoin="round"${dash}${extra}/>`;
  let end = "";
  if (L.end === "circle") {
    const er = Math.max(1.8 * ts, 1.9 * w);
    end = `<circle cx="${n(to.x)}" cy="${n(to.y)}" r="${n(er)}" fill="${L.color}" stroke="${L.halo}" stroke-width="${n(halo * 0.6)}"/>`;
  } else if (L.end === "arrow") {
    const bx = to.x - dir.x * head, by = to.y - dir.y * head, px = -dir.y * head * 0.55, py = dir.x * head * 0.55;
    end = `<path d="M${n(to.x)} ${n(to.y)}L${n(bx + px)} ${n(by + py)}L${n(bx - px)} ${n(by - py)}Z" fill="${L.color}" stroke="${L.halo}" stroke-width="${n(halo * 0.5)}" stroke-linejoin="round" paint-order="stroke"/>`;
  }
  return `<g${L.opacity < 1 ? ` opacity="${n(L.opacity)}"` : ""}>${line(L.halo, w + halo, ` stroke-opacity="0.85"`)}${line(L.color, w)}${end}</g>`;
};

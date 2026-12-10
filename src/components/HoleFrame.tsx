// How the hole sits in a tee sign's or hole page's picture: what it fits (every tee drawn, or the
// layout's own tee alone), its zoom, slide, orientation and rotation. For every hole, or with Hole N
// only the one; the same on a computer and on a phone. On the page, Slide and zoom slides the map
// by dragging and zooms it with the wheel or - and +, for the hole in view (MapDesigner).

import { useContext } from "react";
import { RotateCcw } from "lucide-react";
import { activeLayout } from "../lib/course";
import { frameOf, framed, signOf } from "../lib/teeSign";
import { changeDoc, useCourse, useEditor } from "../state/course";
import type { CourseDoc, Hole, MapFrame } from "../types";
import { severalTees, teeShowOf } from "./OtherTees";
import { InToolSheet } from "./pageToolState";
import { ChangeScope } from "./PrintPanel";
import { ChipPick, Field, Section, Segmented, Slider } from "./ui";

type T = "sign" | "page";
const allOf = (d: CourseDoc, t: T) => (t === "sign" ? d.style.sign?.frame : d.style.holePage?.frame);
const ownOf = (h: Hole | undefined, t: T) => (t === "sign" ? h?.sign?.frame : h?.page?.frame);
/** Each setting as it starts. */
const START = { fit: "all", zoom: 1, x: 0, y: 0, up: "throw", turn: 0 } as const;
const KEYS = Object.keys(START) as (keyof MapFrame)[];
const valOf = (f: MapFrame | undefined, k: keyof MapFrame) => f?.[k] ?? START[k];
/** A number setting as it is (zoom, slide). */
const num = (f: MapFrame | undefined, k: "zoom" | "x" | "y") => f?.[k] ?? START[k];
const same = (a: unknown, b: unknown) => (typeof a === "number" && typeof b === "number" ? Math.abs(a - b) < 1e-4 : a === b);
/** Its fields as they start left out (none left: unset). */
const clean = (f: MapFrame): MapFrame | undefined => {
  const out = Object.fromEntries(Object.entries(f).filter(([k, v]) => v !== undefined && !same(v, START[k as keyof MapFrame]))) as MapFrame;
  return Object.keys(out).length ? out : undefined;
};
const withFrame = (h: Hole, t: T, f: MapFrame | undefined): Hole => (t === "sign" ? { ...h, sign: { ...h.sign, frame: f } } : { ...h, page: { ...h.page, frame: f } });
const apply = (fn: (d: CourseDoc) => Partial<CourseDoc>, history = true) => (useCourse.getState().readOnly ? useCourse.setState(s => ({ doc: { ...s.doc, ...fn(s.doc) } })) : changeDoc(fn, history));

/** The hole's picture framed again: for every hole (a hole with its own choice of what changes
 * follows it, the rest of its own kept) or for the one hole (what differs from every hole's said
 * outright, so it can also go back to how it starts). A new zoom alone keeps what is in the middle
 * of the picture there (the slide grows with it); another fit, orientation or rotation starts the
 * slide over, as it would no longer be the same place. View only: shown, never saved. */
export const setFrame = (t: T, holeId: string | null, patch: Partial<MapFrame>, history = true) => {
  const p: Partial<MapFrame> = ("fit" in patch || "up" in patch || "turn" in patch) && !("x" in patch) ? { ...patch, x: undefined, y: undefined } : patch;
  const zoomAlone = "zoom" in p && !("x" in p) && !("y" in p);
  /** `f` with `p` over it (a zoom alone: the slide grown with it). */
  const over = (f: MapFrame): MapFrame => {
    const out = { ...f, ...p };
    if (zoomAlone) { const k = num(p, "zoom") / num(f, "zoom"); out.x = num(f, "x") * k; out.y = num(f, "y") * k; }
    return out;
  };
  apply(d => {
    const all = allOf(d, t);
    if (holeId) {
      const h = d.holes.find(x => x.id === holeId);
      const want = over(frameOf(all, ownOf(h, t)));
      const own: MapFrame = {};
      for (const k of KEYS) if (!same(valOf(want, k), valOf(all, k))) (own as Record<string, unknown>)[k] = valOf(want, k);
      return { holes: d.holes.map(x => (x.id === holeId ? withFrame(x, t, Object.keys(own).length ? own : undefined) : x)) };
    }
    const next = clean(over(all ?? {}));
    const holes = d.holes.map(h => {
      const own = ownOf(h, t);
      if (!own) return h;
      // (what changed follows every hole's; a zoom alone grows the hole's own slide with it)
      const left: MapFrame = { ...own };
      for (const k of Object.keys(p) as (keyof MapFrame)[]) if (!(zoomAlone && (k === "x" || k === "y"))) delete left[k];
      if (zoomAlone && (own.x !== undefined || own.y !== undefined)) {
        const k = num(next, "zoom") / num(frameOf(all, own), "zoom");
        if (own.x !== undefined) left.x = own.x * k;
        if (own.y !== undefined) left.y = own.y * k;
      }
      for (const k of KEYS) if (left[k] !== undefined && same(left[k], valOf(next, k))) delete left[k];
      return JSON.stringify(left) === JSON.stringify(own) ? h : withFrame(h, t, Object.keys(left).length ? left : undefined);
    });
    return t === "sign" ? { style: { ...d.style, sign: { ...d.style.sign, frame: next } }, holes } : { style: { ...d.style, holePage: { ...d.style.holePage, frame: next } }, holes };
  }, history);
};
/** Back as it starts: every hole's (the holes' own kept), or the hole's own (as every hole's again). */
const clearFrame = (t: T, holeId: string | null) =>
  apply(d => (holeId ? { holes: d.holes.map(h => (h.id === holeId ? withFrame(h, t, undefined) : h)) } : t === "sign" ? { style: { ...d.style, sign: { ...d.style.sign, frame: undefined } } } : { style: { ...d.style, holePage: { ...d.style.holePage, frame: undefined } } }));

/** The hole picked on the printout in view (Design's hole, else the one picked, else the first). */
export const useFrameHole = () => {
  const doc = useCourse(c => c.doc);
  const designHole = useEditor(e => e.designHole);
  const active = useEditor(e => e.activeHoleId);
  return [designHole, active].find(id => id && doc.holes.some(h => h.id === id)) ?? doc.holes[0]?.id ?? null;
};

const pct = (v: number) => `${Math.round(v * 100)}%`;

export function HoleFrame({ t }: { t: T }) {
  const doc = useCourse(c => c.doc);
  const scope = useEditor(e => e.signScope);
  const holeId = useFrameHole();
  const row = useContext(InToolSheet);
  if (!holeId) return null;
  const forHole = scope === "hole";
  const hole = doc.holes.find(h => h.id === holeId);
  const f = frameOf(allOf(doc, t), ownOf(hole, t));
  const target = forHole ? ownOf(hole, t) : allOf(doc, t);
  const set = (p: Partial<MapFrame>, history = true) => setFrame(t, forHole ? holeId : null, p, history);
  const commit = () => useCourse.getState().commit();
  const layout = activeLayout(doc);
  // (Fit to only where it can matter: other tees drawn besides the layout's own)
  const pg = t === "page" ? { ...doc.style.holePage, ...hole?.page } : null, sg = t === "sign" ? signOf(doc, holeId) : null;
  const shows = teeShowOf(sg ? { otherTees: sg.otherTees, teePads: sg.teePads, teeColors: sg.teeColors } : { otherTees: pg?.otherTees, teePads: pg?.teePads, teeColors: pg?.teeColors });
  const reset = (
    <button className="text-xs text-orange-300 hover:text-orange-200 flex items-center gap-1 disabled:opacity-40" disabled={!target || !framed(target)} data-testid={`${t}-frame-reset`} onClick={() => clearFrame(t, forHole ? holeId : null)}>
      <RotateCcw size={12} /> {forHole ? (t === "sign" ? "As on every sign" : "As on every page") : "Reset"}
    </button>
  );
  return (
    <Section title="Hole picture" testid={`${t}-frame`} right={reset} help="hole-picture">
      {/* (a phone's tool sheet: where changes go, as the panel's top has it on a computer) */}
      {row && <div className="mb-3"><ChangeScope /></div>}
      {severalTees(doc) && shows !== "own" && shows !== "none" && (
        <Field label="Fit to">
          <ChipPick label="What the picture fits" testid={`${t}-frame-fit`} value={f.fit ?? "all"} onChange={v => set({ fit: v })}
            options={[{ value: "all", label: "Every tee drawn" }, { value: "tee", label: layout ? `${layout.name} tee` : "This layout's tee" }]} />
        </Field>
      )}
      <div data-testid={`${t}-frame-zoom`}>
        <Slider label="Zoom" min={-1} max={2} step={0.05} value={Math.log2(f.zoom ?? 1)} format={v => pct(2 ** v)} onChange={v => set({ zoom: Math.abs(v) < 0.025 ? 1 : 2 ** v }, false)} onDone={commit} />
      </div>
      <div data-testid={`${t}-frame-slide`}>
        <Slider label="Slide across" min={-1} max={1} step={0.01} value={f.x ?? 0} format={pct} onChange={v => set({ x: v }, false)} onDone={commit} />
        <Slider label="Slide up or down" min={-1} max={1} step={0.01} value={f.y ?? 0} format={pct} onChange={v => set({ y: v }, false)} onDone={commit} />
      </div>
      <Field label="Orientation">
        <Segmented label="Orientation" value={f.up ?? "throw"} onChange={v => set({ up: v })} options={[{ value: "throw", label: "Throw up" }, { value: "north", label: "North up" }]} />
      </Field>
      <div data-testid={`${t}-frame-turn`}>
        <Slider label="Rotate" min={-180} max={180} step={1} value={f.turn ?? 0} format={v => `${Math.round(v)}°`} onChange={v => set({ turn: v }, false)} onDone={commit} />
      </div>
    </Section>
  );
}

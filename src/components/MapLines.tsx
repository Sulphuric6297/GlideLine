// The course map's throw lines, in the Lines tool: how they're drawn (Painted, Trail or Classic),
// each tee color's own line (color, line, width, opacity, outline, shadow, arrowhead, its distance, shown or
// hidden), and where another tee's line meets the main one. A computer's side panel and a phone's
// Lines tool show the same parts.
import { useState } from "react";
import { ChevronRight, Eye, EyeOff, RotateCcw } from "lucide-react";
import { TEE_LEVELS, TEE_ORDER } from "../constants";
import { holeNumber, mapLayoutOf } from "../lib/course";
import { EARTH, LINE_CREAM, lineLookOf, lineStyleOf, mainLevelOf } from "../lib/mapSvg";
import { changeDoc, useCourse } from "../state/course";
import type { CourseDoc, CourseItem, LineStyle, MapStyle, TeeItem, TeeLevel } from "../types";
import { ColorInput } from "./ColorSwatches";
import { setStyle, StyleSlider, type OnStyle } from "./DesignPanel";
import { Thumbs } from "./MapLookPanel";
import { Field, Segmented, Slider, Toggle, useKeepInPlace } from "./ui";

const LOOKS = [
  { id: "painted", label: "Painted", hint: "Earthy colors, soft shadows" },
  { id: "trail", label: "Trail", hint: "Painted, other tees' lines in dashes" },
  { id: "classic", label: "Classic", hint: "Pure colors, dark outlines" }
] as const;
const DASH_LABEL = { solid: "Solid", dashed: "Dashed", dotted: "Dotted" } as const;
const commit = () => useCourse.getState().commit();

/** The holes where a tee color's tee leaves its line off ("1, 2, 4–10"), in order. */
const offHoles = (doc: CourseDoc, level: TeeLevel) => {
  const ns = [...new Set(doc.items.filter((i): i is TeeItem => i.type === "tee" && i.level === level && !!i.noLine).map(t => holeNumber(doc, t.holeId)))].sort((a, b) => a - b);
  const runs: string[] = [];
  for (let i = 0; i < ns.length; i++) {
    let j = i;
    while (j + 1 < ns.length && ns[j + 1] === ns[j] + 1) j++;
    runs.push(j - i >= 2 ? `${ns[i]}–${ns[j]}` : j > i ? `${ns[i]}, ${ns[j]}` : `${ns[i]}`);
    i = j;
  }
  return { count: ns.length, list: runs.join(", ") };
};
/** Every tee of a color draws its line again, on every hole (one undo step). */
const showOnEveryHole = (level: TeeLevel) =>
  changeDoc(d => ({ items: d.items.map(i => (i.type === "tee" && i.level === level && i.noLine ? ({ ...i, noLine: undefined } as CourseItem) : i)) }));
/** The holes with a tee of this color, in order, and whether its line is drawn there. */
const holesOf = (doc: CourseDoc, level: TeeLevel) => {
  const by = new Map<string, { n: number; on: boolean }>();
  for (const t of doc.items) if (t.type === "tee" && t.level === level) {
    const h = by.get(t.holeId), on = !t.noLine;
    by.set(t.holeId, { n: holeNumber(doc, t.holeId), on: (h?.on ?? false) || on });
  }
  return [...by].map(([id, h]) => ({ id, ...h })).sort((a, b) => a.n - b.n);
};
/** One hole's tee of this color draws its line, or leaves it off (one undo step). */
const setHoleLine = (level: TeeLevel, holeId: string, on: boolean) =>
  changeDoc(d => ({ items: d.items.map(i => (i.type === "tee" && i.level === level && i.holeId === holeId ? ({ ...i, noLine: on ? undefined : true } as CourseItem) : i)) }));


/** The line drawn small, as the map draws it, on a patch of woods. */
export function LineSample({ s, level, main, multi }: { s: MapStyle; level: TeeLevel; main: boolean; multi: boolean }) {
  const ls = lineStyleOf(s, level, main, multi), d = "M5 22 C11 9 19 20 24 6";
  const dash = ls.dash === "dashed" ? "4.2 2.6" : ls.dash === "dotted" ? "0 4" : undefined;
  const w = 2.6 * ls.width * (s.lineWeight ?? 1);
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" className="rounded-[8px] ring-1 ring-white/10 shrink-0" aria-hidden>
      <rect width="28" height="28" fill="#33502a" />
      <g opacity={ls.hidden ? 0.25 : ls.opacity} fill="none" strokeLinecap="round" strokeLinejoin="round">
        {ls.outline === "soft" && !main && <path d={d} stroke={LINE_CREAM} strokeOpacity={0.38} strokeWidth={w + 3} />}
        {ls.outline === "soft" && <path d={d} stroke="#2e2416" strokeOpacity={0.7} strokeWidth={w + 1} strokeDasharray={dash} />}
        {ls.outline === "dark" && <path d={d} stroke="rgba(0,0,0,.6)" strokeWidth={w + 2} strokeDasharray={dash} />}
        <path d={d} stroke={ls.color} strokeWidth={w} strokeDasharray={dash} />
      </g>
    </svg>
  );
}

/** `s` and `set`: a tee sign's or hole page's own lines (unset: the course map's); `main`: the
 * layout whose line is the main one (unset: the map's Main layout). */
export function MapLines({ s: given, set: setGiven, main }: { s?: MapStyle; set?: OnStyle; main?: TeeLevel } = {}) {
  const doc = useCourse(c => c.doc);
  const s = given ?? doc.style, set: OnStyle = setGiven ?? setStyle;
  /** A tee color's own line changed (`history` false: on its way, one undo step at `commit`). */
  const setLine = (level: TeeLevel, patch: Partial<LineStyle>, history = true) => {
    const own = Object.fromEntries(Object.entries({ ...s.lineStyles?.[level], ...patch }).filter(([, v]) => v !== undefined)) as LineStyle;
    const all = { ...s.lineStyles, [level]: own };
    if (!Object.keys(own).length) delete all[level];
    set({ lineStyles: Object.keys(all).length ? all : undefined }, history);
  };
  const keep = useKeepInPlace();
  const [open, setOpen] = useState<TeeLevel | null>(null);
  // (the tee colors the course has, back tees first)
  const levels = TEE_ORDER.filter(l => doc.items.some(i => i.type === "tee" && i.level === l));
  if (!s.throwLines || !levels.length) return null;
  // (the main line's color: the map layout's, else the nearest there is, as each hole picks it)
  const mainLevel = mainLevelOf(levels, main ?? mapLayoutOf(doc).tee);
  const look = lineLookOf(s), base = import.meta.env.BASE_URL;
  // (more than one layout: each one's line in its own tee color, the main one too)
  const multi = doc.layouts.length > 1;
  const nameOf = (l: TeeLevel) => doc.layouts.find(x => x.tee === l)?.name ?? `${TEE_LEVELS[l].label} tees`;
  // (the colors a line can take: the look's cream and white, the tee colors, earthy and pure)
  const palette = [{ title: "Line colors", list: [{ name: "Cream", color: LINE_CREAM }, { name: "White", color: "#ffffff" }, ...TEE_ORDER.map(l => ({ name: TEE_LEVELS[l].label, color: EARTH[l] })), ...TEE_ORDER.filter(l => l !== "white").map(l => ({ name: `${TEE_LEVELS[l].label}, bright`, color: TEE_LEVELS[l].color }))] }];
  return (
    <div className="mt-3" data-testid="map-lines">
      <div className="text-xs touch:text-[13px] text-zinc-400 mb-1.5">Line look</div>
      <Thumbs label="Line look" testid="line-look" cols={3} items={LOOKS.map(l => ({ id: l.id, label: l.label, img: `${base}parts/lines-${l.id}.jpg`, on: look === l.id, pick: () => set({ lineLook: l.id === "classic" ? undefined : l.id }) }))} />
      {levels.length > 1 && (
        <Field label="Other tees' lines">
          <Segmented label="Other tees' lines" value={s.linesMeet ?? "join"} onChange={v => set({ linesMeet: v === "alongside" ? "alongside" : undefined })}
            options={[{ value: "join", label: "Join the main line", title: "Each stops where it meets the main line" }, { value: "alongside", label: "Run beside it", title: "Each keeps to its own lane beside the main line, with its own arrowhead" }]} />
        </Field>
      )}
      {/* (every line at once: where it stops and how its bends are drawn, then its weight and its arrowhead) */}
      <div data-testid="lines-all">
        {look !== "classic" && (
          <>
            <Field label="Lines end">
              <Segmented label="Lines end" value={s.lineEnd ?? "circle"} onChange={v => set({ lineEnd: v === "basket" ? "basket" : undefined })}
                options={[{ value: "circle", label: "At the putting circle", title: "Every line stops at the basket's circle, aimed at the basket" }, { value: "basket", label: "At the basket", title: "Every line runs on to the basket" }]} />
            </Field>
            <Field label="Bends">
              <Segmented label="Line bends" value={s.lineBends ?? "swept"} onChange={v => set({ lineBends: v === "plotted" ? "plotted" : undefined })}
                options={[{ value: "swept", label: "Smoothed", title: "Bends drawn wide, as a disc flies them, staying on the fairway" }, { value: "plotted", label: "As plotted", title: "Through each bend exactly where it was put" }]} />
            </Field>
          </>
        )}
        <StyleSlider onStyle={set} k="lineWeight" label="Line weight" min={0.6} max={1.8} step={0.05} value={s.lineWeight ?? 1} format={v => `${Math.round(v * 100)}%`} live />
        <Field label="Arrowheads">
          <Segmented label="Arrowheads" value={s.arrowLook ?? (look === "classic" ? "triangle" : "leaf")} onChange={v => set({ arrowLook: v === (look === "classic" ? "triangle" : "leaf") ? undefined : v })}
            options={[{ value: "leaf", label: "Leaf", title: "A painted head, shaped like a leaf" }, { value: "triangle", label: "Triangle", title: "A plain filled head" }, { value: "open", label: "Open", title: "Two strokes from the tip" }, { value: "none", label: "None", title: "No arrowheads: each line ends plain" }]} />
        </Field>
        {s.arrowLook !== "none" && <StyleSlider onStyle={set} k="arrowSize" label="Arrowhead size" min={0.5} max={2} step={0.05} value={s.arrowSize ?? 1} format={v => `${Math.round(v * 100)}%`} live />}
      </div>
      <div className="text-xs touch:text-[13px] text-zinc-400 mb-1.5">Each tee's line</div>
      <div className="rounded-[16px] bg-white/[0.06] overflow-hidden mb-3">
        {levels.map(l => {
          const main = l === mainLevel, ls = lineStyleOf(s, l, main, multi), own = s.lineStyles?.[l];
          const isOpen = open === l, changed = !!own && Object.keys(own).length > 0, off = offHoles(doc, l);
          const look0 = lineStyleOf({ ...s, lineStyles: undefined }, l, main, multi);
          const set = (patch: Partial<LineStyle>, history = true) => setLine(l, Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, v === look0[k as keyof LineStyle] ? undefined : v])), history);
          return (
            <div key={l} className="relative before:absolute before:left-[52px] before:right-0 before:top-0 before:h-px before:bg-white/[0.07] first:before:hidden" data-testid={`line-${l}`}>
              <div className="flex items-center hover:bg-white/[0.04]">
                <button className="flex-1 min-w-0 flex items-center gap-2.5 pl-3 py-2.5 text-left" aria-expanded={isOpen} onClick={e => { keep(e.currentTarget); setOpen(isOpen ? null : l); }} data-testid={`line-open-${l}`}>
                  <LineSample s={s} level={l} main={main} multi={multi} />
                  <span className="min-w-0 flex flex-col">
                    <span className="text-[13.5px] font-medium text-zinc-100 truncate">{nameOf(l)}</span>
                    {/* (its tees that leave their line off a hole) */}
                    {off.count > 0 && <span className="text-[12px] text-orange-300/90 truncate" data-testid={`line-off-${l}`}>Off on {off.count === 1 ? "1 hole" : `${off.count} holes`}</span>}
                  </span>
                  {changed && <span className="w-1.5 h-1.5 rounded-full bg-orange-400 shrink-0" role="img" aria-label="Changed" title="Changed" />}
                  <span className="ml-auto text-[12.5px] text-zinc-400 shrink-0">{main ? "Main" : ls.hidden ? "Hidden" : DASH_LABEL[ls.dash]}</span>
                </button>
                {/* (the main line always shows: its layout is the map's) */}
                {main ? <span className="w-9" /> : (
                  <button className="w-9 h-9 touch:w-11 touch:h-11 grid place-items-center text-zinc-300 hover:text-zinc-50" aria-label={ls.hidden ? `Show the ${nameOf(l)} line` : `Hide the ${nameOf(l)} line`} title={ls.hidden ? "Show its line" : "Hide its line"}
                    aria-pressed={ls.hidden} onClick={() => set({ hidden: !ls.hidden })} data-testid={`line-eye-${l}`}>
                    {ls.hidden ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                )}
                <button className="pr-3 pl-1 py-2.5 touch:min-h-[44px]" aria-label={`${isOpen ? "Close" : "Open"} the ${nameOf(l)} line's settings`} aria-expanded={isOpen} onClick={e => { keep(e.currentTarget); setOpen(isOpen ? null : l); }}>
                  <ChevronRight size={15} className={`text-zinc-500 transition-transform ${isOpen ? "rotate-90" : ""}`} />
                </button>
              </div>
              {isOpen && (
                <div className="px-3 pb-3.5 pt-0.5" data-testid={`line-settings-${l}`}>
                  {/* (its line hole by hole: each hole's number, lit where its line is drawn) */}
                  <div className="mb-3" role="group" aria-label="Line on holes" data-testid={`line-holes-${l}`}>
                    <div className="flex items-center mb-1.5">
                      <span className="text-xs touch:text-[13px] text-zinc-400">Line on holes</span>
                      {off.count > 0 && (
                        <button className="ml-auto text-xs touch:text-[13px] text-orange-300 hover:text-orange-200 flex items-center gap-1 touch:py-1.5" onClick={() => showOnEveryHole(l)} data-testid={`line-show-all-${l}`}>
                          <Eye size={12} /> Show on every hole
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-6 gap-1.5">
                      {holesOf(doc, l).map(h => (
                        <button key={h.id} aria-pressed={h.on} title={h.on ? `Hole ${h.n}: leave its line off` : `Hole ${h.n}: draw its line`}
                          className={`relative h-8 touch:h-11 rounded-[9px] text-[13px] font-semibold tabular-nums transition-colors ${h.on ? "bg-white/[0.13] text-zinc-50 hover:bg-white/[0.18]" : "text-zinc-500 ring-1 ring-inset ring-white/[0.09] hover:text-zinc-300 hover:bg-white/[0.04]"}`}
                          onClick={() => setHoleLine(l, h.id, !h.on)} data-testid={`line-hole-${l}-${h.n}`}>
                          {h.n}
                          {h.on && <span className="absolute left-1/2 -translate-x-1/2 bottom-[5px] touch:bottom-[7px] h-[2.5px] w-3.5 rounded-full" style={{ background: ls.color }} />}
                        </button>
                      ))}
                    </div>
                  </div>
                  <ColorInput label="Color" value={own?.color} onChange={(v, live) => set({ color: v }, !live)} onDone={commit} palettes={palette}
                    natural={{ on: () => setLine(l, { color: undefined }), style: { background: look0.color }, label: "As the look" }} testid="line-color" />
                  <Field label="Line">
                    <Segmented label="Line" value={ls.dash} onChange={v => set({ dash: v })} options={(["solid", "dashed", "dotted"] as const).map(v => ({ value: v, label: DASH_LABEL[v] }))} />
                  </Field>
                  <div className="grid grid-cols-2 gap-x-4">
                    <Slider label="Width" min={0.5} max={2} step={0.05} value={ls.width} format={v => `${Math.round(v * 100)}%`} onChange={v => set({ width: v }, false)} onDone={commit} />
                    <Slider label="Opacity" min={0.1} max={1} step={0.05} value={ls.opacity} format={v => `${Math.round(v * 100)}%`} onChange={v => set({ opacity: v }, false)} onDone={commit} />
                  </div>
                  <Field label="Outline">
                    <Segmented label="Outline" value={ls.outline} onChange={v => set({ outline: v })} options={[{ value: "soft", label: "Soft", title: "A warm edge and a soft light round it" }, { value: "dark", label: "Dark", title: "A dark outline, as Classic has" }, { value: "none", label: "None" }]} />
                  </Field>
                  <Toggle label="Shadow" checked={ls.shadow} onChange={v => set({ shadow: v })} />
                  {s.arrowLook !== "none" && <Toggle label="Arrowhead" checked={ls.arrow} onChange={v => set({ arrow: v })} hint={main ? undefined : "Where its line reaches the basket by itself"} />}
                  {/* (the main line's length is Distances, above; another's shows where Distances is on) */}
                  {!main && <Toggle label="Distance" checked={ls.distance} onChange={v => set({ distance: v })} hint={s.distances ? undefined : "Shows with Distances on"} />}
                  {changed && <button className="mt-2 text-xs text-orange-300 hover:text-orange-200 flex items-center gap-1 touch:py-2.5" onClick={() => setLine(l, { color: undefined, dash: undefined, width: undefined, opacity: undefined, outline: undefined, shadow: undefined, arrow: undefined, distance: undefined, hidden: undefined })} title="The line look's own again" data-testid="line-reset"><RotateCcw size={12} /> Reset</button>}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

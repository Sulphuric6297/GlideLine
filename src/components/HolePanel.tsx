// One hole of the course map, picked on the page: its own settings over the map's (each tee
// color's line on or off and drawn its own way there, where its lines end and how they bend, its
// number, distance, putting circle and other tees), and ways on to the hole elsewhere, stepping
// hole to hole. A computer's side panel shows it in place of the map's settings; a phone docks a
// short bar at the bottom, More opening the rest.
import { ChevronDown, ChevronLeft, ChevronRight, FileText, PenLine, RotateCcw, Signpost, X, Focus } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { TEE_LEVELS, TEE_ORDER } from "../constants";
import { holeNumber, mapLayoutOf, teeFor } from "../lib/course";
import { holeStats } from "../lib/holeStats";
import { EARTH, LINE_CREAM, holeStyleOf, lineLookOf, lineStyleOf, mainLevelOf } from "../lib/mapSvg";
import { fmtDist } from "../lib/units";
import { changeDoc, useCourse, useEditor } from "../state/course";
import type { CourseDoc, CourseItem, HoleMapStyle, LineStyle, TeeItem, TeeLevel } from "../types";
import { ColorInput } from "./ColorSwatches";
import { setStyle } from "./DesignPanel";
import { LineSample } from "./MapLines";
import { patchLabel } from "./PageEditor";
import { Field, HelpLink, Segmented, Slider, Toggle } from "./ui";

const DASH_LABEL = { solid: "Solid", dashed: "Dashed", dotted: "Dotted" } as const;
const commit = () => useCourse.getState().commit();
/** The holes in order of their numbers. */
const inOrder = (doc: CourseDoc) => [...doc.holes].sort((a, b) => holeNumber(doc, a.id) - holeNumber(doc, b.id));
/** The hole before or after (`d`), round the course. */
export const stepHole = (doc: CourseDoc, holeId: string, d: number) => {
  const hs = inOrder(doc), i = hs.findIndex(h => h.id === holeId);
  const next = hs[(i + d + hs.length) % hs.length];
  if (next) useEditor.getState().set({ designSel: `hole:${next.id}` });
};
const setLine = (holeId: string, level: TeeLevel, on: boolean) =>
  changeDoc(d => ({ items: d.items.map(i => (i.type === "tee" && i.holeId === holeId && i.level === level ? ({ ...i, noLine: on ? undefined : true } as CourseItem) : i)) }));
/** A hole's own settings changed (undefined: the map's again); none left, none kept. */
const setOwn = (holeId: string, patch: Partial<HoleMapStyle>, history = true) => {
  const s = useCourse.getState().doc.style, was = s.holeStyles?.[holeId] ?? {};
  const own = Object.fromEntries(Object.entries({ ...was, ...patch }).filter(([, v]) => v !== undefined && !(typeof v === "object" && !Object.keys(v).length))) as HoleMapStyle;
  const all = { ...s.holeStyles, [holeId]: own };
  if (!Object.keys(own).length) delete all[holeId];
  setStyle({ holeStyles: Object.keys(all).length ? all : undefined }, history);
};
/** The hole as the map has it everywhere: every line drawn the map's way, its labels where they go. */
const resetHole = (holeId: string) => {
  changeDoc(d => {
    const own = { ...d.style.holeStyles }, at = { ...d.style.labelAt };
    delete own[holeId]; delete at[`num:${holeId}`]; delete at[`dist:${holeId}`];
    return {
      items: d.items.map(i => (i.type === "tee" && i.holeId === holeId && i.noLine ? ({ ...i, noLine: undefined } as CourseItem) : i)),
      style: { ...d.style, holeStyles: Object.keys(own).length ? own : undefined, labelAt: Object.keys(at).length ? at : undefined }
    };
  });
};

/** A setting's name, a dot where the hole has its own, and Reset to put the map's back. */
function Own({ label, edited, onReset, children, help }: { label: string; edited: boolean; onReset: () => void; children: ReactNode; help?: string }) {
  return (
    <div className="mb-3" role="group" aria-label={label}>
      <div className="flex items-center gap-1.5 text-xs touch:text-[13px] text-zinc-400 mb-1">
        {label}
        {help && <HelpLink topic={help} label={label} />}
        {edited && <span className="w-1.5 h-1.5 rounded-full bg-orange-400" role="img" aria-label="Edited" title="This hole's own" />}
        {edited && <button className="ml-auto text-xs text-orange-300 hover:text-orange-200 flex items-center gap-1 touch:py-1" onClick={onReset} title="As the rest of the map"><RotateCcw size={11} /> Reset</button>}
      </div>
      {children}
    </div>
  );
}
/** A setting of all the hole's lines, as a row at the foot of their list. */
function LinesRow({ label, edited, onReset, children }: { label: string; edited: boolean; onReset: () => void; children: ReactNode }) {
  return (
    <div className="relative px-3 pt-2.5 pb-3 before:absolute before:left-3 before:right-0 before:top-0 before:h-px before:bg-white/[0.07]" role="group" aria-label={label}>
      <div className="flex items-center gap-1.5 text-[13px] text-zinc-300 mb-1.5">
        {label}
        {edited && <span className="w-1.5 h-1.5 rounded-full bg-orange-400" role="img" aria-label="Edited" title="This hole's own" />}
        {edited && <button className="ml-auto text-xs text-orange-300 hover:text-orange-200 flex items-center gap-1 touch:py-1" onClick={onReset} title="As the rest of the map"><RotateCcw size={11} /> Reset</button>}
      </div>
      {children}
    </div>
  );
}
/** A switch in a row of the list. */
const SwitchRow = ({ label, on, edited, onChange, testid, flush }: { label: string; on: boolean; edited: boolean; onChange: (v: boolean) => void; testid?: string; flush?: boolean }) => (
  <label className={`relative flex items-center gap-2.5 ${flush ? "py-2 touch:py-2.5" : "px-3 py-2.5 touch:py-3 hover:bg-white/[0.04] before:absolute before:left-3 before:right-0 before:top-0 before:h-px before:bg-white/[0.07] first:before:hidden"} cursor-pointer`} data-testid={testid}>
    <span className="text-[13.5px] text-zinc-100">{label}</span>
    {edited && <span className="w-1.5 h-1.5 rounded-full bg-orange-400 shrink-0" role="img" aria-label="Edited" />}
    <input type="checkbox" className="switch ml-auto" checked={on} onChange={e => onChange(e.target.checked)} aria-label={label} />
  </label>
);

export function HolePanel({ holeId, bar = false }: { holeId: string; bar?: boolean }) {
  const doc = useCourse(c => c.doc);
  const s = doc.style, n = holeNumber(doc, holeId), hole = doc.holes.find(h => h.id === holeId);
  const own = s.holeStyles?.[holeId] ?? {}, eff = holeStyleOf(s, holeId), look = lineLookOf(s);
  const tees = doc.items.filter((i): i is TeeItem => i.type === "tee" && i.holeId === holeId);
  const allLevels = TEE_ORDER.filter(l => doc.items.some(i => i.type === "tee" && i.level === l));
  const mainLevel = mainLevelOf(allLevels, mapLayoutOf(doc).tee), multi = doc.layouts.length > 1;
  // (the tees the course map draws on this hole, as the poster leaves them out: its played tee,
  // and the others as the hole's Other tees, else the map's, say; a tee not drawn isn't listed)
  const played = teeFor(doc, holeId, mapLayoutOf(doc).tee)?.level;
  const drawn = (l: TeeLevel) => l === played || (own.otherTees ? own.otherTees !== "hidden" : s.teePads !== false && s.teeColors?.length ? s.teeColors.includes(l) : s.otherTees !== "hidden");
  const levels = TEE_ORDER.filter(l => tees.some(t => t.level === l) && drawn(l));
  const nameOf = (l: TeeLevel) => doc.layouts.find(x => x.tee === l)?.name ?? `${TEE_LEVELS[l].label} tees`;
  const num = s.labelAt?.[`num:${holeId}`], dist = s.labelAt?.[`dist:${holeId}`];
  const edited = tees.some(t => t.noLine) || !!num || !!dist || Object.keys(own).length > 0;
  const [open, setOpen] = useState<TeeLevel | null>(null);
  const [more, setMore] = useState(false);
  const ed = useEditor.getState();
  const leave = () => ed.set({ designSel: null });
  // (a line opened: the hole's glow eased off on the map, so the line's own look shows)
  const lineOpen = open !== null && tees.some(t => t.level === open && !t.noLine);
  useEffect(() => { useEditor.getState().set({ holeLineOpen: lineOpen }); }, [lineOpen]);
  useEffect(() => () => useEditor.getState().set({ holeLineOpen: false }), []);
  const zoomIn = () => window.dispatchEvent(new CustomEvent("dg-zoom-hole", { detail: holeId }));
  // (a phone: the tap that picked the hole doesn't also press what the bar puts under the finger)
  const [armed, setArmed] = useState(!bar);
  useEffect(() => { if (!bar) return; const t = setTimeout(() => setArmed(true), 450); return () => clearTimeout(t); }, [bar]);
  if (!hole) return null;
  const st = holeStats(doc, hole, mapLayoutOf(doc));
  const facts = st.complete ? `Par ${st.par} · ${fmtDist(st.length, doc.units)}` : "";
  const palette = [{ title: "Line colors", list: [{ name: "Cream", color: LINE_CREAM }, { name: "White", color: "#ffffff" }, ...TEE_ORDER.map(l => ({ name: TEE_LEVELS[l].label, color: EARTH[l] })), ...TEE_ORDER.filter(l => l !== "white").map(l => ({ name: `${TEE_LEVELS[l].label}, bright`, color: TEE_LEVELS[l].color }))] }];

  const stepper = (
    <div className="flex items-center gap-1 min-w-0" data-testid="hole-stepper">
      <button className="w-9 h-9 touch:w-11 touch:h-11 shrink-0 grid place-items-center rounded-full text-zinc-300 hover:text-zinc-50 hover:bg-white/10" aria-label="The hole before" title="The hole before ( [ )" onClick={() => stepHole(doc, holeId, -1)}><ChevronLeft size={18} /></button>
      <div className="min-w-0 text-center px-1">
        <div className="text-[15px] font-semibold text-zinc-50 leading-tight whitespace-nowrap">Hole {n}</div>
        {facts && <div className="text-[11.5px] text-zinc-400 truncate tabular-nums" data-testid="hole-facts">{facts}</div>}
      </div>
      <button className="w-9 h-9 touch:w-11 touch:h-11 shrink-0 grid place-items-center rounded-full text-zinc-300 hover:text-zinc-50 hover:bg-white/10" aria-label="The hole after" title="The hole after ( ] )" onClick={() => stepHole(doc, holeId, 1)}><ChevronRight size={18} /></button>
    </div>
  );
  const zoomButton = (
    <button className="h-9 touch:h-11 px-3 shrink-0 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-[12.5px] font-medium text-zinc-100 flex items-center gap-1.5" onClick={zoomIn} title={`Zoom in on hole ${n}`} data-testid="hole-zoom">
      <Focus size={15} /> Zoom to hole
    </button>
  );

  // Each tee color's line on this hole: on or off, and opened, drawn its own way here
  const lines = (
    <div className="rounded-[16px] bg-white/[0.06] overflow-hidden">
      {levels.map(l => {
        const on = tees.filter(t => t.level === l).some(t => !t.noLine), main = l === mainLevel;
        const mine = own.lineStyles?.[l], changed = !!mine && Object.keys(mine).length > 0, isOpen = open === l && on;
        const ls = lineStyleOf(eff, l, main, multi), mapLs = lineStyleOf(s, l, main, multi);
        // (this hole's own for the color: what differs from the map's line, nothing else)
        const set = (patch: Partial<LineStyle>, history = true) => {
          const next = Object.fromEntries(Object.entries({ ...mine, ...patch }).filter(([k, v]) => v !== undefined && v !== mapLs[k as keyof LineStyle])) as LineStyle;
          const all = { ...own.lineStyles, [l]: next };
          if (!Object.keys(next).length) delete all[l];
          setOwn(holeId, { lineStyles: Object.keys(all).length ? all : undefined }, history);
        };
        return (
          <div key={l} className="relative before:absolute before:left-[52px] before:right-0 before:top-0 before:h-px before:bg-white/[0.07] first:before:hidden" data-testid={`hole-line-${l}`}>
            <div className="flex items-center gap-2.5 pl-3 pr-3 py-2 touch:py-2.5 hover:bg-white/[0.04]">
              <button className="flex-1 min-w-0 flex items-center gap-2.5 text-left disabled:cursor-default" disabled={!on} aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : l)} aria-label={`${nameOf(l)}: its line on hole ${n}`} data-testid={`hole-line-open-${l}`}>
                <LineSample s={eff} level={l} main={main} multi={multi} />
                <span className="text-[13.5px] font-medium text-zinc-100 truncate">{nameOf(l)}</span>
                {(!on || changed) && <span className="w-1.5 h-1.5 rounded-full bg-orange-400 shrink-0" role="img" aria-label="Edited" title={!on ? "Off on this hole" : "Drawn its own way on this hole"} />}
                {on && <ChevronDown size={14} className={`text-zinc-500 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} />}
              </button>
              <input type="checkbox" className="switch shrink-0" checked={on} onChange={e => setLine(holeId, l, e.target.checked)} aria-label={`${nameOf(l)} line on hole ${n}`} />
            </div>
            {isOpen && (
              <div className="mx-2 mb-2 rounded-[12px] bg-black/20 px-3 pb-3 pt-2.5" data-testid={`hole-line-settings-${l}`}>
                <ColorInput label="Color" value={mine?.color} onChange={(v, live) => set({ color: v }, !live)} onDone={commit} palettes={palette}
                  natural={{ on: () => set({ color: undefined }), style: { background: mapLs.color }, label: "As the map" }} testid="hole-line-color" />
                <Field label="Line">
                  <Segmented label="Line" value={ls.dash} onChange={v => set({ dash: v })} options={(["solid", "dashed", "dotted"] as const).map(v => ({ value: v, label: DASH_LABEL[v] }))} />
                </Field>
                <Slider label="Width" min={0.5} max={2} step={0.05} value={ls.width} format={v => `${Math.round(v * 100)}%`} onChange={v => set({ width: v }, false)} onDone={commit} />
                {s.arrowLook !== "none" && <Toggle label="Arrowhead" checked={ls.arrow} onChange={v => set({ arrow: v })} />}
                {!main && s.distances && <Toggle label="Distance" checked={ls.distance} onChange={v => set({ distance: v })} />}
                {changed && <button className="mt-2 text-xs text-orange-300 hover:text-orange-200 flex items-center gap-1 touch:py-2.5" onClick={() => set({ color: undefined, dash: undefined, width: undefined, arrow: undefined, distance: undefined })} title="As the rest of the map" data-testid="hole-line-reset"><RotateCcw size={12} /> Reset</button>}
              </div>
            )}
          </div>
        );
      })}
      {look !== "classic" && (!bar || more) && (
        <>
          <LinesRow label="Lines end" edited={own.lineEnd !== undefined} onReset={() => setOwn(holeId, { lineEnd: undefined })}>
            <Segmented label="Lines end" value={eff.lineEnd === "basket" ? "basket" : "circle"} onChange={v => setOwn(holeId, { lineEnd: v === (s.lineEnd === "basket" ? "basket" : "circle") ? undefined : v })}
              options={[{ value: "circle", label: "At the putting circle" }, { value: "basket", label: "At the basket" }]} />
          </LinesRow>
          <LinesRow label="Bends" edited={own.lineBends !== undefined} onReset={() => setOwn(holeId, { lineBends: undefined })}>
            <Segmented label="Bends" value={eff.lineBends === "plotted" ? "plotted" : "swept"} onChange={v => setOwn(holeId, { lineBends: v === (s.lineBends === "plotted" ? "plotted" : "swept") ? undefined : v })}
              options={[{ value: "swept", label: "Smoothed" }, { value: "plotted", label: "As plotted" }]} />
          </LinesRow>
        </>
      )}
    </div>
  );

  // Where this hole's lines end and how they bend (the painted looks), what the map shows of it,
  // and ways on to the hole elsewhere
  const rest = (
    <>
      <div className="text-xs touch:text-[13px] text-zinc-400 mb-1">On the map</div>
      <div className="rounded-[16px] bg-white/[0.06] overflow-hidden mb-3">
        <SwitchRow label="Hole number" on={!num?.hidden} edited={!!num?.hidden} onChange={v => patchLabel(`num:${holeId}`, v ? (num && (num.dx || num.dy) ? { hidden: false } : null) : { hidden: true })} testid="hole-show-number" />
        {s.distances && <SwitchRow label="Distance" on={!dist?.hidden} edited={!!dist?.hidden} onChange={v => patchLabel(`dist:${holeId}`, v ? (dist && (dist.dx || dist.dy) ? { hidden: false } : null) : { hidden: true })} testid="hole-show-distance" />}
        <SwitchRow label="Putting circle" on={!!eff.circle} edited={own.circle !== undefined} onChange={v => setOwn(holeId, { circle: v === !!s.circle ? undefined : v })} testid="hole-show-circle" />
        {(num && !num.hidden && (num.dx || num.dy)) || (dist && !dist.hidden && (dist.dx || dist.dy)) ? (
          <div className="relative flex items-center gap-2.5 px-3 py-2.5 before:absolute before:left-3 before:right-0 before:top-0 before:h-px before:bg-white/[0.07]">
            <span className="text-[13.5px] text-zinc-100">Labels moved</span>
            <span className="w-1.5 h-1.5 rounded-full bg-orange-400 shrink-0" role="img" aria-label="Edited" />
            <button className="ml-auto text-xs text-orange-300 hover:text-orange-200 flex items-center gap-1" onClick={() => { if (num && !num.hidden) patchLabel(`num:${holeId}`, null); if (dist && !dist.hidden) patchLabel(`dist:${holeId}`, null); }} data-testid="hole-labels-reset"><RotateCcw size={12} /> Reset</button>
          </div>
        ) : null}
      </div>
      {tees.length > 1 && (
        <Own label="Tees" edited={own.otherTees !== undefined} onReset={() => setOwn(holeId, { otherTees: undefined })}>
          <Segmented label="Tees on this hole" value={eff.otherTees === "faded" ? "faded" : eff.otherTees === "hidden" ? "hidden" : "shown"} onChange={v => setOwn(holeId, { otherTees: v === (s.otherTees === "faded" || s.otherTees === "hidden" ? s.otherTees : "shown") ? undefined : v })}
            options={[{ value: "shown", label: "All tees" }, { value: "faded", label: "Alternates faded" }, { value: "hidden", label: `${played ? TEE_LEVELS[played].label : "Its"} tee only` }]} />
        </Own>
      )}
      <div className="text-xs touch:text-[13px] text-zinc-400 mb-1">Go to</div>
      <div className="grid grid-cols-3 gap-1.5 mb-3">
        {[
          { label: "Design", icon: PenLine, go: () => ed.set({ step: "design", activeHoleId: holeId, designSel: null }), testid: "hole-to-design" },
          { label: "Tee sign", icon: Signpost, go: () => ed.set({ designTab: "sign", designHole: holeId, designSel: null }), testid: "hole-to-sign" },
          { label: "Hole page", icon: FileText, go: () => ed.set({ designTab: "page", designHole: holeId, designSel: null }), testid: "hole-to-page" }
        ].map(b => (
          <button key={b.label} className="h-14 touch:h-16 rounded-[14px] bg-white/[0.06] hover:bg-white/[0.1] flex flex-col items-center justify-center gap-1 text-[12px] font-medium text-zinc-200" onClick={b.go} title={`Hole ${n} in ${b.label}`} data-testid={b.testid}>
            <b.icon size={16} /> {b.label}
          </button>
        ))}
      </div>
    </>
  );

  // (a phone: a bar docked at the bottom, the map left in view over it; More opens the rest)
  if (bar)
    return (
      <div className="glass w-[calc(100%-16px)] max-w-[440px] rounded-[24px] p-2 pb-3 mb-2 flex flex-col max-h-[50vh]" style={armed ? undefined : { pointerEvents: "none" }} data-page-bar data-testid="hole-bar">
        <div className={`flex items-center justify-between px-1 shrink-0 ${more ? "border-b border-white/[0.08] pb-1" : ""}`}>
          {stepper}
          <div className="flex items-center gap-1.5">
            <button className="w-11 h-11 grid place-items-center rounded-full bg-white/[0.08] text-zinc-100" aria-label="Zoom to hole" title="Zoom to hole" onClick={zoomIn} data-testid="hole-zoom"><Focus size={18} /></button>
            <button className="w-11 h-11 grid place-items-center rounded-full bg-white/10 text-zinc-100" aria-label="Done" onClick={leave}><X size={18} /></button>
          </div>
        </div>
        <div className="px-1 pt-1 overflow-y-auto dg-scroll min-h-0">
          <div className="text-[13px] text-zinc-400 px-1 mb-1.5">Throw lines</div>
          {lines}
          {more ? (
            <div className="pt-3 px-1">
              {rest}
              <button className="h-11 text-[13px] text-orange-300 disabled:text-zinc-600 flex items-center gap-1.5" disabled={!edited} onClick={() => resetHole(holeId)} data-testid="hole-reset"><RotateCcw size={14} /> Reset hole</button>
            </div>
          ) : (
            <button className="mt-2 w-full h-11 rounded-[14px] bg-white/[0.06] text-[13.5px] font-medium text-zinc-100 flex items-center justify-center gap-1.5" onClick={() => setMore(true)} data-testid="hole-more">More <ChevronDown size={15} /></button>
          )}
        </div>
      </div>
    );

  return (
    <div className="px-4 py-3" data-testid="hole-panel">
      <button className="text-[12.5px] text-zinc-400 hover:text-zinc-100 flex items-center gap-1 -ml-1 mb-2" onClick={leave} data-testid="hole-all"><ChevronLeft size={14} /> All holes</button>
      <div className="flex items-center justify-between gap-2 mb-4">{stepper}{zoomButton}</div>
      <div className="flex items-center gap-1.5 text-xs text-zinc-400 mb-1.5">Throw lines<HelpLink topic="map-hole" label="One hole's settings" /></div>
      <div className="mb-4">{lines}</div>
      {rest}
      <button className="text-xs text-orange-300 hover:text-orange-200 disabled:text-zinc-600 flex items-center gap-1" disabled={!edited} onClick={() => resetHole(holeId)} data-testid="hole-reset"><RotateCcw size={12} /> Reset hole</button>
    </div>
  );
}

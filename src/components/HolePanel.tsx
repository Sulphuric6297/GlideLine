// One hole of the course map, picked on the page: its own settings, apart from the map's (each
// tee color's line on or off there, its number shown or moved), stepping hole to hole. A computer's
// side panel shows it in place of the map's settings; a phone docks it at the bottom as a bar.
import { ChevronLeft, ChevronRight, RotateCcw, X } from "lucide-react";
import { useEffect, useState } from "react";
import { TEE_LEVELS, TEE_ORDER } from "../constants";
import { holeNumber, mapLayoutOf } from "../lib/course";
import { mainLevelOf } from "../lib/mapSvg";
import { changeDoc, useCourse, useEditor } from "../state/course";
import type { CourseDoc, CourseItem, TeeItem, TeeLevel } from "../types";
import { LineSample } from "./MapLines";
import { patchLabel } from "./PageEditor";
import { HelpLink } from "./ui";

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
/** The hole as the map has it everywhere: every line drawn, its number where it goes by itself. */
const resetHole = (holeId: string) => {
  changeDoc(d => ({ items: d.items.map(i => (i.type === "tee" && i.holeId === holeId && i.noLine ? ({ ...i, noLine: undefined } as CourseItem) : i)) }));
  patchLabel(`num:${holeId}`, null);
};

export function HolePanel({ holeId, bar = false }: { holeId: string; bar?: boolean }) {
  const doc = useCourse(c => c.doc);
  const s = doc.style, n = holeNumber(doc, holeId), hole = doc.holes.find(h => h.id === holeId);
  const tees = doc.items.filter((i): i is TeeItem => i.type === "tee" && i.holeId === holeId);
  const levels = TEE_ORDER.filter(l => tees.some(t => t.level === l));
  const allLevels = TEE_ORDER.filter(l => doc.items.some(i => i.type === "tee" && i.level === l));
  const mainLevel = mainLevelOf(allLevels, mapLayoutOf(doc).tee), multi = doc.layouts.length > 1;
  const nameOf = (l: TeeLevel) => doc.layouts.find(x => x.tee === l)?.name ?? `${TEE_LEVELS[l].label} tees`;
  const num = s.labelAt?.[`num:${holeId}`];
  const edited = tees.some(t => t.noLine) || !!num;
  const leave = () => useEditor.getState().set({ designSel: null });
  // (a phone: the tap that picked the hole doesn't also press what the bar puts under the finger)
  const [armed, setArmed] = useState(!bar);
  useEffect(() => { if (!bar) return; const t = setTimeout(() => setArmed(true), 450); return () => clearTimeout(t); }, [bar]);
  if (!hole) return null;

  const stepper = (
    <div className="flex items-center gap-1" data-testid="hole-stepper">
      <button className="w-9 h-9 touch:w-11 touch:h-11 grid place-items-center rounded-full text-zinc-300 hover:text-zinc-50 hover:bg-white/10" aria-label="The hole before" title="The hole before ( [ )" onClick={() => stepHole(doc, holeId, -1)}><ChevronLeft size={18} /></button>
      <div className="min-w-0 text-center px-1">
        <div className="text-[15px] font-semibold text-zinc-50 leading-tight">Hole {n}</div>
        {hole.name && !bar && <div className="text-[12px] text-zinc-400 truncate">{hole.name}</div>}
      </div>
      <button className="w-9 h-9 touch:w-11 touch:h-11 grid place-items-center rounded-full text-zinc-300 hover:text-zinc-50 hover:bg-white/10" aria-label="The hole after" title="The hole after ( ] )" onClick={() => stepHole(doc, holeId, 1)}><ChevronRight size={18} /></button>
    </div>
  );
  const lines = (
    <div className="rounded-[16px] bg-white/[0.06] overflow-hidden">
      {levels.map(l => {
        const on = tees.filter(t => t.level === l).some(t => !t.noLine);
        return (
          <label key={l} className="relative flex items-center gap-2.5 pl-3 pr-3 py-2 touch:py-2.5 cursor-pointer hover:bg-white/[0.04] before:absolute before:left-[52px] before:right-0 before:top-0 before:h-px before:bg-white/[0.07] first:before:hidden" data-testid={`hole-line-${l}`}>
            <LineSample s={s} level={l} main={l === mainLevel} multi={multi} />
            <span className="text-[13.5px] font-medium text-zinc-100 truncate">{nameOf(l)}</span>
            {!on && <span className="w-1.5 h-1.5 rounded-full bg-orange-400 shrink-0" role="img" aria-label="Edited" title="Edited: off on this hole" />}
            <input type="checkbox" className="switch ml-auto" checked={on} onChange={e => setLine(holeId, l, e.target.checked)} aria-label={`${nameOf(l)} line on hole ${n}`} />
          </label>
        );
      })}
    </div>
  );

  // (a phone: a bar docked at the bottom, the map left in view over it)
  if (bar)
    return (
      <div className="glass w-[calc(100%-16px)] max-w-[440px] rounded-[24px] p-2 pb-3 mb-2" style={armed ? undefined : { pointerEvents: "none" }} data-page-bar data-testid="hole-bar">
        <div className="flex items-center justify-between px-1">
          {stepper}
          <div className="flex items-center gap-1">
            {edited && <button className="h-9 px-2.5 rounded-full text-[12.5px] text-orange-300 flex items-center gap-1" onClick={() => resetHole(holeId)} data-testid="hole-reset"><RotateCcw size={13} /> Reset hole</button>}
            <button className="w-11 h-11 grid place-items-center rounded-full bg-white/10 text-zinc-100" aria-label="Done" onClick={leave}><X size={18} /></button>
          </div>
        </div>
        <div className="px-1 pt-1">
          <div className="text-[13px] text-zinc-400 px-1 mb-1.5">Throw lines</div>
          {lines}
        </div>
      </div>
    );

  return (
    <div className="px-4 py-3" data-testid="hole-panel">
      <button className="text-[12.5px] text-zinc-400 hover:text-zinc-100 flex items-center gap-1 -ml-1 mb-2" onClick={leave} data-testid="hole-all"><ChevronLeft size={14} /> All holes</button>
      <div className="flex items-center justify-between mb-4">{stepper}</div>
      <div className="flex items-center gap-1.5 text-xs text-zinc-400 mb-1.5">Throw lines<HelpLink topic="map-hole" label="One hole's settings" /></div>
      {lines}
      <div className="text-xs text-zinc-400 mt-4 mb-1.5">Hole number</div>
      <div className="rounded-[16px] bg-white/[0.06] px-3 py-1">
        <label className="flex items-center gap-2.5 py-2 cursor-pointer">
          <span className="text-[13.5px] text-zinc-100">Show</span>
          {num?.hidden && <span className="w-1.5 h-1.5 rounded-full bg-orange-400 shrink-0" role="img" aria-label="Edited" />}
          <input type="checkbox" className="switch ml-auto" checked={!num?.hidden} onChange={e => patchLabel(`num:${holeId}`, { hidden: !e.target.checked })} aria-label={`Hole ${n}'s number`} />
        </label>
        {num && !num.hidden && (num.dx || num.dy) ? (
          <div className="flex items-center gap-2.5 py-2 border-t border-white/[0.07]">
            <span className="text-[13.5px] text-zinc-100">Moved</span>
            <span className="w-1.5 h-1.5 rounded-full bg-orange-400 shrink-0" role="img" aria-label="Edited" />
            <button className="ml-auto text-xs text-orange-300 hover:text-orange-200 flex items-center gap-1" onClick={() => patchLabel(`num:${holeId}`, null)}><RotateCcw size={12} /> Reset</button>
          </div>
        ) : null}
      </div>
      <button className="mt-4 text-xs text-orange-300 hover:text-orange-200 disabled:text-zinc-600 flex items-center gap-1" disabled={!edited} onClick={() => resetHole(holeId)} data-testid="hole-reset"><RotateCcw size={12} /> Reset hole</button>
    </div>
  );
}

import { RotateCcw } from "lucide-react";
import { BASKET_MARKS, basketMark } from "../lib/mapSvg";
import { useCourse } from "../state/course";
import type { BasketMark } from "../types";
import { Field, Slider } from "./ui";

/** How a map draws its baskets: the mark, and its size (times the map's own). The course map's,
 * or a tee sign's or hole page's own: the same control wherever a map is set up, with the way
 * back to the course map's (as their Lines have it) once theirs differs. */
export function BasketPick({ mark, size, onMark, onSize, testid, back }: {
  mark: BasketMark; size: number; onMark: (m: BasketMark) => void; onSize: (v: number) => void; testid: string;
  back?: { label: string; onClick: () => void };
}) {
  const s = useCourse(c => c.doc.style);
  return (
    <div className="mt-4" data-testid={testid}>
      <Field label="Basket">
        <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label="Basket mark">
          {BASKET_MARKS.map(m => (
            <button key={m.value} role="radio" aria-checked={mark === m.value} data-testid={`${testid}-mark-${m.value}`} onClick={() => onMark(m.value)}
              className={`rounded-lg p-1 flex flex-col items-center gap-1 bg-white/[0.05] ring-1 transition ${mark === m.value ? "ring-2 ring-orange-400" : "ring-white/10 hover:ring-white/30"}`}>
              <svg viewBox="0 0 40 40" className="w-10 h-10 rounded" style={{ background: s.fairway }} dangerouslySetInnerHTML={{ __html: basketMark(m.value, { x: 20, y: m.value === "flag" ? 30 : 20 }, 2, s.basket, "7") }} />
              <span className="text-[10px] font-semibold text-zinc-300">{m.label}</span>
            </button>
          ))}
        </div>
        <div className="mt-3">
          <Slider label="Size" min={0.5} max={4} step={0.05} value={size} onChange={onSize} onDone={() => useCourse.getState().commit()} format={v => `${Math.round(v * 100)}%`} />
        </div>
        {back && (
          <button className="text-xs text-orange-300 hover:text-orange-200 flex items-center gap-1 -mt-1 mb-1 touch:py-2.5" onClick={back.onClick} data-testid={`${testid}-back`}>
            <RotateCcw size={12} /> {back.label}
          </button>
        )}
      </Field>
    </div>
  );
}

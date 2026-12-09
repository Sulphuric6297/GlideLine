// A tee sign's or hole page's own map style: the course map's Style panel, here setting the
// printout's own over the course map's (for every hole, or with Hole N only the one).
import { ownWith, ownWithout, withOwnStyle } from "../lib/ownStyle";
import { changeDoc, useCourse, useEditor } from "../state/course";
import { useContext } from "react";
import { InToolSheet } from "./pageToolState";
import { ChangeScope } from "./PrintPanel";
import type { CourseDoc, MapStyle } from "../types";
import { LookTarget, MapLookPanel } from "./MapLookPanel";
import { Section } from "./ui";

export function PrintLook({ t }: { t: "sign" | "page" }) {
  const doc = useCourse(c => c.doc);
  const designHole = useEditor(e => e.designHole);
  const active = useEditor(e => e.activeHoleId);
  const scope = useEditor(e => e.signScope);
  const holeId = [designHole, active].find(id => id && doc.holes.some(h => h.id === id)) ?? doc.holes[0]?.id ?? null;
  const forHole = scope === "hole" && !!holeId;
  const all = (d: CourseDoc) => (t === "sign" ? d.style.sign?.style : d.style.holePage?.style);
  const ownOf = (d: CourseDoc, id: string) => { const h = d.holes.find(x => x.id === id); return t === "sign" ? h?.sign?.style : h?.page?.style; };
  // (what it follows: the course map's, or with Hole N only every sign's over it)
  const baseOf = (d: CourseDoc) => (forHole ? withOwnStyle(d.style, all(d)) : d.style);
  const base = baseOf(doc);
  const s = withOwnStyle(base, forHole ? ownOf(doc, holeId!) : all(doc));
  const row = useContext(InToolSheet);
  // (View only: shown on this screen, never saved, as the course map's look)
  const apply = (fn: (d: CourseDoc) => Partial<CourseDoc>, history: boolean) => (useCourse.getState().readOnly ? useCourse.setState(st => ({ doc: { ...st.doc, ...fn(st.doc) } })) : changeDoc(fn, history));
  const set = (p: Partial<MapStyle>, history = true) => apply(d => {
    if (forHole) return { holes: d.holes.map(h => (h.id !== holeId ? h : t === "sign" ? { ...h, sign: { ...h.sign, style: ownWith(h.sign?.style, baseOf(d), p) } } : { ...h, page: { ...h.page, style: ownWith(h.page?.style, baseOf(d), p) } })) };
    // (for every hole: a hole with its own choice of what changes follows the change too, the rest of its own kept)
    const before = withOwnStyle(d.style, all(d));
    const holes = d.holes.map(h => {
      const own = t === "sign" ? h.sign?.style : h.page?.style;
      if (!own) return h;
      const left = ownWithout(own, before, p);
      if (left === own || JSON.stringify(left) === JSON.stringify(own)) return h;
      return t === "sign" ? { ...h, sign: { ...h.sign, style: left } } : { ...h, page: { ...h.page, style: left } };
    });
    return t === "sign"
      ? { style: { ...d.style, sign: { ...d.style.sign, style: ownWith(d.style.sign?.style, d.style, p) } }, holes }
      : { style: { ...d.style, holePage: { ...d.style.holePage, style: ownWith(d.style.holePage?.style, d.style, p) } }, holes };
  }, history);
  const back = forHole ? (t === "sign" ? "As on every sign" : "As on every page") : "As on the course map";
  if (!holeId) return null;
  return (
    <Section title="Map style" testid={`${t}-map-style`} help="printout-style">
      {/* (on a phone the sheet is the Map style alone: where changes go shown here too) */}
      {row && <div className="mb-3"><ChangeScope /></div>}
      <LookTarget.Provider value={{ s, base, set, back }}>
        <MapLookPanel />
      </LookTarget.Provider>
    </Section>
  );
}

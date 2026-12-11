// A leader line's settings: on a mark picked on the page (its own), and the course map's Amenity
// marks (every one's). The same controls in both places, on a computer and a phone.
import type { Leader } from "../types";
import type { LeaderSet } from "../lib/leaders";
import { ColorSwatches } from "./ColorSwatches";
import { Segmented, Slider, Toggle } from "./ui";

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="mb-2.5">
    <div className="text-xs text-zinc-400 mb-1">{label}</div>
    {children}
  </div>
);

export function LeaderControls({ value, onChange, onDone, toggle, testid }: {
  value: LeaderSet; onChange: (patch: Leader, live?: boolean) => void; onDone?: () => void; toggle: string; testid: string;
}) {
  return (
    <div data-testid={testid}>
      <Toggle label={toggle} checked={value.show} onChange={v => onChange({ show: v })} />
      {value.show && (
        <div className="mt-2">
          <Row label="Line style">
            <Segmented label="Line style" value={value.line} onChange={v => onChange({ line: v })}
              options={[{ value: "dotted", label: "Dotted" }, { value: "dashed", label: "Dashed" }, { value: "solid", label: "Solid" }]} />
          </Row>
          <Row label="Shape">
            <Segmented label="Shape" value={value.shape} onChange={v => onChange({ shape: v })}
              options={[{ value: "straight", label: "Straight" }, { value: "curved", label: "Curved" }, { value: "elbow", label: "Elbow" }]} />
          </Row>
          <Row label="End point">
            <Segmented label="End point" value={value.end} onChange={v => onChange({ end: v })}
              options={[{ value: "circle", label: "Circle" }, { value: "arrow", label: "Arrow" }, { value: "none", label: "None" }]} />
          </Row>
          <Row label="Color">
            <ColorSwatches value={value.color} onPick={(c, live) => onChange({ color: c }, live)} onDone={onDone}
              none={value.color ? { label: "Automatic", on: () => onChange({ color: undefined }) } : undefined} />
          </Row>
          <div className="mt-3">
            <Slider label="Width" value={value.width} min={0.4} max={3} step={0.1} format={v => `${Math.round(v * 100)}%`} onChange={v => onChange({ width: v }, true)} onDone={onDone} />
            <Slider label="Opacity" value={value.opacity} min={0.1} max={1} step={0.05} format={v => `${Math.round(v * 100)}%`} onChange={v => onChange({ opacity: v }, true)} onDone={onDone} />
          </div>
        </div>
      )}
    </div>
  );
}

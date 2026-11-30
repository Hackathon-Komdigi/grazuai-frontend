import { useRef, useState, type MouseEvent } from "react";
import mapData from "@/data/indonesia-provinces.json";

/**
 * Choropleth heat map of Indonesia's 38 provinces.
 * Shapes are pre-projected SVG paths (source: ardian28/GeoJson-Indonesia-38-Provinsi, MIT),
 * so no map library or tile server is needed.
 */
type Province = { name: string; d: string; cx: number; cy: number };
const { width, height, provinces } = mapData as {
  width: number;
  height: number;
  provinces: Province[];
};

const LEVELS = 5;
/** 0 = no data; 1..5 = heat level relative to the busiest province. */
export const heatLevel = (n: number, max: number) =>
  n <= 0 || max <= 0 ? 0 : Math.min(LEVELS, Math.ceil((n * LEVELS) / max));

/** Integer count ranges per heat level, skipping levels no count can reach. */
export function heatLegend(max: number) {
  const out: { level: number; from: number; to: number }[] = [];
  for (let level = 1; level <= LEVELS; level++) {
    const from = Math.floor(((level - 1) * max) / LEVELS) + 1;
    const to = Math.floor((level * max) / LEVELS);
    if (to >= from) out.push({ level, from, to });
  }
  return out;
}

const fillFor = (level: number) => (level ? `var(--heat-${level})` : "var(--muted)");

export function IndonesiaHeatmap({
  counts,
  selected,
  onSelect,
}: {
  counts: Map<string, number>;
  selected?: string;
  onSelect: (province: string) => void;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<{ name: string; x: number; y: number } | null>(null);
  const max = Math.max(0, ...counts.values());
  const legend = heatLegend(max);

  const track = (name: string) => (event: MouseEvent) => {
    const rect = wrap.current?.getBoundingClientRect();
    if (!rect) return;
    setHover({ name, x: event.clientX - rect.left, y: event.clientY - rect.top });
  };

  return (
    <div>
      <div ref={wrap} className="relative">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full"
          role="img"
          aria-label="Peta heat map persebaran use case AI per provinsi di Indonesia"
          onMouseLeave={() => setHover(null)}
        >
          {provinces.map((p) => {
            const n = counts.get(p.name) ?? 0;
            const dim = selected && selected !== p.name;
            const active = selected === p.name || hover?.name === p.name;
            return (
              <path
                key={p.name}
                d={p.d}
                role="button"
                tabIndex={0}
                aria-label={`${p.name}: ${n} use case`}
                onClick={() => onSelect(p.name)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelect(p.name);
                  }
                }}
                onMouseMove={track(p.name)}
                onFocus={() => setHover({ name: p.name, x: (p.cx / width) * 100, y: -1 })}
                onBlur={() => setHover(null)}
                className="cursor-pointer outline-none transition-opacity"
                style={{
                  fill: fillFor(heatLevel(n, max)),
                  stroke: active ? "var(--foreground)" : "var(--card)",
                  strokeWidth: active ? 1.4 : 0.6,
                  opacity: dim ? 0.35 : 1,
                }}
              />
            );
          })}
        </svg>
        {hover && (
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-md border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-md"
            style={
              hover.y < 0
                ? { left: `${hover.x}%`, top: 24 }
                : { left: hover.x, top: hover.y - 10 }
            }
          >
            <p className="font-medium">{hover.name}</p>
            <p className="tabular-nums text-muted-foreground">
              {counts.get(hover.name) ?? 0} use case terdaftar
            </p>
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-muted-foreground">
        <span className="font-medium text-foreground">Jumlah use case</span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-5 rounded-sm border" style={{ background: fillFor(0) }} />0
        </span>
        {legend.map((l) => (
          <span key={l.level} className="flex items-center gap-1.5">
            <span className="h-3 w-5 rounded-sm" style={{ background: fillFor(l.level) }} />
            {l.from === l.to ? l.from : `${l.from}–${l.to}`}
          </span>
        ))}
      </div>
    </div>
  );
}

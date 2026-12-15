"use client";

import { useState } from "react";

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

export interface BarDatum {
  key: string;
  label: string; // libellé court de l'axe
  tooltip: string; // titre de l'infobulle
  value: number;
  detail?: string;
}

/** Barres verticales, une seule série : barres fines, extrémité arrondie, infobulle au survol. */
export function ColumnChart({
  data,
  format,
  height = 220,
}: {
  data: BarDatum[];
  format: (n: number) => string;
  height?: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(...data.map((d) => d.value), 0));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const labelEvery = Math.max(1, Math.ceil(data.length / 8));

  return (
    <div className="flex gap-3">
      <div className="relative w-12 shrink-0 text-right text-[11px] text-encre-douce" style={{ height }}>
        {ticks.map((t) => (
          <span key={t} className="absolute right-0 tabular-nums" style={{ bottom: `${(t / max) * 100}%`, transform: "translateY(50%)" }}>
            {format(t)}
          </span>
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <div className="relative" style={{ height }} onMouseLeave={() => setHover(null)}>
          {ticks.map((t) => (
            <div
              key={t}
              className={`absolute inset-x-0 ${t === 0 ? "border-t-2 border-charbon" : "border-t border-charbon/10"}`}
              style={{ bottom: `${(t / max) * 100}%` }}
            />
          ))}
          <div className="absolute inset-0 flex items-end gap-[2px]">
            {data.map((d, i) => (
              <div
                key={d.key}
                className="relative flex h-full flex-1 cursor-default items-end justify-center"
                onMouseEnter={() => setHover(i)}
              >
                {hover === i && <div className="absolute inset-y-0 w-full bg-charbon/5" />}
                <div
                  className={`relative w-full max-w-5 rounded-t-[4px] transition-colors ${
                    hover === i ? "bg-corail" : "bg-charbon"
                  }`}
                  style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value > 0 ? 2 : 0 }}
                />
                {hover === i && (
                  <div
                    className={`pointer-events-none absolute bottom-full z-10 mb-2 w-max max-w-48 rounded-lg border-2 border-charbon bg-white px-2.5 py-1.5 text-xs shadow-dur-sm ${
                      i > data.length * 0.7 ? "right-0" : i < data.length * 0.3 ? "left-0" : ""
                    }`}
                    style={{ bottom: `${Math.min(100, (d.value / max) * 100)}%` }}
                  >
                    <p className="font-semibold">{d.tooltip}</p>
                    <p className="tabular-nums">{format(d.value)}</p>
                    {d.detail && <p className="text-encre-douce">{d.detail}</p>}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="mt-1.5 flex gap-[2px] text-[11px] text-encre-douce">
          {data.map((d, i) => (
            <div key={d.key} className="flex-1 overflow-visible whitespace-nowrap text-center">
              {i % labelEvery === 0 ? d.label : ""}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Barres horizontales avec valeur affichée : pour comparer quelques catégories. */
export function BarList({
  items,
  format,
}: {
  items: { label: string; value: number; detail?: string }[];
  format: (n: number) => string;
}) {
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <ul className="space-y-3">
      {items.map((it) => (
        <li key={it.label} title={it.detail}>
          <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
            <span className="font-semibold">{it.label}</span>
            <span className="tabular-nums">
              {format(it.value)}
              {it.detail && <span className="ml-1.5 text-xs text-encre-douce">{it.detail}</span>}
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-charbon/8">
            <div className="h-full rounded-full bg-charbon" style={{ width: `${(it.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

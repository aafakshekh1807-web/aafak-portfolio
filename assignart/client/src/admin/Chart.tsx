import { useEffect, useId, useRef, useState } from 'react';

const short = (d: string) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(d));
const nice = (max: number) => { if (max <= 4) return 4; const p = 10 ** Math.floor(Math.log10(max)), m = max / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 4 ? 4 : m <= 8 ? 8 : 10) * p; };

/** One series over days. Hover or arrow keys read any bar; the table holds the same numbers. */
export function DayBars({ title, data, format, floor = 4 }: { floor?: number; title: string; data: { day: string; value: number }[]; format: (n: number) => string }) {
  const box = useRef<HTMLDivElement>(null), [w, setW] = useState(600), [at, setAt] = useState<number | null>(null), [table, setTable] = useState(false), id = useId();
  useEffect(() => { if (!box.current) return; const o = new ResizeObserver(([e]) => setW(e!.contentRect.width)); o.observe(box.current); return () => o.disconnect(); }, [table]);
  const H = 220, L = 56, B = 26, T = 10, top = nice(Math.max(floor, ...data.map((d) => d.value))), step = (w - L) / data.length, bar = Math.min(24, Math.max(2, step - 2)), y = (v: number) => T + (H - B - T) * (1 - v / top);
  const total = data.reduce((s, d) => s + d.value, 0), every = Math.ceil(data.length / Math.max(2, Math.floor((w - L) / 72))), cur = at === null ? null : data[at]!;
  return (
    <section className="tile min-w-0 p-5"><div className="flex items-start justify-between gap-4"><div><h2 id={id} className="text-xl">{title}</h2><p className="display num mt-1 text-3xl">{format(total)}</p></div><button type="button" className="link" onClick={() => setTable(!table)}>{table ? 'Show chart' : 'Show table'}</button></div>
      {table ? <div className="mt-4 max-h-64 overflow-y-auto" tabIndex={0} role="region" aria-labelledby={id}><table className="table"><thead><tr><th>Day</th><th>{title}</th></tr></thead><tbody>{data.map((d) => <tr key={d.day}><td>{short(d.day)}</td><td className="num">{format(d.value)}</td></tr>)}</tbody></table></div>
        : <div ref={box} className="relative mt-4 outline-none" tabIndex={0} role="img" aria-label={`${title} by day, ${format(total)} in total. Use the arrow keys to read each day.`} onKeyDown={(e) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); setAt((a) => Math.min(data.length - 1, Math.max(0, (a ?? (d > 0 ? -1 : data.length)) + d))); } }} onBlur={() => setAt(null)}
          onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(), i = Math.floor((e.clientX - r.left - L) / step); setAt(i >= 0 && i < data.length ? i : null); }} onPointerLeave={() => setAt(null)}>
          <svg width={w} height={H} className="block" aria-hidden>
            {[0, 0.5, 1].map((f) => <g key={f}><line x1={L} x2={w} y1={y(top * f)} y2={y(top * f)} stroke="#d3dff5" strokeWidth={1} /><text x={L - 8} y={y(top * f) + 4} textAnchor="end" fontSize={13} fill="#46537f" className="num">{format(top * f)}</text></g>)}
            {data.map((d, i) => { const h = H - B - y(d.value), x = L + i * step + (step - bar) / 2, r = Math.min(4, bar / 2, h); return <g key={d.day}>{h > 0 && <path d={`M${x} ${H - B}v${-(h - r)}q0 ${-r} ${r} ${-r}h${bar - 2 * r}q${r} 0 ${r} ${r}v${h - r}z`} fill="#1f5eff" opacity={at === null || at === i ? 1 : 0.45} />}{i % every === 0 && <text x={L + i * step + step / 2} y={H - 6} textAnchor={i === 0 && bar < 10 ? 'start' : 'middle'} fontSize={13} fill="#46537f">{short(d.day)}</text>}</g>; })}
          </svg>
          {cur && <div role="status" className="pointer-events-none absolute top-0 whitespace-nowrap rounded-xl bg-ink px-3 py-1.5 text-white" style={{ left: Math.min(w - 70, Math.max(70, L + (at! + 0.5) * step)), transform: 'translateX(-50%)' }}><span className="num font-bold">{format(cur.value)}</span> <span className="text-pale">{short(cur.day)}</span></div>}
        </div>}
    </section>
  );
}
export function RankBars({ title, rows, empty }: { title: string; rows: { name: string; n: number }[]; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return <section className="tile p-5"><h2 className="mb-4 text-xl">{title}</h2>{rows.length === 0 ? <p className="text-soft">{empty}</p> : <ul className="grid gap-3">{rows.map((r) => <li key={r.name}><p className="flex justify-between gap-4"><span>{r.name}</span><span className="num font-bold">{r.n}</span></p><div aria-hidden className="mt-1 h-3"><div className="h-full rounded-r bg-blue" style={{ width: `${(r.n / max) * 100}%` }} /></div></li>)}</ul>}</section>;
}

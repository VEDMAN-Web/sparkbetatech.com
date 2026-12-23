'use client';
import { useEffect, useRef, useState } from 'react';
import { count } from './marketing-format';

type Line = { key: string; name: string; colour: string; values: number[] };
const H = 260;
const dayLabel = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const niceMax = (v: number) => { if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)), n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p; };

/** One line for each series over the days, like Google Analytics. The first line gets a soft fill when it is alone. */
export function LineChart({ dates, lines, label, empty }: { dates: string[]; lines: Line[]; label: string; empty: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(0);
  const [over, setOver] = useState<number | null>(null);
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setW(Math.floor(e.contentRect.width)));
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);
  const all = lines.flatMap((l) => l.values);
  if (!dates.length || !all.some((v) => v > 0)) return <div className="chart" ref={box}><p className="empty">{empty}</p></div>;
  const max = niceMax(Math.max(...all)), steps = max < 4 ? max : 4;
  const tick = (v: number) => (v >= 1000 ? `${count(v / 1000)}K` : count(v));
  const left = 12 + 8 * tick(max).length, plotW = Math.max(10, W - left - 12), plotH = H - 36;
  const x = (i: number) => left + (dates.length === 1 ? plotW / 2 : (i / (dates.length - 1)) * plotW);
  const y = (v: number) => 10 + plotH - (v / max) * plotH;
  const every = Math.max(1, Math.ceil(dates.length / Math.max(1, Math.floor(plotW / 64))));
  const path = (vs: number[]) => vs.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  const pick = (clientX: number) => { const r = box.current!.getBoundingClientRect(), z = r.width / (box.current!.offsetWidth || r.width); setOver(Math.max(0, Math.min(dates.length - 1, Math.round((((clientX - r.left) / z - left) / plotW) * (dates.length - 1))))); };
  return (
    <div className="chart" ref={box} onPointerMove={(e) => pick(e.clientX)} onPointerDown={(e) => pick(e.clientX)} onPointerLeave={() => setOver(null)}>
      {W > 0 && (
        <svg width={W} height={H} role="img" aria-label={label}>
          <defs>{lines.map((l) => <linearGradient key={l.key} id={`fill-${l.key}`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={l.colour} stopOpacity=".22" /><stop offset="1" stopColor={l.colour} stopOpacity="0" /></linearGradient>)}</defs>
          {Array.from({ length: steps + 1 }, (_, i) => (max / steps) * i).map((v) => <g key={v}><line x1={left} x2={W - 12} y1={y(v)} y2={y(v)} /><text x={left - 6} y={y(v) + 4} textAnchor="end">{tick(v)}</text></g>)}
          {dates.map((d, i) => i % every === 0 && <text key={d} x={i && i === dates.length - 1 ? W : x(i)} y={H - 6} textAnchor={i && i === dates.length - 1 ? 'end' : 'middle'}>{dayLabel(d)}</text>)}
          {lines.length === 1 && <path d={`${path(lines[0].values)}L${x(dates.length - 1)} ${y(0)}L${x(0)} ${y(0)}Z`} fill={`url(#fill-${lines[0].key})`} />}
          {lines.map((l) => <path key={l.key} d={path(l.values)} fill="none" stroke={l.colour} strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round" />)}
          {over !== null && <line x1={x(over)} x2={x(over)} y1={10} y2={10 + plotH} style={{ stroke: '#c9c6ee' }} />}
          {over !== null && lines.map((l) => <circle key={l.key} cx={x(over)} cy={y(l.values[over])} r={4.5} fill="#fff" stroke={l.colour} strokeWidth={2.4} />)}
          {dates.length <= 31 && over === null && lines.map((l) => l.values.map((v, i) => <circle key={`${l.key}${i}`} cx={x(i)} cy={y(v)} r={2.6} fill={l.colour} />))}
        </svg>
      )}
      {over !== null && (
        <div className="tip" style={{ top: 0, left: Math.min(Math.max(0, x(over) - 80), Math.max(0, W - 200)) }}>
          <b>{dayLabel(dates[over])}</b>
          {lines.map((l) => <div key={l.key} className="row"><i className="dot" style={{ background: l.colour }} />{l.name}: {count(l.values[over])}</div>)}
        </div>
      )}
    </div>
  );
}

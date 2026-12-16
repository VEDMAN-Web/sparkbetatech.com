'use client';
import { useEffect, useRef, useState } from 'react';
import type { SiteKey } from '@/lib/admin/meta';
import { count, SITE_COLOUR } from './marketing-format';

type Site = { key: string; name: string; colour?: string };
type Point = { date: string; site: string; value: number };
const colour = (s: Site) => s.colour ?? SITE_COLOUR[s.key as SiteKey];

const H = 240;
const dayLabel = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

/** One group of bars for each day, one bar for each website. */
export function BarChart({ sites, points, label, format, money = false, empty }: { sites: Site[]; points: Point[]; label: string; format: (v: number) => string; money?: boolean; empty: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(0);
  const [over, setOver] = useState<number | null>(null);
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setW(Math.floor(e.contentRect.width)));
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);

  const dates = [...new Set(points.map((p) => p.date))].sort();
  const value = (date: string, site: string) => points.find((p) => p.date === date && p.site === site)?.value ?? 0;
  if (!dates.length) return <div className="chart" ref={box}><p className="empty">{empty}</p></div>;

  const max = niceMax(Math.max(...points.map((p) => p.value)));
  const tick = (v: number) => `${money ? '₹' : ''}${v >= 1000 ? `${count(v / 1000)}K` : count(v)}`;
  const steps = max < 4 ? max : 4;
  const left = 12 + 8 * tick(max).length;
  const plotW = W - left - 8;
  const plotH = H - 36;
  const y = (v: number) => 10 + plotH - (v / max) * plotH;
  const band = plotW / dates.length;
  const bar = Math.max(1, Math.min(24, (band * 0.75) / sites.length - 2));
  const every = Math.max(1, Math.ceil(dates.length / Math.max(1, Math.floor(plotW / 56))));
  const shape = (x: number, v: number) => {
    const top = y(v);
    const r = Math.min(4, bar / 2, y(0) - top);
    return `M${x} ${y(0)}V${top + r}q0 ${-r} ${r} ${-r}h${bar - 2 * r}q${r} 0 ${r} ${r}V${y(0)}z`;
  };
  return (
    <div className="chart" ref={box} onPointerLeave={() => setOver(null)}>
      {W > 0 && (
        <svg width={W} height={H} role="img" aria-label={label}>
          {Array.from({ length: steps + 1 }, (_, i) => (max / steps) * i).map((v) => (
            <g key={v}><line x1={left} x2={W - 8} y1={y(v)} y2={y(v)} /><text x={left - 6} y={y(v) + 4} textAnchor="end">{tick(v)}</text></g>
          ))}
          {dates.map((date, i) => {
            const mid = left + i * band + band / 2;
            const start = mid - (sites.length * (bar + 2) - 2) / 2;
            return (
              <g key={date}>
                {sites.map((s, j) => value(date, s.key) > 0 && <path key={s.key} d={shape(start + j * (bar + 2), value(date, s.key))} fill={colour(s)} opacity={over === null || over === i ? 1 : 0.45} />)}
                {i % every === 0 && <text x={mid} y={H - 6} textAnchor="middle">{dayLabel(date)}</text>}
                <rect x={left + i * band} y={0} width={band} height={H} fill="transparent" onPointerEnter={() => setOver(i)} onPointerDown={() => setOver(i)} />
              </g>
            );
          })}
        </svg>
      )}
      {over !== null && dates[over] && (
        <div className="tip" style={{ top: 0, left: Math.min(Math.max(0, left + (over + 0.5) * band - 80), Math.max(0, W - 190)) }}>
          <b>{dayLabel(dates[over])}</b>
          {sites.map((s) => <div key={s.key} className="row"><i className="dot" style={{ background: colour(s) }} />{s.name}: {format(value(dates[over], s.key))}</div>)}
        </div>
      )}
    </div>
  );
}

export const Legend = ({ sites }: { sites: Site[] }) => (
  <div className="legend">{sites.map((s) => <span key={s.key}><i className="dot" style={{ background: colour(s) }} />{s.name}</span>)}</div>
);

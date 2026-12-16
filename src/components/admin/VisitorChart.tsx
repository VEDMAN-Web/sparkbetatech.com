'use client';
import { BarChart, Legend } from './BarChart';
import { count } from './marketing-format';

const SERIES = [{ key: 'people', name: 'People', colour: '#4F45DB' }, { key: 'views', name: 'Pages opened', colour: '#B9B4F2' }];

export function VisitorChart({ points }: { points: { date: string; people: number; views: number }[] }) {
  return (
    <section className="panel">
      <div className="panel-head"><h2>Day by day</h2><Legend sites={SERIES} /></div>
      <div className="pad"><BarChart sites={SERIES} points={points.flatMap((p) => [{ date: p.date, site: 'people', value: p.people }, { date: p.date, site: 'views', value: p.views }])} label="People and pages opened for each day" format={count} empty="No visits counted yet." /></div>
    </section>
  );
}

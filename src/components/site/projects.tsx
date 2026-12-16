import type { Project } from '@/cms/types';
import { tone } from '@/cms/fields';
import { Img } from './ui';

export const host = (url: string) => url.replace(/^https?:\/\//, '').replace(/\/$/, '');

/** Browser window with the phone beside it. */
export function Shots({ p, to = 'bg' }: { p: Project; to?: 'bg' | 'deep' }) {
  return (
    <span className="sh" style={{ background: `linear-gradient(140deg,${tone(p.tone).soft},${tone(p.tone)[to]})` }}>
      <span className="bw" style={p.phoneImage ? undefined : { right: 22 }}>
        <span><i /><i /><i /></span>
        <Img src={p.image} alt={`${p.name} website`} w={900} h={563} sizes="(max-width:980px) 320px, 420px" />
      </span>
      {p.phoneImage && <span className="phn"><Img src={p.phoneImage} alt={`${p.name} on a phone`} w={420} h={909} sizes="104px" /></span>}
    </span>
  );
}

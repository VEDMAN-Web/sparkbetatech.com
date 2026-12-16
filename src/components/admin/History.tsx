'use client';
import { useEffect, useState } from 'react';
import { formatTime } from '@/lib/admin/format';
import { call } from './api';
import { Dialog } from './Dialog';
import { useFeedback } from './Feedback';

type Version = { _id: string; by: string; at: string; action: string };

/** Earlier saved versions. Opening one puts it in the form. Nothing changes until you save. */
export function History({ of, id, onOpen, onClose }: { of: 'pages' | 'posts' | 'settings'; id: string; onOpen: (data: any) => void; onClose: () => void }) {
  const { fail, say } = useFeedback();
  const [versions, setVersions] = useState<Version[] | null>(null);
  const url = `history?of=${of}&ref=${id}`;
  useEffect(() => { call<Version[]>('GET', url).then(setVersions, (e) => { fail(e); onClose(); }); }, [url]); // eslint-disable-line react-hooks/exhaustive-deps
  const open = async (v: Version) => {
    try {
      onOpen((await call('GET', `${url}&id=${v._id}`)).data);
      onClose();
      say(`The version of ${formatTime(v.at)} is open. Save it to keep it.`);
    } catch (err) { fail(err); }
  };
  return (
    <Dialog title="Earlier versions" onClose={onClose}>
      <p className="muted small" style={{ marginBottom: 12 }}>The last 30 saves are kept. Opening one changes nothing until you save.</p>
      {versions && !versions.length && <p className="empty">No earlier versions yet. Every save adds one.</p>}
      <ul className="stack" style={{ gap: 8 }}>
        {versions?.map((v, i) => (
          <li key={v._id} className="item"><div className="item-head" style={{ paddingLeft: 16 }}>
            <div className="grow"><div className="item-name">{formatTime(v.at)}</div><div className="item-text cut">{v.by} {v.action.replace(/ (of|to)$/, '')}</div></div>
            {i === 0 ? <span className="pill">Newest</span> : <button type="button" className="btn sm" onClick={() => open(v)}>Open this version</button>}
          </div></li>
        ))}
      </ul>
    </Dialog>
  );
}

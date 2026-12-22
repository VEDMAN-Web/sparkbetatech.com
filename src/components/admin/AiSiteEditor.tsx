'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AI_SITE } from '@/lib/admin/ai-site-defs';
import { getPart, setPart } from '@/lib/admin/settings-defs';
import { call } from './api';
import { useFeedback, useSafeSave } from './Feedback';
import { Fields, type Values } from './Fields';
import { Help } from './Help';
import { History } from './History';
import { Top } from './Shell';
import { useUnsaved } from './useUnsaved';

/** The texts of ai.sparkbetatech.com. */
export function AiSiteEditor({ start, version }: { start: Values; version: number }) {
  const router = useRouter();
  const { say } = useFeedback();
  const safeSave = useSafeSave();
  const [texts, setTexts] = useState(start);
  const [saved, setSaved] = useState(() => JSON.stringify(start));
  const [base, setBase] = useState(version);
  const [tab, setTab] = useState(AI_SITE[0].key);
  const [history, setHistory] = useState(false);
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(texts) !== saved;
  useUnsaved(dirty);

  const group = AI_SITE.find((g) => g.key === tab)!;
  const save = async () => {
    setBusy(true);
    const done = await safeSave((force) => call('PUT', 'ai-site', { texts, base, force }));
    setBusy(false);
    if (!done) return;
    setBase(done.version);
    setSaved(JSON.stringify(texts));
    say('Saved. The AI site shows it now.');
    router.refresh();
  };
  return (
    <>
      <Top title="AI site" help="Change the words on ai.sparkbetatech.com. Visitors see your change as soon as you press Save.">
        <a className="btn" href="https://ai.sparkbetatech.com" target="_blank" rel="noreferrer">Open the AI site</a>
        <button type="button" className="btn" onClick={() => setHistory(true)}>Earlier versions</button>
        <button type="button" className="btn main" disabled={busy || !dirty} onClick={save}>Save</button>
      </Top>
      <main className="body narrow">
        <div className="tabs" role="tablist">{AI_SITE.map((g) => <button key={g.key} type="button" role="tab" aria-selected={g.key === tab} onClick={() => setTab(g.key)}>{g.label}</button>)}</div>
        {group.parts.map((part) => (
          <section key={`${tab}-${part.title}`} className="panel">
            <div className="panel-head"><h2>{part.title} <Help text={group.help} /></h2></div>
            <div className="pad"><Fields fields={part.fields} value={getPart(texts, part.path)} onChange={(v) => setTexts(setPart(texts, part.path, v))} /></div>
          </section>
        ))}
      </main>
      {history && <History of="settings" id="ai" onClose={() => setHistory(false)} onOpen={(data) => setTexts((t) => ({ ...t, ...data }))} />}
    </>
  );
}

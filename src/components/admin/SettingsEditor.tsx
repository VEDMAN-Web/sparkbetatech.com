'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { getPart, SETTINGS, setPart } from '@/lib/admin/settings-defs';
import { call } from './api';
import { useFeedback, useSafeSave } from './Feedback';
import { Fields, type Values } from './Fields';
import { Help } from './Help';
import { History } from './History';
import { MailAlerts } from './MailAlerts';
import { Top } from './Shell';
import { useUnsaved } from './useUnsaved';

export function SettingsEditor({ start, version, isOwner }: { start: Values; version: number; isOwner: boolean }) {
  const router = useRouter();
  const { say } = useFeedback();
  const safeSave = useSafeSave();
  const [settings, setSettings] = useState(start);
  const [saved, setSaved] = useState(() => JSON.stringify(start));
  const [base, setBase] = useState(version);
  const [tab, setTab] = useState<string>(SETTINGS[0].key);
  const [history, setHistory] = useState(false);
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(settings) !== saved;
  useUnsaved(dirty);

  const groups = SETTINGS.filter((g) => isOwner || !g.ownerOnly);
  const group = groups.find((g) => g.key === tab);
  const save = async () => {
    setBusy(true);
    const done = await safeSave((force) => call('PUT', 'settings', { settings, base, force }));
    setBusy(false);
    if (!done) return;
    setBase(done.version);
    setSaved(JSON.stringify(settings));
    say('Saved. The website shows it now.');
    router.refresh();
  };
  return (
    <>
      <Top title="Settings" help="Details that are used on every page of the website.">
        <button type="button" className="btn" onClick={() => setHistory(true)}>Earlier versions</button>
        <button type="button" className="btn main" disabled={busy || !dirty} onClick={save}>Save</button>
      </Top>
      <main className="body narrow">
        <div className="tabs" role="tablist">{groups.map((g) => <button key={g.key} type="button" role="tab" aria-selected={g.key === tab} onClick={() => setTab(g.key)}>{g.label}</button>)}{isOwner && <button type="button" role="tab" aria-selected={tab === 'mail'} onClick={() => setTab('mail')}>Email alerts</button>}</div>
        {tab === 'mail' && <MailAlerts />}
        {group?.parts.map((part) => (
          <section key={`${tab}-${part.title}`} className="panel">
            <div className="panel-head"><h2>{part.title} <Help text={group.help} /></h2></div>
            <div className="pad"><Fields fields={part.fields} value={getPart(settings, part.path)} onChange={(v) => setSettings(setPart(settings, part.path, v))} /></div>
          </section>
        ))}
      </main>
      {history && <History of="settings" id="site" onClose={() => setHistory(false)} onOpen={(data) => setSettings((s) => ({ ...s, ...data }))} />}
    </>
  );
}

'use client';
import { SECTION_LIST, SECTIONS } from '@/cms/sections';
import type { Section } from '@/cms/types';
import { isTop } from '@/lib/admin/page-kinds';
import { Dialog } from './Dialog';
import { Icon } from './Icon';
import { moved, Sortable } from './Sortable';

/** A few words that tell one section from another. */
function summary(s: Section) {
  const d = s.data;
  const text = [d.title, d.strong, d.lead].find((t) => t && t !== SECTIONS[s.type].label);
  const list = SECTIONS[s.type].fields.find((f) => (f.kind === 'list' || f.kind === 'lines') && d[f.key]?.length);
  const count = list && `${list.label}: ${d[list.key].length}`;
  return [text, count].filter(Boolean).join(' · ') || SECTIONS[s.type].help;
}

type Props = { sections: Section[]; onChange: (s: Section[]) => void; onOpen: (id: string) => void; onRemove: (index: number) => void };

export function SectionList({ sections, onChange, onOpen, onRemove }: Props) {
  const copy = (index: number) => {
    const twin = { ...structuredClone(sections[index]), id: crypto.randomUUID().slice(0, 8) };
    onChange(sections.toSpliced(index + 1, 0, twin));
  };
  const toggle = (index: number) => onChange(sections.map(({ hidden, ...s }, i) => (i === index ? (hidden ? s : { ...s, hidden: true }) : hidden ? { ...s, hidden } : s)));
  const first = sections.find((s) => !s.hidden)?.id;
  return (
    <div className="items">
      <Sortable ids={sections.map((s) => s.id)} names={sections.map((s) => SECTIONS[s.type].label)} onMove={(a, b) => onChange(moved(sections, a, b))}>
        {(id, { index, grip, arrows }) => {
          const s = sections[index];
          const { label } = SECTIONS[s.type];
          return (
            <div className={s.hidden ? 'item off section' : 'item section'} data-type={s.type}>
              <div className="item-head">
                {grip}
                <button type="button" className="item-open" onClick={() => onOpen(id)}>
                  <span className="item-name cut">{label}{s.hidden && ' (hidden)'}</span>
                  {isTop(s.type) && !s.hidden && id !== first ? <span className="item-text alert">Not shown. Move it to the first place.</span> : <span className="item-text cut">{summary(s)}</span>}
                </button>
                <div className="section-tools">
                  {arrows}
                  <button type="button" className="icon-btn" aria-label={s.hidden ? `Show ${label}` : `Hide ${label}`} title={s.hidden ? 'Show' : 'Hide'} onClick={() => toggle(index)}><Icon name={s.hidden ? 'eyeOff' : 'eye'} size={18} /></button>
                  <button type="button" className="icon-btn" aria-label={`Copy ${label}`} title="Copy" onClick={() => copy(index)}><Icon name="copy" size={18} /></button>
                  <button type="button" className="icon-btn danger" aria-label={`Delete ${label}`} title="Delete" onClick={() => onRemove(index)}><Icon name="trash" size={18} /></button>
                </div>
              </div>
            </div>
          );
        }}
      </Sortable>
    </div>
  );
}

const GROUPS = [...new Set(SECTION_LIST.map((s) => s.group))];

export function AddSection({ onAdd, onClose }: { onAdd: (type: string) => void; onClose: () => void }) {
  return (
    <Dialog title="Add a section" onClose={onClose} wide>
      <div className="stack" style={{ gap: 20 }}>
        {GROUPS.map((group) => (
          <section key={group} className="stack" style={{ gap: 8 }}>
            <h3>{group}</h3>
            <div className="add-grid">
              {SECTION_LIST.filter((s) => s.group === group).map((s) => (
                <button key={s.type} type="button" onClick={() => onAdd(s.type)}><span className="item-name">{s.label}</span><span className="item-text">{s.help}</span></button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </Dialog>
  );
}

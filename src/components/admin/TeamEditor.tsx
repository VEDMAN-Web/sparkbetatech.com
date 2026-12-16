'use client';
import { useState, type FormEvent, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { formatTime } from '@/lib/admin/format';
import { call } from './api';
import { Dialog } from './Dialog';
import { useFeedback } from './Feedback';
import { Icon } from './Icon';
import { Select, TextInput } from './Inputs';
import { More } from './More';
import { Top } from './Shell';

type Member = { _id: string; name: string; email: string; role: 'owner' | 'editor' | 'hr'; disabled?: boolean; lastLogin?: string };
const ROLES = [{ value: 'editor', label: 'Editor' }, { value: 'hr', label: 'HR' }, { value: 'owner', label: 'Owner' }] as const;
const NAME = { owner: 'Owner', editor: 'Editor', hr: 'HR' };
const ROLE_HELP = 'HR sees only Careers: vacancies and applications. Editors can change pages, posts and pictures and answer enquiries, but do not see applications. Owners can also manage the team and tracking codes, and delete enquiries.';
const PASSWORD_HELP = 'At least 10 characters. Give it to the person yourself. They can change it under their name in the menu.';

export function TeamEditor({ users, me, children }: { users: Member[]; me: string; children: ReactNode }) {
  const router = useRouter();
  const { say, fail, ask } = useFeedback();
  const [open, setOpen] = useState<'new' | Member | null>(null);
  const update = async (u: Member, body: object, done: string) => {
    try { await call('PATCH', `users/${u._id}`, body); say(done); router.refresh(); } catch (err) { fail(err); }
  };
  const switchOff = async (u: Member) => {
    if (await ask(`Switch off the login of ${u.name}?`, 'They are logged out at once and cannot log in until you switch it on again.', [{ label: 'Switch off', value: true, kind: 'danger' }])) update(u, { disabled: true }, 'Login switched off.');
  };
  return (
    <>
      <Top title="Team" help="People who can log in to this panel."><button type="button" className="btn main" onClick={() => setOpen('new')}><Icon name="plus" size={18} />Add a person</button></Top>
      <main className="body">
        <section className="panel">
          <table className="table fold">
            <thead><tr><th>Name</th><th>Role</th><th>Last login</th><th><span className="sr">Actions</span></th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u._id}>
                  <td><b>{u.name}</b>{u._id === me && <span className="muted"> (you)</span>}<div className="muted small cut">{u.email}</div></td>
                  <td><span className={u.disabled ? 'pill bad' : u.role === 'owner' ? 'pill brand' : 'pill'}>{u.disabled ? 'Switched off' : NAME[u.role]}</span></td>
                  <td className="muted small"><span className="only-small">Last login: </span>{u.lastLogin ? formatTime(u.lastLogin) : 'Not yet'}</td>
                  <td className="right">{u._id !== me && (
                    <div className="row" style={{ justifyContent: 'flex-end' }}><More>
                      <button type="button" onClick={() => setOpen(u)}><Icon name="lock" size={18} />Set a new password</button>
                      {ROLES.filter((r) => r.value !== u.role).map((r) => <button key={r.value} type="button" onClick={() => update(u, { role: r.value }, 'Role changed.')}><Icon name="id" size={18} />Make {r.value === 'hr' ? 'HR' : r.value}</button>)}
                      {u.disabled ? <button type="button" onClick={() => update(u, { disabled: false }, 'Login switched on.')}><Icon name="check" size={18} />Switch on the login</button>
                        : <button type="button" className="danger" onClick={() => switchOff(u)}><Icon name="close" size={18} />Switch off the login</button>}
                    </More></div>
                  )}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        {children}
      </main>
      {open === 'new' && <AddDialog onClose={() => setOpen(null)} onDone={() => { setOpen(null); say('Added. They can log in now.'); router.refresh(); }} />}
      {open && open !== 'new' && <NewPassword member={open} onClose={() => setOpen(null)} onSave={(password) => { update(open, { password }, `New password set for ${open.name}.`); setOpen(null); }} />}
    </>
  );
}

function AddDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { fail } = useFeedback();
  const [v, setV] = useState({ name: '', email: '', password: '', role: 'editor' });
  const set = (key: keyof typeof v) => (x: string) => setV({ ...v, [key]: x });
  const save = async (e: FormEvent) => {
    e.preventDefault();
    try { await call('POST', 'users', v); onDone(); } catch (err) { fail(err); }
  };
  return (
    <Dialog title="Add a person" onClose={onClose}>
      <form className="stack" onSubmit={save}>
        <TextInput label="Name" required autoFocus value={v.name} onChange={set('name')} />
        <TextInput label="Email" type="email" required autoComplete="off" value={v.email} onChange={set('email')} />
        <TextInput label="First password" required minLength={10} autoComplete="off" help={PASSWORD_HELP} value={v.password} onChange={set('password')} />
        <Select label="Role" help={ROLE_HELP} value={v.role} onChange={set('role')} options={ROLES} />
        <div className="row" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn main">Add</button></div>
      </form>
    </Dialog>
  );
}

function NewPassword({ member, onClose, onSave }: { member: Member; onClose: () => void; onSave: (password: string) => void }) {
  const [password, setPassword] = useState('');
  return (
    <Dialog title={`New password for ${member.name}`} onClose={onClose}>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); onSave(password); }}>
        <TextInput label="New password" required minLength={10} autoFocus autoComplete="off" help={PASSWORD_HELP} value={password} onChange={setPassword} />
        <div className="row" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn main">Set password</button></div>
      </form>
    </Dialog>
  );
}

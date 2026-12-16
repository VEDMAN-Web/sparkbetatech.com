'use client';
import { useState, type FormEvent, type ReactNode } from 'react';
import { call } from './api';
import { TextInput } from './Inputs';

function Gate({ title, text, button, path, body, children }: { title: string; text?: string; button: string; path: string; body: object; children: ReactNode }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await call('POST', path, body);
      location.href = '/admin';
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };
  return (
    <form className="panel" onSubmit={submit}>
      <img src="/admin/logo.svg" alt="SparkBeta Tech" width={161} height={44} />
      <div><h1>{title}</h1>{text && <p className="muted small">{text}</p>}</div>
      {children}
      {error && <p className="note bad" role="alert">{error}</p>}
      <button className="btn main" disabled={busy}>{busy ? 'One moment…' : button}</button>
    </form>
  );
}

export function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  return (
    <Gate title="Log in" button="Log in" path="login" body={{ email, password }}>
      <TextInput label="Email" type="email" autoComplete="username" required value={email} onChange={setEmail} autoFocus />
      <TextInput label="Password" type="password" autoComplete="current-password" required value={password} onChange={setPassword} help="If you forgot it, the owner can set a new one for you under Team." />
    </Gate>
  );
}

export function SetupForm({ token }: { token: string }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  return (
    <Gate title="Make the owner login" text="This is done once. You can add your team after it." button="Make my login" path="setup" body={{ token, name, email, password }}>
      <TextInput label="Your name" autoComplete="name" required value={name} onChange={setName} autoFocus />
      <TextInput label="Email" type="email" autoComplete="username" required value={email} onChange={setEmail} />
      <TextInput label="Password" type="password" autoComplete="new-password" required minLength={10} value={password} onChange={setPassword} help="At least 10 characters. A short sentence is easy to remember and hard to guess." />
    </Gate>
  );
}

'use client';
import { useState, type FormEvent } from 'react';
import { call } from './api';
import { useFeedback } from './Feedback';
import { TextInput } from './Inputs';

export function PasswordForm() {
  const { say, fail } = useFeedback();
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const save = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await call('POST', 'password', { current, password });
      setCurrent('');
      setPassword('');
      say('Your password is changed. Other devices are logged out.');
    } catch (err) { fail(err); }
  };
  return (
    <form className="panel" onSubmit={save}>
      <div className="panel-head"><h2>Change password</h2><button className="btn main sm">Save password</button></div>
      <div className="pad stack">
        <TextInput label="Current password" type="password" autoComplete="current-password" required value={current} onChange={setCurrent} />
        <TextInput label="New password" type="password" autoComplete="new-password" required minLength={10} value={password} onChange={setPassword} help="At least 10 characters. A short sentence is easy to remember and hard to guess." />
      </div>
    </form>
  );
}

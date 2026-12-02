import { FormEvent, useState } from 'react';
import { api } from '../api';
import { useApp } from '../app-context';
import { Field } from '../components/ui';
import type { User } from '../types';
import { errMsg } from '../util';

export function LoginPage() {
  const { signIn } = useApp();
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body = mode === 'register' ? { email, password, name } : { email, password };
      const r = await api<{ token: string; user: User }>(`/auth/${mode}`, { body });
      await signIn(r.token, r.user);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card card">
        <div className="brand auth-brand">
          <span className="logo" aria-hidden />
          <span className="brand-name">Statusly</span>
        </div>
        <p className="muted">Plan a week of Status and Story posts in one sitting. Post each one in a tap.</p>
        <form onSubmit={submit} className="stack">
          {mode === 'register' && (
            <Field label="Your name">
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            </Field>
          )}
          <Field label="Email">
            <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </Field>
          <Field label="Password" hint={mode === 'register' ? 'At least 8 characters' : undefined}>
            <input
              className="input"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            />
          </Field>
          {error && <p className="field-error" role="alert">{error}</p>}
          <button className="btn primary block" disabled={busy}>
            {mode === 'register' ? 'Create account' : 'Sign in'}
          </button>
        </form>
        <p className="small center">
          {mode === 'register' ? 'Already have an account? ' : 'New to Statusly? '}
          <button className="link" onClick={() => setMode(mode === 'register' ? 'login' : 'register')}>
            {mode === 'register' ? 'Sign in' : 'Create an account'}
          </button>
        </p>
      </div>
    </div>
  );
}

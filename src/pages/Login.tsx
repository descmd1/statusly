import { FormEvent, useState } from 'react';
import { api, Session } from '../api';
import { useApp } from '../app-context';
import { Field } from '../components/ui';
import type { User } from '../types';
import { errMsg } from '../util';

type Mode = 'login' | 'register' | 'forgot';

export function LoginPage() {
  const { signIn } = useApp();
  const [mode, setMode] = useState<Mode>('register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  function switchMode(m: Mode) {
    setMode(m);
    setError(null);
    setResetSent(false);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === 'forgot') {
        await api('/auth/forgot', { body: { email } });
        setResetSent(true);
        return;
      }
      const body = mode === 'register' ? { email, password, name } : { email, password };
      const { user, ...session } = await api<Session & { user: User }>(`/auth/${mode}`, { body });
      await signIn(session, user);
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
        {mode === 'forgot' ? (
          <p className="muted">Enter your account email and we'll send you a link to choose a new password.</p>
        ) : (
          <p className="muted">Plan a week of Status and Story posts in one sitting. Post each one in a tap.</p>
        )}

        {mode === 'forgot' && resetSent ? (
          <p role="status">
            If <strong>{email}</strong> has a Statusly account, a reset link is on its way. It works for 1 hour; check your spam folder if it
            doesn't arrive.
          </p>
        ) : (
          <form onSubmit={submit} className="stack">
            {mode === 'register' && (
              <Field label="Your name">
                <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
              </Field>
            )}
            <Field label="Email">
              <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </Field>
            {mode !== 'forgot' && (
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
            )}
            {mode === 'login' && (
              <p className="small">
                <button type="button" className="link" onClick={() => switchMode('forgot')}>
                  Forgot password?
                </button>
              </p>
            )}
            {error && (
              <p className="field-error" role="alert">
                {error}
              </p>
            )}
            <button className="btn primary block" disabled={busy}>
              {mode === 'register' ? 'Create account' : mode === 'login' ? 'Sign in' : 'Send reset link'}
            </button>
          </form>
        )}

        <p className="small center">
          {mode === 'forgot' ? (
            <button className="link" onClick={() => switchMode('login')}>
              Back to sign in
            </button>
          ) : (
            <>
              {mode === 'register' ? 'Already have an account? ' : 'New to Statusly? '}
              <button className="link" onClick={() => switchMode(mode === 'register' ? 'login' : 'register')}>
                {mode === 'register' ? 'Sign in' : 'Create an account'}
              </button>
            </>
          )}
        </p>
      </div>
    </div>
  );
}

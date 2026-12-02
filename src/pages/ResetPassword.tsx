import { FormEvent, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { Field } from '../components/ui';
import { errMsg } from '../util';

/** Opened from the password reset email: /reset-password?token=… */
export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password !== confirmPw) {
      setError("The passwords don't match");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api('/auth/reset', { body: { token, password } });
      setDone(true);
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
        {!token ? (
          <p>This reset link is incomplete. Open the link from your email again, or ask for a new one.</p>
        ) : done ? (
          <div className="stack">
            <p>Your password has been changed. You've been signed out on all devices.</p>
            <button className="btn primary block" onClick={() => navigate('/', { replace: true })}>
              Sign in
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="stack">
            <h1 className="card-title">Choose a new password</h1>
            <Field label="New password" hint="At least 8 characters">
              <input
                className="input"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                autoFocus
              />
            </Field>
            <Field label="Confirm new password">
              <input
                className="input"
                type="password"
                required
                minLength={8}
                value={confirmPw}
                onChange={(e) => setConfirmPw(e.target.value)}
                autoComplete="new-password"
              />
            </Field>
            {error && (
              <p className="field-error" role="alert">
                {error}
              </p>
            )}
            <button className="btn primary block" disabled={busy}>
              Change password
            </button>
          </form>
        )}
        {!done && (
          <p className="small center">
            <button className="link" onClick={() => navigate('/', { replace: true })}>
              Back to sign in
            </button>
          </p>
        )}
      </div>
    </div>
  );
}

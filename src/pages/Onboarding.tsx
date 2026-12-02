import { FormEvent, useState } from 'react';
import { api } from '../api';
import { useApp } from '../app-context';
import { Field } from '../components/ui';
import type { Business } from '../types';
import { errMsg } from '../util';

export function OnboardingPage() {
  const { reloadBusinesses, selectBusiness, signOut } = useApp();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const biz = await api<Business>('/businesses', { body: { name } });
      selectBusiness(biz.id);
      await reloadBusinesses();
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card card">
        <h1>What's your business called?</h1>
        <p className="muted">You can add more businesses later if you manage several brands.</p>
        <form onSubmit={submit} className="stack">
          <Field label="Business name">
            <input className="input" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Ada's Closet" autoFocus />
          </Field>
          {error && <p className="field-error">{error}</p>}
          <button className="btn primary block" disabled={busy || !name.trim()}>
            Continue
          </button>
        </form>
        <div className="note">
          <strong>How posting works:</strong> Statusly plans and queues your posts. When one is due, you tap <em>Share</em> and pick WhatsApp
          Status, Instagram Story and so on. Nothing is posted to your accounts without you.
        </div>
        <button className="link small center" onClick={signOut}>
          Sign out
        </button>
      </div>
    </div>
  );
}

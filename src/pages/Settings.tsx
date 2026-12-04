import { FormEvent, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useApp } from '../app-context';
import { DeviceSetup } from '../components/DeviceSetup';
import { Field } from '../components/ui';
import type { Business, User } from '../types';
import { errMsg } from '../util';

const COLORS = ['#16a34a', '#2563eb', '#db2777', '#ea580c', '#7c3aed', '#0891b2', '#ca8a04', '#475569'];
const ZONES = ['Africa/Lagos', 'Africa/Accra', 'Africa/Nairobi', 'Africa/Johannesburg', 'Africa/Cairo', 'Europe/London', 'America/New_York', 'UTC'];

type Draft = { id?: string; name: string; color: string; timezone: string };

/** FR-1 Businesses, plus account basics. */
export function SettingsPage() {
  const { user, businesses, business, selectBusiness, reloadBusinesses, signOut, updateUser, toast } = useApp();
  const [params, setParams] = useSearchParams();
  const [draft, setDraft] = useState<Draft | null>(params.get('new') ? { name: '', color: COLORS[1], timezone: 'Africa/Lagos' } : null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setBusy(true);
    setError(null);
    try {
      const { id, ...body } = draft;
      const saved = await api<Business>(id ? `/businesses/${id}` : '/businesses', { method: id ? 'PUT' : 'POST', body });
      await reloadBusinesses();
      if (!id) selectBusiness(saved.id);
      setDraft(null);
      setParams({});
      toast(id ? 'Business updated' : `Switched to ${saved.name}`);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  async function setReminders(remindersEnabled: boolean) {
    try {
      const { user: u } = await api<{ user: User }>('/auth/me', { method: 'PUT', body: { remindersEnabled } });
      updateUser(u);
      toast(remindersEnabled ? 'Email reminders on' : 'Email reminders off');
    } catch (err) {
      toast(errMsg(err), 'error');
    }
  }

  async function remove(x: Business) {
    const typed = prompt(`This permanently deletes ${x.name} with all its media, posts, sequences and results.\n\nType the business name to confirm:`);
    if (typed?.trim() !== x.name) return;
    try {
      await api(`/businesses/${x.id}`, { method: 'DELETE' });
      const list = await reloadBusinesses();
      if (list[0]) selectBusiness(list[0].id);
      toast(`${x.name} deleted`);
    } catch (err) {
      toast(errMsg(err), 'error');
    }
  }

  return (
    <div className="page">
      <div className="page-head">
        <h1>Businesses</h1>
        <button className="btn primary" onClick={() => setDraft({ name: '', color: COLORS[businesses.length % COLORS.length], timezone: 'Africa/Lagos' })}>
          + New business
        </button>
      </div>

      <ul className="stack list-reset">
        {businesses.map((x) => (
          <li key={x.id} className={`card account-row ${x.id === business?.id ? 'current' : ''}`}>
            <span className="biz-dot lg" style={{ background: x.color }} aria-hidden />
            <div className="grow">
              <strong>{x.name}</strong>
              <div className="small muted">{x.timezone}</div>
            </div>
            {x.id === business?.id ? (
              <span className="small text-ok">Active</span>
            ) : (
              <button className="btn sm" onClick={() => selectBusiness(x.id)}>
                Switch
              </button>
            )}
            <button className="btn ghost sm" onClick={() => setDraft({ ...x })}>
              Edit
            </button>
            <button className="btn ghost sm" onClick={() => remove(x)}>
              Delete
            </button>
          </li>
        ))}
      </ul>

      {draft && (
        <form className="card stack section" onSubmit={save}>
          <h2 className="card-title">{draft.id ? 'Edit business' : 'New business'}</h2>
          <Field label="Name">
            <input className="input" required value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} autoFocus />
          </Field>
          <div>
            <span className="field-label">Colour</span>
            <div className="chips">
              {COLORS.map((c) => (
                <button
                  type="button"
                  key={c}
                  className={`swatch ${draft.color === c ? 'on' : ''}`}
                  style={{ background: c }}
                  aria-label={`Colour ${c}`}
                  aria-pressed={draft.color === c}
                  onClick={() => setDraft({ ...draft, color: c })}
                />
              ))}
            </div>
          </div>
          <Field label="Time zone" hint="All post times use this time zone">
            <select className="input" value={draft.timezone} onChange={(e) => setDraft({ ...draft, timezone: e.target.value })}>
              {[...new Set([draft.timezone, ...ZONES])].map((z) => (
                <option key={z} value={z}>
                  {z === 'Africa/Lagos' ? 'Africa/Lagos (WAT, UTC+1)' : z}
                </option>
              ))}
            </select>
          </Field>
          {error && <p className="field-error">{error}</p>}
          <div className="row">
            <button className="btn primary" disabled={busy}>
              Save
            </button>
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                setDraft(null);
                setParams({});
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <DeviceSetup />

      <section className="section card stack">
        <h2 className="card-title">Your account</h2>
        <p className="small">
          Signed in as <strong>{user?.email}</strong>
        </p>
        <label className="check">
          <input type="checkbox" checked={!!user?.remindersEnabled} onChange={(e) => setReminders(e.target.checked)} /> Email me when a post is due
        </label>
        <div>
          <button className="btn" onClick={signOut}>
            Sign out
          </button>
        </div>
      </section>
    </div>
  );
}

import { FormEvent, useState } from 'react';
import { api } from '../api';
import { useApp } from '../app-context';
import { Empty, Field, PlatformBadge } from '../components/ui';
import type { Account, Platform } from '../types';
import { errMsg, PLATFORM_LIST, PLATFORMS } from '../util';

/** FR-2 Linked accounts */
export function AccountsPage() {
  const { b, accounts, reloadAccounts, toast } = useApp();
  const [platform, setPlatform] = useState<Platform>('whatsapp');
  const [handle, setHandle] = useState('');
  const [isDefault, setIsDefault] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api(b('/accounts'), { body: { platform, handle, isDefault } });
      await reloadAccounts();
      setHandle('');
      toast(`${PLATFORMS[platform].label} account added`);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  async function toggleDefault(a: Account) {
    try {
      await api(b(`/accounts/${a.id}`), { method: 'PUT', body: { platform: a.platform, handle: a.handle, isDefault: !a.isDefault } });
      await reloadAccounts();
    } catch (err) {
      toast(errMsg(err), 'error');
    }
  }

  async function remove(a: Account) {
    if (!confirm(`Remove ${PLATFORMS[a.platform].label} · ${a.handle}? It will be taken off all scheduled posts and sequences.`)) return;
    try {
      await api(b(`/accounts/${a.id}`), { method: 'DELETE' });
      await reloadAccounts();
      toast('Account removed');
    } catch (err) {
      toast(errMsg(err), 'error');
    }
  }

  const isPhone = platform === 'whatsapp' || platform === 'whatsapp_business';

  return (
    <div className="page">
      <div className="page-head">
        <h1>Linked accounts</h1>
      </div>

      <div className="note">
        In this version you post by tapping <strong>Share</strong> and choosing the app. Statusly doesn't need your passwords. Automatic posting to
        Instagram and Facebook Stories is planned; WhatsApp has no Status API, so WhatsApp stays one-tap.
      </div>

      <form className="card stack" onSubmit={add}>
        <h2 className="card-title">Add an account</h2>
        <div className="row wrap">
          <Field label="Platform">
            <select className="input" value={platform} onChange={(e) => setPlatform(e.target.value as Platform)}>
              {PLATFORM_LIST.map((p) => (
                <option key={p} value={p}>
                  {PLATFORMS[p].label}
                </option>
              ))}
            </select>
          </Field>
          <Field label={isPhone ? 'Phone number' : 'Handle'}>
            <input
              className="input"
              required
              value={handle}
              type={isPhone ? 'tel' : 'text'}
              placeholder={isPhone ? '+234 803 000 0000' : '@yourshop'}
              onChange={(e) => setHandle(e.target.value)}
            />
          </Field>
        </div>
        <label className="check">
          <input type="checkbox" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} /> Default: pre-select on new posts
        </label>
        {error && <p className="field-error">{error}</p>}
        <div>
          <button className="btn primary" disabled={busy}>
            Add account
          </button>
        </div>
      </form>

      {!accounts.length ? (
        <Empty title="No accounts yet">
          <p>Add each WhatsApp number or social handle you post to. You can add several per platform.</p>
        </Empty>
      ) : (
        <ul className="stack list-reset">
          {accounts.map((a) => (
            <li key={a.id} className="card account-row">
              <PlatformBadge platform={a.platform} />
              <strong className="grow">{a.handle}</strong>
              <label className="check small">
                <input type="checkbox" checked={a.isDefault} onChange={() => toggleDefault(a)} /> Default
              </label>
              <button className="btn ghost sm" onClick={() => remove(a)}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

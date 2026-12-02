import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useApp } from '../app-context';
import { Empty, Field, Modal } from '../components/ui';
import { copyText } from '../share';
import type { Caption } from '../types';
import { composeCaption, errMsg } from '../util';

const blank = { title: '', text: '', price: '', phone: '' };

/** FR-4 Captions: reusable text with price and phone number. */
export function CaptionsPage() {
  const { b, captions, reloadCaptions, toast } = useApp();
  const navigate = useNavigate();
  const [editing, setEditing] = useState<(Omit<Caption, 'id'> & { id?: string }) | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    setError(null);
    try {
      const { id, ...body } = editing;
      await api(id ? b(`/captions/${id}`) : b('/captions'), { method: id ? 'PUT' : 'POST', body });
      await reloadCaptions();
      setEditing(null);
      toast('Caption saved');
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove(c: Caption) {
    if (!confirm(`Delete “${c.title}”?`)) return;
    try {
      await api(b(`/captions/${c.id}`), { method: 'DELETE' });
      await reloadCaptions();
    } catch (err) {
      toast(errMsg(err), 'error');
    }
  }

  return (
    <div className="page">
      <div className="page-head">
        <h1>Captions</h1>
        <button className="btn primary" onClick={() => setEditing({ ...blank })}>
          + New caption
        </button>
      </div>

      {!captions.length ? (
        <Empty title="No saved captions">
          <p>Save your usual text with price and phone number so every post is ready without retyping.</p>
        </Empty>
      ) : (
        <ul className="caption-grid list-reset">
          {captions.map((c) => (
            <li key={c.id} className="card caption-card">
              <strong>{c.title}</strong>
              <p className="caption-text">{composeCaption(c)}</p>
              <div className="row wrap">
                <button className="btn sm" onClick={async () => toast((await copyText(composeCaption(c))) ? 'Copied' : 'Copy failed', 'ok')}>
                  Copy
                </button>
                <button className="btn sm primary" onClick={() => navigate(`/posts/new?caption=${c.id}`)}>
                  Post with this
                </button>
                <button className="btn ghost sm" onClick={() => setEditing({ ...c })}>
                  Edit
                </button>
                <button className="btn ghost sm" onClick={() => remove(c)}>
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <Modal title={editing.id ? 'Edit caption' : 'New caption'} onClose={() => setEditing(null)}>
          <form className="stack" onSubmit={save}>
            <Field label="Name" hint="Only you see this, e.g. “Ankara dresses”">
              <input className="input" required value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} autoFocus />
            </Field>
            <Field label="Text">
              <textarea className="input" rows={4} value={editing.text} onChange={(e) => setEditing({ ...editing, text: e.target.value })} />
            </Field>
            <div className="row">
              <Field label="Price">
                <input className="input" value={editing.price} placeholder="₦15,000" onChange={(e) => setEditing({ ...editing, price: e.target.value })} />
              </Field>
              <Field label="Phone">
                <input className="input" type="tel" value={editing.phone} placeholder="0803 000 0000" onChange={(e) => setEditing({ ...editing, phone: e.target.value })} />
              </Field>
            </div>
            {(editing.text || editing.price || editing.phone) && (
              <div className="preview">
                <span className="field-label">Preview</span>
                <p className="caption-text">{composeCaption(editing)}</p>
              </div>
            )}
            {error && <p className="field-error">{error}</p>}
            <div className="modal-actions">
              <button type="button" className="btn ghost" onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button className="btn primary" disabled={busy}>
                Save
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

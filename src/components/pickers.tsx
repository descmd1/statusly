import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../app-context';
import type { Media } from '../types';
import { composeCaption, PLATFORMS } from '../util';
import { Modal, Thumb } from './ui';

/** FR-2: choose target accounts; defaults are pre-selected by the editors. */
export function AccountPicker({ value, onChange }: { value: string[]; onChange: (ids: string[]) => void }) {
  const { accounts } = useApp();
  if (!accounts.length) {
    return (
      <p className="muted small">
        No linked accounts yet. <Link to="/accounts">Add your WhatsApp or Instagram</Link> so posts show which account they go to.
      </p>
    );
  }
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  return (
    <div className="chips" role="group" aria-label="Accounts">
      {accounts.map((a) => (
        <button
          type="button"
          key={a.id}
          className={`chip account-chip ${value.includes(a.id) ? 'on' : ''}`}
          aria-pressed={value.includes(a.id)}
          onClick={() => toggle(a.id)}
          style={{ ['--badge' as string]: PLATFORMS[a.platform].color }}
        >
          <span className="dot" aria-hidden />
          {PLATFORMS[a.platform].short} · {a.handle}
        </button>
      ))}
    </div>
  );
}

/** Insert a saved caption into a text field (FR-4). */
export function CaptionInsert({ onInsert }: { onInsert: (text: string) => void }) {
  const { captions } = useApp();
  if (!captions.length) return null;
  return (
    <select
      className="input input-sm"
      value=""
      aria-label="Insert saved caption"
      onChange={(e) => {
        const c = captions.find((x) => x.id === e.target.value);
        if (c) onInsert(composeCaption(c));
      }}
    >
      <option value="">Insert saved caption…</option>
      {captions.map((c) => (
        <option key={c.id} value={c.id}>
          {c.title}
        </option>
      ))}
    </select>
  );
}

/** Pick media from the library, in the order tapped. */
export function MediaPicker({
  title = 'Choose media',
  initial = [],
  onDone,
  onClose,
}: {
  title?: string;
  initial?: string[];
  onDone: (ids: string[]) => void;
  onClose: () => void;
}) {
  const { media } = useApp();
  const [picked, setPicked] = useState<string[]>(initial);
  const [filter, setFilter] = useState<'all' | 'unposted'>('all');
  const list = useMemo(() => (filter === 'unposted' ? media.filter((m) => !m.posted) : media), [media, filter]);
  const toggle = (m: Media) => setPicked((p) => (p.includes(m.id) ? p.filter((x) => x !== m.id) : [...p, m.id]));
  return (
    <Modal title={title} onClose={onClose} wide>
      {!media.length ? (
        <p className="muted">
          Your library is empty. <Link to="/library">Upload photos or videos</Link> first.
        </p>
      ) : (
        <>
          <div className="row between">
            <div className="chips">
              <button type="button" className={`chip ${filter === 'all' ? 'on' : ''}`} onClick={() => setFilter('all')}>
                All
              </button>
              <button type="button" className={`chip ${filter === 'unposted' ? 'on' : ''}`} onClick={() => setFilter('unposted')}>
                Not yet posted
              </button>
            </div>
            <span className="muted small">{picked.length} selected</span>
          </div>
          <div className="media-grid picker-grid">
            {list.map((m) => {
              const idx = picked.indexOf(m.id);
              return (
                <button type="button" key={m.id} className={`media-tile ${idx >= 0 ? 'selected' : ''}`} onClick={() => toggle(m)} aria-pressed={idx >= 0}>
                  <Thumb media={m} size="lg" />
                  {idx >= 0 && <span className="pick-order">{idx + 1}</span>}
                </button>
              );
            })}
          </div>
        </>
      )}
      <div className="modal-actions">
        <button className="btn ghost" onClick={onClose}>
          Cancel
        </button>
        <button className="btn primary" onClick={() => onDone(picked)}>
          Use {picked.length || ''} item{picked.length === 1 ? '' : 's'}
        </button>
      </div>
    </Modal>
  );
}

/** Ordered media list with reorder/remove (FR-5 "media (ordered)"). */
export function MediaOrderList({ ids, onChange, onAdd }: { ids: string[]; onChange: (ids: string[]) => void; onAdd: () => void }) {
  const { media } = useApp();
  const byId = useMemo(() => new Map(media.map((m) => [m.id, m])), [media]);
  const move = (i: number, d: number) => {
    const next = [...ids];
    const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <div className="order-list">
      {ids.map((id, i) => (
        <div className="order-item" key={id}>
          <Thumb media={byId.get(id)} size="md" />
          <div className="order-actions">
            <button type="button" className="btn ghost icon sm" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move earlier">
              ←
            </button>
            <button type="button" className="btn ghost icon sm" onClick={() => move(i, 1)} disabled={i === ids.length - 1} aria-label="Move later">
              →
            </button>
            <button type="button" className="btn ghost icon sm" onClick={() => onChange(ids.filter((x) => x !== id))} aria-label="Remove">
              ✕
            </button>
          </div>
        </div>
      ))}
      <button type="button" className="order-add" onClick={onAdd}>
        + Add media
      </button>
    </div>
  );
}

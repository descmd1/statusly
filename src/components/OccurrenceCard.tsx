import { FormEvent, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useApp } from '../app-context';
import { prefetch, shareItem } from '../share';
import type { Log, Occurrence } from '../types';
import { errMsg, fmtTime, PLATFORMS, relDay } from '../util';
import { PlatformBadge, ThumbStrip } from './ui';

/** One scheduled item for one account, with Share / Mark posted / results (FR-8, FR-10). */
export function OccurrenceCard({
  occ,
  today,
  mode,
  onChange,
  focused = false,
}: {
  occ: Occurrence;
  today: string;
  mode: 'ready' | 'upcoming' | 'posted';
  onChange: () => void;
  /** Opened from a reminder: scrolled into view and highlighted. */
  focused?: boolean;
}) {
  const { media, b, toast } = useApp();
  const byId = useMemo(() => new Map(media.map((m) => [m.id, m])), [media]);
  const items = occ.mediaIds.map((id) => byId.get(id)).filter((m): m is NonNullable<typeof m> => !!m);
  const [busy, setBusy] = useState(false);
  const [askResults, setAskResults] = useState(false);
  const [log, setLog] = useState<Log | null>(occ.log);
  const overdue = mode === 'ready' && occ.date < today;
  const editHref = occ.source === 'post' ? `/posts/${occ.ref}` : `/sequences/${occ.ref}`;

  async function share() {
    setBusy(true);
    try {
      const r = await shareItem(items, occ.caption, occ.platform);
      if (r === 'retry') toast('Ready. Tap Share again to open the share sheet.');
      if (r === 'fallback') {
        const where = occ.platform ? PLATFORMS[occ.platform].label : 'the app';
        toast(`Caption copied and media downloaded. Paste them into ${where}.`);
      }
    } catch (e) {
      toast(errMsg(e), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function markPosted() {
    setBusy(true);
    try {
      const l = await api<Log>(b('/logs'), { body: { key: occ.key, date: occ.date } });
      setLog(l);
      setAskResults(true);
    } catch (e) {
      toast(errMsg(e), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function undo() {
    if (!log) return;
    setBusy(true);
    try {
      await api(b(`/logs/${encodeURIComponent(log.id)}`), { method: 'DELETE' });
      setLog(null);
      setAskResults(false);
      onChange();
    } catch (e) {
      toast(errMsg(e), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <article
      id={`occ-${occ.logId}`}
      className={`occ card ${overdue ? 'overdue' : ''} ${focused ? 'focused' : ''}`}
      onPointerEnter={() => mode === 'ready' && prefetch(items)} onFocus={() => mode === 'ready' && prefetch(items)}>
      <ThumbStrip ids={occ.mediaIds} mediaById={byId} />
      <div className="occ-body">
        <div className="occ-meta">
          <PlatformBadge platform={occ.platform} handle={occ.handle} />
          <span className={`occ-time ${overdue ? 'text-warn' : ''}`}>
            {relDay(occ.date, today)} · {fmtTime(occ.time)}
            {overdue && ' · overdue'}
          </span>
        </div>
        <Link to={editHref} className="occ-title">
          {occ.title}
        </Link>
        {occ.caption && <p className="occ-caption">{occ.caption}</p>}

        {log ? (
          <div className="occ-actions">
            <span className="posted-tag">✓ Posted</span>
            {!askResults && <ResultsSummary log={log} onEdit={() => setAskResults(true)} />}
            <button className="btn ghost sm" onClick={undo} disabled={busy}>
              Undo
            </button>
          </div>
        ) : (
          <div className="occ-actions">
            <button className="btn primary" onClick={share} disabled={busy} autoFocus={focused}>
              Share
            </button>
            <button className="btn" onClick={markPosted} disabled={busy}>
              Mark posted
            </button>
          </div>
        )}
        {log && askResults && (
          <ResultsForm
            log={log}
            onSaved={(l) => {
              setLog(l);
              setAskResults(false);
              onChange();
            }}
            onSkip={() => {
              setAskResults(false);
              onChange();
            }}
          />
        )}
      </div>
    </article>
  );
}

function ResultsSummary({ log, onEdit }: { log: Log; onEdit: () => void }) {
  const has = log.views !== null || log.replies !== null || log.orders !== null;
  return (
    <button className="btn ghost sm" onClick={onEdit}>
      {has ? `${log.views ?? 0} views · ${log.replies ?? 0} replies · ${log.orders ?? 0} orders` : 'Add results'}
    </button>
  );
}

/** Quick results entry right after Mark posted (PRD risk mitigation). Views first, the rest optional. */
export function ResultsForm({ log, onSaved, onSkip }: { log: Log; onSaved: (l: Log) => void; onSkip: () => void }) {
  const { b, toast } = useApp();
  const [views, setViews] = useState(log.views?.toString() ?? '');
  const [replies, setReplies] = useState(log.replies?.toString() ?? '');
  const [orders, setOrders] = useState(log.orders?.toString() ?? '');
  const [busy, setBusy] = useState(false);
  const num = (s: string) => (s.trim() === '' ? null : Math.max(0, Math.floor(Number(s)) || 0));

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const l = await api<Log>(b(`/logs/${encodeURIComponent(log.id)}`), {
        method: 'PUT',
        body: { views: num(views), replies: num(replies), orders: num(orders) },
      });
      onSaved(l);
    } catch (err) {
      toast(errMsg(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="results-form" onSubmit={save}>
      <p className="small muted">How did it do? You can add this later.</p>
      <div className="results-fields">
        <label>
          <span>Views</span>
          <input className="input" inputMode="numeric" pattern="[0-9]*" value={views} onChange={(e) => setViews(e.target.value)} autoFocus />
        </label>
        <label>
          <span>Replies</span>
          <input className="input" inputMode="numeric" pattern="[0-9]*" value={replies} onChange={(e) => setReplies(e.target.value)} />
        </label>
        <label>
          <span>Orders</span>
          <input className="input" inputMode="numeric" pattern="[0-9]*" value={orders} onChange={(e) => setOrders(e.target.value)} />
        </label>
      </div>
      <div className="row">
        <button className="btn primary sm" disabled={busy}>
          Save results
        </button>
        <button type="button" className="btn ghost sm" onClick={onSkip}>
          Later
        </button>
      </div>
    </form>
  );
}

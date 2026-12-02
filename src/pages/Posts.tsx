import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useApp } from '../app-context';
import { Empty, PlatformBadge, Spinner, ThumbStrip } from '../components/ui';
import { useLoad } from '../hooks';
import type { Post } from '../types';
import { errMsg, fmtDate, fmtTime, repeatSummary, todayIn } from '../util';

/** All scheduled posts, so recurring ones can be found and edited. */
export function PostsPage() {
  const { b, business, media, accounts, toast } = useApp();
  const { data, loading, error, reload } = useLoad<Post[]>(b('/posts'));
  const byId = useMemo(() => new Map(media.map((m) => [m.id, m])), [media]);
  const accById = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  const today = todayIn(business?.timezone ?? 'Africa/Lagos');

  if (loading && !data) return <Spinner />;
  if (error) return <p className="field-error">{error}</p>;

  const active = (data ?? []).filter((p) => p.repeat !== 'once' ? !p.until || p.until >= today : p.date >= today);
  const past = (data ?? []).filter((p) => !active.includes(p));

  async function togglePause(p: Post) {
    try {
      await api(b(`/posts/${p.id}`), { method: 'PUT', body: { ...p, paused: !p.paused } });
      reload();
    } catch (e) {
      toast(errMsg(e), 'error');
    }
  }

  const row = (p: Post) => (
    <li key={p.id} className="card post-row">
      <ThumbStrip ids={p.mediaIds} mediaById={byId} max={3} />
      <div className="post-row-body">
        <Link to={`/posts/${p.id}`} className="occ-title">
          {p.campaign || p.caption.split('\n')[0] || 'Post'}
        </Link>
        <span className="small muted">
          {fmtDate(p.date)} · {p.spread ? `${fmtTime(p.spread.from)}–${fmtTime(p.spread.to)}` : fmtTime(p.time)} · {repeatSummary(p)}
        </span>
        <div className="row wrap">
          {p.accounts.map((id) => {
            const a = accById.get(id);
            return a ? <PlatformBadge key={id} platform={a.platform} /> : null;
          })}
          {p.paused && <span className="badge muted-badge">Paused</span>}
        </div>
      </div>
      {p.repeat !== 'once' && (
        <button className="btn ghost sm" onClick={() => togglePause(p)}>
          {p.paused ? 'Resume' : 'Pause'}
        </button>
      )}
    </li>
  );

  return (
    <div className="page">
      <div className="page-head">
        <h1>Scheduled posts</h1>
        <Link to="/posts/new" className="btn primary">
          + New post
        </Link>
      </div>
      {!data?.length ? (
        <Empty title="No posts yet">
          <p>
            <Link to="/library">Select items in your library</Link> and tap Schedule.
          </p>
        </Empty>
      ) : (
        <>
          <ul className="stack list-reset">{active.map(row)}</ul>
          {past.length > 0 && (
            <details className="section">
              <summary>Past posts ({past.length})</summary>
              <ul className="stack list-reset">{past.map(row)}</ul>
            </details>
          )}
        </>
      )}
    </div>
  );
}

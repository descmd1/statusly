import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useApp } from '../app-context';
import { Empty, Spinner, ThumbStrip } from '../components/ui';
import { useLoad } from '../hooks';
import type { Sequence } from '../types';
import { cadenceSummary, errMsg, relDay, todayIn } from '../util';

export function sequenceStatus(s: Sequence, today: string): string {
  if (s.paused) return 'Paused';
  if (s.live === -1) return `Starts ${relDay(s.date, today)}`;
  if (s.live === null) return 'Finished';
  return `Set ${(s.live % s.sets.length) + 1} of ${s.sets.length} live`;
}

export function SequencesPage() {
  const { b, business, media, toast } = useApp();
  const { data, loading, error, reload } = useLoad<Sequence[]>(b('/sequences'));
  const byId = useMemo(() => new Map(media.map((m) => [m.id, m])), [media]);
  const today = todayIn(business?.timezone ?? 'Africa/Lagos');

  async function pauseResume(s: Sequence) {
    try {
      await api(b(`/sequences/${s.id}/${s.paused ? 'resume' : 'pause'}`), { method: 'POST' });
      reload();
    } catch (e) {
      toast(errMsg(e), 'error');
    }
  }

  if (loading && !data) return <Spinner />;
  if (error) return <p className="field-error">{error}</p>;

  return (
    <div className="page">
      <div className="page-head">
        <h1>Sequences</h1>
        <Link to="/sequences/new" className="btn primary">
          + New sequence
        </Link>
      </div>
      <p className="muted small">Queue 10–20 sets that go out one after another, each as the last one expires, so your Status is never empty.</p>
      {!data?.length ? (
        <Empty title="No sequences yet">
          <p>
            <Link to="/library">Select items in your library</Link> and tap Sequence. Each item becomes a set.
          </p>
        </Empty>
      ) : (
        <ul className="stack list-reset">
          {data.map((s) => {
            const liveSet = s.live !== null && s.live >= 0 ? s.sets[s.live % s.sets.length] : s.sets[0];
            return (
              <li key={s.id} className="card post-row">
                <ThumbStrip ids={liveSet?.mediaIds ?? []} mediaById={byId} max={2} />
                <div className="post-row-body">
                  <Link to={`/sequences/${s.id}`} className="occ-title">
                    {s.name}
                  </Link>
                  <span className="small muted">
                    {s.sets.length} sets · {cadenceSummary(s)}
                  </span>
                  <span className={`small ${s.paused ? 'text-warn' : s.live !== null && s.live >= 0 ? 'text-ok' : 'muted'}`}>{sequenceStatus(s, today)}</span>
                </div>
                {s.live !== null && (
                  <button className="btn ghost sm" onClick={() => pauseResume(s)}>
                    {s.paused ? 'Resume' : 'Pause'}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

import { ReactNode, useMemo } from 'react';
import { useApp } from '../app-context';
import { Empty, PlatformBadge, Spinner, ThumbStrip } from '../components/ui';
import { useLoad } from '../hooks';
import type { AggRow, Analytics, Platform } from '../types';
import { fmtDate, PLATFORMS } from '../util';

/** FR-10 Analytics (results entered manually in v1). */
export function AnalyticsPage() {
  const { b, media } = useApp();
  const { data, loading, error } = useLoad<Analytics>(b('/analytics'));
  const byId = useMemo(() => new Map(media.map((m) => [m.id, m])), [media]);

  if (loading && !data) return <Spinner />;
  if (error) return <p className="field-error">{error}</p>;
  if (!data) return null;

  const t = data.totals;
  if (!t.posts) {
    return (
      <div className="page">
        <h1>Analytics</h1>
        <Empty title="No posted items yet">
          <p>After you mark posts as posted and add views, replies and orders, you'll see which campaigns, platforms and days sell best.</p>
        </Empty>
      </div>
    );
  }

  const pct = t.posts ? Math.round((t.withResults / t.posts) * 100) : 0;

  return (
    <div className="page">
      <h1>Analytics</h1>
      <div className="tiles">
        <Tile label="Posted" value={t.posts} />
        <Tile label="Views" value={t.views} />
        <Tile label="Replies" value={t.replies} />
        <Tile label="Orders" value={t.orders} />
        <Tile label="Avg views" value={t.avgViews} />
        <Tile label="Best weekday" value={data.bestWeekday ?? '—'} />
      </div>
      <p className="small muted">
        Results logged for {t.withResults} of {t.posts} posted items ({pct}%). Averages only count items with results.
      </p>

      <section className="section card">
        <h2 className="card-title">Campaigns by average views</h2>
        <AggTable rows={data.campaigns} />
      </section>

      <section className="section card">
        <h2 className="card-title">Platforms</h2>
        <AggTable rows={data.platforms} renderName={(n) => (n in PLATFORMS ? <PlatformBadge platform={n as Platform} /> : n)} />
      </section>

      <section className="section card">
        <h2 className="card-title">Weekdays</h2>
        <AggTable rows={data.weekdays.filter((d) => d.posts)} />
      </section>

      <section className="section card">
        <h2 className="card-title">Top 5 posts</h2>
        {data.top.length ? (
          <ol className="stack list-reset">
            {data.top.map((l, i) => (
              <li key={l.id} className="top-row">
                <span className="rank">{i + 1}</span>
                <ThumbStrip ids={l.mediaIds} mediaById={byId} max={1} />
                <div className="grow">
                  <div className="row wrap">
                    <strong>{l.views} views</strong>
                    <span className="small muted">
                      {l.replies ?? 0} replies · {l.orders ?? 0} orders
                    </span>
                  </div>
                  <span className="small muted">
                    {fmtDate(l.date)} · {l.campaign || 'No campaign'}
                  </span>
                </div>
                <PlatformBadge platform={l.platform} />
              </li>
            ))}
          </ol>
        ) : (
          <p className="muted">Add views to posted items to see your top posts.</p>
        )}
      </section>
    </div>
  );
}

function Tile({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="tile card">
      <span className="tile-label">{label}</span>
      <span className="tile-value">{typeof value === 'number' ? value.toLocaleString() : value}</span>
    </div>
  );
}

function AggTable({ rows: list, renderName }: { rows: AggRow[]; renderName?: (n: string) => ReactNode }) {
  if (!list.length) return <p className="muted">No data yet.</p>;
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col" className="num">
              Posts
            </th>
            <th scope="col" className="num">
              Avg views
            </th>
            <th scope="col" className="num">
              Replies
            </th>
            <th scope="col" className="num">
              Orders
            </th>
          </tr>
        </thead>
        <tbody>
          {list.map((r) => (
            <tr key={r.name}>
              <td>{renderName ? renderName(r.name) : r.name}</td>
              <td className="num">{r.posts}</td>
              <td className="num">{r.withResults ? r.avgViews.toLocaleString() : '—'}</td>
              <td className="num">{r.replies}</td>
              <td className="num">{r.orders}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

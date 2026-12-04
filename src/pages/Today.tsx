import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useApp } from '../app-context';
import { SetupBanner } from '../components/DeviceSetup';
import { OccurrenceCard } from '../components/OccurrenceCard';
import { Empty, Spinner } from '../components/ui';
import { useLoad } from '../hooks';
import type { Platform, TodayData } from '../types';
import { PLATFORMS, relDay } from '../util';

/** FR-8 Today and publishing */
export function TodayPage() {
  const { b, accounts, media, business, businesses, selectBusiness, toast } = useApp();
  const { data, loading, error, reload } = useLoad<TodayData>(b('/today'));
  const [platform, setPlatform] = useState<Platform | 'all'>('all');

  // Opened from a reminder (email or notification): /?b=<business>&focus=<occurrence>
  const [params, setParams] = useSearchParams();
  const focusParam = params.get('focus');
  const bizParam = params.get('b');
  const [focused, setFocused] = useState<string | null>(null);

  useEffect(() => {
    if (bizParam && bizParam !== business?.id && businesses.some((x) => x.id === bizParam)) selectBusiness(bizParam);
  }, [bizParam, business?.id, businesses, selectBusiness]);

  useEffect(() => {
    if (!data || !focusParam || (bizParam && bizParam !== business?.id && businesses.some((x) => x.id === bizParam))) return;
    setParams({}, { replace: true });
    const all = [...data.ready, ...data.posted, ...data.upcoming];
    const hit = all.find((o) => o.logId === focusParam);
    if (!hit) {
      toast('That post is no longer scheduled.');
      return;
    }
    if (hit.log) toast('That post is already marked as posted.');
    setPlatform('all');
    setFocused(focusParam);
    requestAnimationFrame(() => document.getElementById(`occ-${focusParam}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  }, [data, focusParam, bizParam, business?.id, businesses, setParams, toast]);

  const platforms = useMemo(() => [...new Set(accounts.map((a) => a.platform))], [accounts]);
  const keep = <T extends { platform: Platform | null }>(xs: T[]) => (platform === 'all' ? xs : xs.filter((x) => x.platform === platform));

  if (loading && !data) return <Spinner />;
  if (error && !data) return <p className="field-error">{error}</p>;
  if (!data) return null;

  const groups = new Map<string, TodayData['upcoming']>();
  for (const o of keep(data.upcoming)) {
    if (!groups.has(o.date)) groups.set(o.date, []);
    groups.get(o.date)!.push(o);
  }
  const upcomingByDay = [...groups.entries()];
  const ready = keep(data.ready);
  const posted = keep(data.posted);
  const nothingPlanned = !data.ready.length && !data.upcoming.length && !data.posted.length;

  return (
    <div className="page">
      <div className="page-head">
        <h1>Today</h1>
        <span className="muted">{new Date(data.now).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', timeZone: data.timezone })}</span>
      </div>

      <SetupBanner />

      {platforms.length > 1 && (
        <div className="chips scroll-x" role="group" aria-label="Filter by platform">
          <button className={`chip ${platform === 'all' ? 'on' : ''}`} onClick={() => setPlatform('all')}>
            All
          </button>
          {platforms.map((p) => (
            <button key={p} className={`chip ${platform === p ? 'on' : ''}`} onClick={() => setPlatform(p)}>
              {PLATFORMS[p].label}
            </button>
          ))}
        </div>
      )}

      {nothingPlanned ? (
        <Empty title="Nothing scheduled yet">
          {media.length ? (
            <p>
              <Link to="/library">Pick items from your library</Link> to schedule, or <Link to="/sequences/new">build a sequence</Link> to keep your Status full.
            </p>
          ) : (
            <p>
              Start by <Link to="/library">uploading product photos</Link>, then schedule them for the week.
            </p>
          )}
        </Empty>
      ) : (
        <>
          <section className="section">
            <h2>
              Ready to post <span className="count">{ready.length}</span>
            </h2>
            {ready.length ? (
              <div className="stack">
                {ready.map((o) => (
                  <OccurrenceCard key={o.logId} occ={o} today={data.today} mode="ready" onChange={reload} focused={o.logId === focused} />
                ))}
              </div>
            ) : (
              <p className="muted">You're all caught up. 🎉</p>
            )}
          </section>

          {posted.length > 0 && (
            <section className="section">
              <h2>
                Posted today <span className="count">{posted.length}</span>
              </h2>
              <div className="stack">
                {posted.map((o) => (
                  <OccurrenceCard key={o.logId} occ={o} today={data.today} mode="posted" onChange={reload} focused={o.logId === focused} />
                ))}
              </div>
            </section>
          )}

          <section className="section">
            <h2>Coming up</h2>
            {upcomingByDay.length ? (
              upcomingByDay.map(([date, list]) => (
                <div key={date} className="day-group">
                  <h3 className="day-label">{relDay(date, data.today)}</h3>
                  <div className="stack">
                    {list.map((o) => (
                      <OccurrenceCard key={o.logId} occ={o} today={data.today} mode="upcoming" onChange={reload} focused={o.logId === focused} />
                    ))}
                  </div>
                </div>
              ))
            ) : (
              <p className="muted">
                Nothing in the next 7 days. <Link to="/posts/new">Schedule a post</Link>.
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );
}

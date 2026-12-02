import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../app-context';
import { PlatformBadge, Spinner, Thumb } from '../components/ui';
import { useLoad } from '../hooks';
import type { Occurrence } from '../types';
import { addDays, addMonths, fmtDate, fmtTime, MONTHS_LONG, startOfMonth, startOfWeek, todayIn, WEEKDAYS_SHORT } from '../util';

/** FR-7 Calendar: month and week views, day panel with previous / next day. */
export function CalendarPage() {
  const { b, business, media } = useApp();
  const today = todayIn(business?.timezone ?? 'Africa/Lagos');
  const [view, setView] = useState<'month' | 'week'>('month');
  const [anchor, setAnchor] = useState(today);
  const [selected, setSelected] = useState(today);

  const [from, to] = useMemo(() => {
    if (view === 'week') {
      const s = startOfWeek(anchor);
      return [s, addDays(s, 6)];
    }
    const s = startOfWeek(startOfMonth(anchor));
    return [s, addDays(s, 41)];
  }, [view, anchor]);

  const { data, loading, error } = useLoad<Occurrence[]>(b(`/occurrences?from=${from}&to=${to}`));
  const byDay = useMemo(() => {
    const m = new Map<string, Occurrence[]>();
    for (const o of data ?? []) {
      if (!m.has(o.date)) m.set(o.date, []);
      m.get(o.date)!.push(o);
    }
    return m;
  }, [data]);
  const mediaById = useMemo(() => new Map(media.map((m) => [m.id, m])), [media]);

  const days = useMemo(() => {
    const out: string[] = [];
    for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
    return out;
  }, [from, to]);

  const month = Number(anchor.slice(5, 7)) - 1;
  const title = view === 'month' ? `${MONTHS_LONG[month]} ${anchor.slice(0, 4)}` : `${fmtDate(from)} – ${fmtDate(to)}`;

  const shift = (n: number) => setAnchor(view === 'month' ? addMonths(startOfMonth(anchor), n) : addDays(anchor, 7 * n));
  const selectDay = (d: string) => {
    setSelected(d);
    if (d < from || d > to) setAnchor(d);
  };

  const dayItems = byDay.get(selected) ?? [];

  return (
    <div className="page">
      <div className="page-head">
        <h1>Calendar</h1>
        <div className="chips">
          <button className={`chip ${view === 'month' ? 'on' : ''}`} onClick={() => setView('month')}>
            Month
          </button>
          <button className={`chip ${view === 'week' ? 'on' : ''}`} onClick={() => setView('week')}>
            Week
          </button>
        </div>
      </div>

      <div className="cal-toolbar">
        <button className="btn ghost icon" onClick={() => shift(-1)} aria-label="Previous">
          ‹
        </button>
        <strong>{title}</strong>
        <button className="btn ghost icon" onClick={() => shift(1)} aria-label="Next">
          ›
        </button>
        <button
          className="btn ghost sm"
          onClick={() => {
            setAnchor(today);
            setSelected(today);
          }}
        >
          Today
        </button>
      </div>

      {error && <p className="field-error">{error}</p>}

      <div className={`cal cal-${view}`}>
        {WEEKDAYS_SHORT.map((w) => (
          <div key={w} className="cal-head">
            {w}
          </div>
        ))}
        {days.map((d) => {
          const items = byDay.get(d) ?? [];
          const outside = view === 'month' && Number(d.slice(5, 7)) - 1 !== month;
          return (
            <button
              key={d}
              className={`cal-day ${outside ? 'outside' : ''} ${d === today ? 'is-today' : ''} ${d === selected ? 'is-selected' : ''}`}
              onClick={() => selectDay(d)}
              aria-label={`${fmtDate(d)}, ${items.length} item${items.length === 1 ? '' : 's'}`}
            >
              <span className="cal-num">{Number(d.slice(8))}</span>
              {view === 'month' ? (
                <span className="cal-thumbs">
                  {items.slice(0, 3).map((o) => (
                    <span key={o.logId} className={`cal-pip ${o.log ? 'done' : ''}`}>
                      {o.mediaIds[0] ? <Thumb media={mediaById.get(o.mediaIds[0])} size="sm" /> : <span className="thumb thumb-sm thumb-text">Aa</span>}
                    </span>
                  ))}
                  {items.length > 3 && <span className="cal-more">+{items.length - 3}</span>}
                </span>
              ) : (
                <span className="cal-week-list">
                  {items.map((o) => (
                    <span key={o.logId} className={`cal-week-item ${o.log ? 'done' : ''}`}>
                      {o.mediaIds[0] ? <Thumb media={mediaById.get(o.mediaIds[0])} size="sm" /> : <span className="thumb thumb-sm thumb-text">Aa</span>}
                      <span className="small">{fmtTime(o.time)}</span>
                    </span>
                  ))}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <section className="day-panel card">
        <div className="day-panel-head">
          <button className="btn ghost icon" onClick={() => selectDay(addDays(selected, -1))} aria-label="Previous day">
            ‹
          </button>
          <h2>{fmtDate(selected, true)}</h2>
          <button className="btn ghost icon" onClick={() => selectDay(addDays(selected, 1))} aria-label="Next day">
            ›
          </button>
        </div>
        {loading && !data ? (
          <Spinner />
        ) : dayItems.length ? (
          <ul className="day-list">
            {dayItems.map((o) => (
              <li key={o.logId} className="day-row">
                {o.mediaIds[0] ? <Thumb media={mediaById.get(o.mediaIds[0])} size="md" /> : <span className="thumb thumb-md thumb-text">Aa</span>}
                <div className="day-row-body">
                  <div className="row wrap">
                    <strong>{fmtTime(o.time)}</strong>
                    <PlatformBadge platform={o.platform} handle={o.handle} />
                    {o.log && <span className="posted-tag">✓ Posted</span>}
                  </div>
                  <Link to={o.source === 'post' ? `/posts/${o.ref}` : `/sequences/${o.ref}`} className="small">
                    {o.title}
                    {o.mediaIds.length > 1 ? ` · ${o.mediaIds.length} items` : ''}
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">
            Nothing scheduled. <Link to={`/posts/new?date=${selected}`}>Schedule a post for this day</Link>
          </p>
        )}
      </section>
    </div>
  );
}

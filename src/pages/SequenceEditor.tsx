import { FormEvent, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useApp } from '../app-context';
import { AccountPicker, CaptionInsert, MediaPicker } from '../components/pickers';
import { Chips, Field, Spinner, ThumbStrip } from '../components/ui';
import { useLoad } from '../hooks';
import type { Every, Post, SeqSet, Sequence, SequenceInput } from '../types';
import { campaignsOf, cadenceSummary, errMsg, fmtDate, nextHourIn, relDay, todayIn } from '../util';

type Picking = { mode: 'new-sets' } | { mode: 'set'; index: number } | null;

/** FR-6 Sequences: ordered sets that go out back to back so the Status never goes empty. */
export function SequenceEditorPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { b, business, accounts, media, toast } = useApp();
  const tz = business?.timezone ?? 'Africa/Lagos';
  const today = todayIn(tz);
  const posts = useLoad<Post[]>(b('/posts'));
  const seqs = useLoad<Sequence[]>(b('/sequences'));
  const byId = useMemo(() => new Map(media.map((m) => [m.id, m])), [media]);

  const [saved, setSaved] = useState<Sequence | null>(null);
  const [form, setForm] = useState<SequenceInput | null>(null);
  const [timing, setTiming] = useState<'one' | 'spread'>('one');
  const [picking, setPicking] = useState<Picking>(null);
  const [allCaption, setAllCaption] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (id) {
      api<Sequence>(b(`/sequences/${id}`))
        .then((s) => {
          setSaved(s);
          setForm(s);
          setTiming(s.spread ? 'spread' : 'one');
        })
        .catch((e) => setError(errMsg(e)));
      return;
    }
    // Built from a library selection: one item per set.
    const ids = params.get('media')?.split(',').filter(Boolean) ?? [];
    setForm({
      name: '',
      campaign: '',
      accounts: accounts.filter((a) => a.isDefault).map((a) => a.id),
      date: today,
      time: nextHourIn(tz),
      spread: null,
      every: 'expire',
      n: 2,
      loop: false,
      until: null,
      sets: ids.map((m) => ({ mediaIds: [m], caption: '' })),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (!id && form && !form.accounts.length && accounts.some((a) => a.isDefault)) {
      setForm({ ...form, accounts: accounts.filter((a) => a.isDefault).map((a) => a.id) });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accounts]);

  const campaigns = useMemo(() => campaignsOf(posts.data ?? [], seqs.data ?? []), [posts.data, seqs.data]);

  if (error && !form) return <p className="field-error">{error}</p>;
  if (!form) return <Spinner />;

  const set = <K extends keyof SequenceInput>(k: K, v: SequenceInput[K]) => setForm({ ...form, [k]: v });
  const spread = form.spread ?? { from: '09:00', to: '18:00' };
  const setSets = (sets: SeqSet[]) => set('sets', sets);
  const updateSet = (i: number, patch: Partial<SeqSet>) => setSets(form.sets.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const moveSet = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= form.sets.length) return;
    const next = [...form.sets];
    [next[i], next[j]] = [next[j], next[i]];
    setSets(next);
  };
  const mergeNext = (i: number) => {
    const a = form.sets[i];
    const c = form.sets[i + 1];
    if (!c) return;
    const merged = { mediaIds: [...a.mediaIds, ...c.mediaIds], caption: a.caption || c.caption };
    setSets([...form.sets.slice(0, i), merged, ...form.sets.slice(i + 2)]);
  };

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    const body = { ...form, spread: timing === 'spread' ? spread : null };
    if (!body.name.trim()) return setError('Give the sequence a name.');
    if (!body.sets.length) return setError('Add at least one set.');
    if (body.sets.some((s) => !s.mediaIds.length && !s.caption.trim())) return setError('Every set needs media or a caption.');
    if (timing === 'spread' && spread.to <= spread.from) return setError('End time must be after start time.');
    if (accounts.length && !body.accounts.length) return setError('Choose at least one account.');
    setBusy(true);
    setError(null);
    try {
      const s = await api<Sequence>(id ? b(`/sequences/${id}`) : b('/sequences'), { method: id ? 'PUT' : 'POST', body });
      toast(id ? 'Sequence saved' : 'Sequence created');
      if (id) {
        setSaved(s);
        setForm(s);
      } else navigate(`/sequences/${s.id}`, { replace: true });
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  async function pauseResume() {
    if (!saved) return;
    try {
      const s = await api<Sequence>(b(`/sequences/${saved.id}/${saved.paused ? 'resume' : 'pause'}`), { method: 'POST' });
      setSaved(s);
      setForm({ ...form!, date: s.date, until: s.until });
      toast(s.paused ? 'Sequence paused' : 'Sequence resumed');
    } catch (err) {
      toast(errMsg(err), 'error');
    }
  }

  async function remove() {
    if (!saved || !confirm(`Delete “${saved.name}”? Posted history is kept.`)) return;
    try {
      await api(b(`/sequences/${saved.id}`), { method: 'DELETE' });
      toast('Sequence deleted');
      navigate('/sequences');
    } catch (err) {
      toast(errMsg(err), 'error');
    }
  }

  return (
    <form className="page editor" onSubmit={save}>
      <div className="page-head">
        <h1>{id ? form.name || 'Sequence' : 'New sequence'}</h1>
        {saved && (
          <button type="button" className="btn" onClick={pauseResume}>
            {saved.paused ? 'Resume' : 'Pause'}
          </button>
        )}
      </div>

      {saved && (
        <section className="card">
          <h2 className="card-title">Timeline</h2>
          <p className="small muted">
            {saved.paused
              ? 'Paused. Resuming continues from where it stopped.'
              : saved.live === -1
                ? `Starts ${relDay(saved.date, today)}`
                : saved.live === null
                  ? 'Finished'
                  : `Set ${(saved.live % saved.sets.length) + 1} of ${saved.sets.length} is live`}
            {' · '}
            {cadenceSummary(saved)}
          </p>
          <ol className="timeline">
            {saved.timeline.map((t) => (
              <li key={t.step} className={`timeline-item ${t.live ? 'live' : ''} ${t.done ? 'done' : ''}`}>
                <span className="timeline-dot" aria-hidden />
                <ThumbStrip ids={saved.sets[t.setIndex]?.mediaIds ?? []} mediaById={byId} max={2} />
                <span>
                  <strong>Set {t.setIndex + 1}</strong>
                  <span className="small muted"> · {fmtDate(t.date)}</span>
                  {t.live && <span className="live-tag">Live</span>}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="card stack">
        <Field label="Name">
          <input className="input" required value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. December drop" />
        </Field>
        <Field label="Campaign">
          <input className="input" list="seq-campaigns" value={form.campaign} onChange={(e) => set('campaign', e.target.value)} />
          <datalist id="seq-campaigns">
            {campaigns.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Field>
        <div>
          <span className="field-label">Post to</span>
          <AccountPicker value={form.accounts} onChange={(ids) => set('accounts', ids)} />
        </div>
      </section>

      <section className="card stack">
        <h2 className="card-title">Schedule</h2>
        <Field label="First set goes out on">
          <input className="input" type="date" required value={form.date} onChange={(e) => set('date', e.target.value)} />
        </Field>
        <Chips
          label="Timing"
          value={timing}
          onChange={setTiming}
          options={[
            { value: 'one', label: 'At a time' },
            { value: 'spread', label: 'Spread set items between' },
          ]}
        />
        {timing === 'one' ? (
          <Field label="Time">
            <input className="input" type="time" required value={form.time} onChange={(e) => set('time', e.target.value)} />
          </Field>
        ) : (
          <div className="row">
            <Field label="From">
              <input className="input" type="time" value={spread.from} onChange={(e) => set('spread', { ...spread, from: e.target.value })} />
            </Field>
            <Field label="To">
              <input className="input" type="time" value={spread.to} onChange={(e) => set('spread', { ...spread, to: e.target.value })} />
            </Field>
          </div>
        )}
        <span className="field-label">Next set goes out</span>
        <Chips<Every>
          label="Next set"
          value={form.every}
          onChange={(v) => set('every', v)}
          options={[
            { value: 'expire', label: 'When the last expires (24h)' },
            { value: 'days', label: 'Every N days' },
            { value: 'weekly', label: 'Weekly' },
          ]}
        />
        {form.every === 'days' && (
          <Field label="Days between sets">
            <input className="input" type="number" min={1} max={60} value={form.n} onChange={(e) => set('n', Math.max(1, Number(e.target.value) || 1))} />
          </Field>
        )}
        <span className="field-label">After the last set</span>
        <Chips
          label="After the last set"
          value={form.loop ? 'loop' : 'stop'}
          onChange={(v) => set('loop', v === 'loop')}
          options={[
            { value: 'stop', label: 'Stop' },
            { value: 'loop', label: 'Start again from set 1' },
          ]}
        />
        <Field label="End date (optional)">
          <input className="input" type="date" value={form.until ?? ''} min={form.date} onChange={(e) => set('until', e.target.value || null)} />
        </Field>
      </section>

      <section className="card stack">
        <div className="row between wrap">
          <h2 className="card-title">Sets ({form.sets.length})</h2>
          <button type="button" className="btn sm" onClick={() => setPicking({ mode: 'new-sets' })}>
            + Add sets from library
          </button>
        </div>
        {form.sets.length > 1 && (
          <div className="row wrap">
            <input className="input grow" placeholder="Caption for every set" value={allCaption} onChange={(e) => setAllCaption(e.target.value)} />
            <button type="button" className="btn sm" disabled={!allCaption.trim()} onClick={() => setSets(form.sets.map((s) => ({ ...s, caption: allCaption })))}>
              Apply to all
            </button>
          </div>
        )}
        {!form.sets.length && <p className="muted">Add items from your library. Each item becomes a set; merge sets to post several items together.</p>}
        <ol className="sets list-reset">
          {form.sets.map((s, i) => (
            <li key={i} className={`set-card ${saved?.timeline.find((t) => t.live)?.setIndex === i ? 'live' : ''}`}>
              <div className="set-head">
                <strong>Set {i + 1}</strong>
                <div className="row">
                  <button type="button" className="btn ghost icon sm" onClick={() => moveSet(i, -1)} disabled={i === 0} aria-label="Move up">
                    ↑
                  </button>
                  <button type="button" className="btn ghost icon sm" onClick={() => moveSet(i, 1)} disabled={i === form.sets.length - 1} aria-label="Move down">
                    ↓
                  </button>
                  <button type="button" className="btn ghost sm" onClick={() => mergeNext(i)} disabled={i === form.sets.length - 1}>
                    Merge ↓
                  </button>
                  <button type="button" className="btn ghost icon sm" onClick={() => setSets(form.sets.filter((_, j) => j !== i))} aria-label="Remove set">
                    ✕
                  </button>
                </div>
              </div>
              <button type="button" className="set-media" onClick={() => setPicking({ mode: 'set', index: i })} aria-label="Change media">
                <ThumbStrip ids={s.mediaIds} mediaById={byId} max={5} />
                <span className="small link">Change</span>
              </button>
              <textarea className="input" rows={2} placeholder="Caption for this set" value={s.caption} onChange={(e) => updateSet(i, { caption: e.target.value })} />
              <CaptionInsert onInsert={(t) => updateSet(i, { caption: s.caption ? `${s.caption}\n${t}` : t })} />
            </li>
          ))}
        </ol>
      </section>

      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}

      <div className="editor-actions">
        {saved && (
          <button type="button" className="btn danger" onClick={remove}>
            Delete
          </button>
        )}
        <span className="spacer" />
        <button type="button" className="btn ghost" onClick={() => navigate('/sequences')}>
          {id ? 'Back' : 'Cancel'}
        </button>
        <button className="btn primary" disabled={busy}>
          {id ? 'Save' : 'Create sequence'}
        </button>
      </div>

      {picking && (
        <MediaPicker
          title={picking.mode === 'set' ? `Media for set ${picking.index + 1}` : 'Add sets (one item per set)'}
          initial={picking.mode === 'set' ? form.sets[picking.index].mediaIds : []}
          onClose={() => setPicking(null)}
          onDone={(ids) => {
            if (picking.mode === 'set') updateSet(picking.index, { mediaIds: ids });
            else setSets([...form.sets, ...ids.map((m) => ({ mediaIds: [m], caption: '' }))]);
            setPicking(null);
          }}
        />
      )}
    </form>
  );
}

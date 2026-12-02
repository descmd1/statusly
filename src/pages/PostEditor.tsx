import { FormEvent, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useApp } from '../app-context';
import { AccountPicker, CaptionInsert, MediaOrderList, MediaPicker } from '../components/pickers';
import { Chips, Field, Spinner } from '../components/ui';
import { useLoad } from '../hooks';
import type { Post, PostInput, Repeat, Sequence } from '../types';
import { campaignsOf, composeCaption, errMsg, fmtTime, nextHourIn, todayIn, WEEKDAYS_SHORT, weekday } from '../util';

/** FR-5 Scheduling: one-off or recurring post, one time or spread between two times. */
export function PostEditorPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { b, business, accounts, captions, toast } = useApp();
  const tz = business?.timezone ?? 'Africa/Lagos';
  const posts = useLoad<Post[]>(b('/posts'));
  const seqs = useLoad<Sequence[]>(b('/sequences'));

  const [form, setForm] = useState<PostInput | null>(null);
  const [timing, setTiming] = useState<'one' | 'spread'>('one');
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Initial state: existing post, or a new one prefilled from the library / a caption / a calendar day.
  useEffect(() => {
    if (id) {
      api<Post>(b(`/posts/${id}`))
        .then((p) => {
          setForm(p);
          setTiming(p.spread ? 'spread' : 'one');
        })
        .catch((e) => setError(errMsg(e)));
      return;
    }
    const caption = captions.find((c) => c.id === params.get('caption'));
    setForm({
      mediaIds: params.get('media')?.split(',').filter(Boolean) ?? [],
      caption: caption ? composeCaption(caption) : '',
      campaign: '',
      accounts: accounts.filter((a) => a.isDefault).map((a) => a.id),
      date: params.get('date') ?? todayIn(tz),
      time: nextHourIn(tz),
      spread: null,
      repeat: 'once',
      days: [],
      until: null,
      paused: false,
    });
    // Run once per post id; defaults are read when the editor opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Pre-select default accounts once they load for a new post.
  useEffect(() => {
    if (!id && form && !form.accounts.length && accounts.some((a) => a.isDefault)) {
      setForm({ ...form, accounts: accounts.filter((a) => a.isDefault).map((a) => a.id) });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accounts]);

  const campaigns = useMemo(() => campaignsOf(posts.data ?? [], seqs.data ?? []), [posts.data, seqs.data]);

  if (error && !form) return <p className="field-error">{error}</p>;
  if (!form) return <Spinner />;

  const set = <K extends keyof PostInput>(k: K, v: PostInput[K]) => setForm({ ...form, [k]: v });
  const spread = form.spread ?? { from: '09:00', to: '18:00' };

  function validate(f: PostInput): string | null {
    if (!f.mediaIds.length && !f.caption.trim()) return 'Add media or a caption.';
    if (timing === 'spread' && spread.to <= spread.from) return 'End time must be after start time.';
    if (f.repeat !== 'once' && f.until && f.until < f.date) return 'End date must be on or after the start date.';
    if (accounts.length && !f.accounts.length) return 'Choose at least one account.';
    return null;
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    const body: PostInput = { ...form, spread: timing === 'spread' ? spread : null, until: form.repeat === 'once' ? null : form.until };
    const problem = validate(body);
    if (problem) return setError(problem);
    setBusy(true);
    setError(null);
    try {
      await api(id ? b(`/posts/${id}`) : b('/posts'), { method: id ? 'PUT' : 'POST', body });
      toast(id ? 'Post updated' : 'Post scheduled');
      if (id) navigate(-1);
      else navigate('/');
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  }

  async function remove() {
    if (!id || !confirm('Delete this post and all its future repeats?')) return;
    try {
      await api(b(`/posts/${id}`), { method: 'DELETE' });
      toast('Post deleted');
      navigate('/posts');
    } catch (err) {
      toast(errMsg(err), 'error');
    }
  }

  const spreadNote =
    timing === 'spread' && form.mediaIds.length > 1
      ? `${form.mediaIds.length} items, one about every ${Math.round(
          (Number(spread.to.slice(0, 2)) * 60 + Number(spread.to.slice(3)) - Number(spread.from.slice(0, 2)) * 60 - Number(spread.from.slice(3))) /
            (form.mediaIds.length - 1),
        )} min from ${fmtTime(spread.from)}`
      : timing === 'spread'
        ? 'Add two or more items to spread them out.'
        : undefined;

  return (
    <form className="page editor" onSubmit={save}>
      <div className="page-head">
        <h1>{id ? 'Edit post' : 'New post'}</h1>
      </div>

      <section className="card stack">
        <h2 className="card-title">Media</h2>
        <MediaOrderList ids={form.mediaIds} onChange={(ids) => set('mediaIds', ids)} onAdd={() => setPicking(true)} />
      </section>

      <section className="card stack">
        <div className="row between wrap">
          <h2 className="card-title">Caption</h2>
          <CaptionInsert onInsert={(t) => set('caption', form.caption ? `${form.caption}\n${t}` : t)} />
        </div>
        <textarea className="input" rows={4} value={form.caption} onChange={(e) => set('caption', e.target.value)} placeholder="New arrivals! DM to order." />
        <Field label="Campaign" hint="Group posts to compare results, e.g. “December sale”">
          <input className="input" list="campaigns" value={form.campaign} onChange={(e) => set('campaign', e.target.value)} />
          <datalist id="campaigns">
            {campaigns.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Field>
      </section>

      <section className="card stack">
        <h2 className="card-title">Post to</h2>
        <AccountPicker value={form.accounts} onChange={(ids) => set('accounts', ids)} />
      </section>

      <section className="card stack">
        <h2 className="card-title">When</h2>
        <Field label={form.repeat === 'once' ? 'Date' : 'Starts'}>
          <input className="input" type="date" required value={form.date} onChange={(e) => set('date', e.target.value)} />
        </Field>
        <Chips
          label="Timing"
          value={timing}
          onChange={setTiming}
          options={[
            { value: 'one', label: 'One time' },
            { value: 'spread', label: 'Spread between' },
          ]}
        />
        {timing === 'one' ? (
          <Field label="Time">
            <input className="input" type="time" required value={form.time} onChange={(e) => set('time', e.target.value)} />
          </Field>
        ) : (
          <div className="row">
            <Field label="From">
              <input className="input" type="time" required value={spread.from} onChange={(e) => set('spread', { ...spread, from: e.target.value })} />
            </Field>
            <Field label="To">
              <input className="input" type="time" required value={spread.to} onChange={(e) => set('spread', { ...spread, to: e.target.value })} />
            </Field>
          </div>
        )}
        {spreadNote && <p className="small muted">{spreadNote}</p>}

        <Chips<Repeat>
          label="Repeat"
          value={form.repeat}
          onChange={(r) => setForm({ ...form, repeat: r, days: r === 'weekly' && !form.days.length ? [weekday(form.date)] : form.days })}
          options={[
            { value: 'once', label: 'Once' },
            { value: 'daily', label: 'Daily' },
            { value: 'weekly', label: 'Weekly' },
          ]}
        />
        {form.repeat === 'weekly' && (
          <div className="chips" role="group" aria-label="Weekdays">
            {WEEKDAYS_SHORT.map((w, i) => (
              <button
                type="button"
                key={w}
                className={`chip ${form.days.includes(i) ? 'on' : ''}`}
                aria-pressed={form.days.includes(i)}
                onClick={() => set('days', form.days.includes(i) ? form.days.filter((d) => d !== i) : [...form.days, i])}
              >
                {w}
              </button>
            ))}
          </div>
        )}
        {form.repeat !== 'once' && (
          <Field label="Ends (optional)">
            <input className="input" type="date" value={form.until ?? ''} min={form.date} onChange={(e) => set('until', e.target.value || null)} />
          </Field>
        )}
        {id && (
          <label className="check">
            <input type="checkbox" checked={form.paused} onChange={(e) => set('paused', e.target.checked)} /> Paused (hidden from Today and Calendar)
          </label>
        )}
      </section>

      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}

      <div className="editor-actions">
        {id && (
          <button type="button" className="btn danger" onClick={remove}>
            Delete
          </button>
        )}
        <span className="spacer" />
        <button type="button" className="btn ghost" onClick={() => navigate(-1)}>
          Cancel
        </button>
        <button className="btn primary" disabled={busy}>
          {id ? 'Save' : 'Schedule'}
        </button>
      </div>

      {picking && (
        <MediaPicker
          initial={form.mediaIds}
          onClose={() => setPicking(false)}
          onDone={(ids) => {
            set('mediaIds', ids);
            setPicking(false);
          }}
        />
      )}
    </form>
  );
}

import { DragEvent, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, uploadFiles } from '../api';
import { useApp } from '../app-context';
import { Empty, Spinner, Thumb } from '../components/ui';
import { ACCEPTED, compressImage, MAX_BYTES } from '../compress';
import { useLoad } from '../hooks';
import type { Media, Post, Sequence } from '../types';
import { errMsg, fileSize } from '../util';

type Filter = 'all' | 'image' | 'video' | 'unposted';

/** FR-3 Upload and FR-9 Content library */
export function LibraryPage() {
  const { b, media, reloadMedia, toast } = useApp();
  const navigate = useNavigate();
  const posts = useLoad<Post[]>(b('/posts'));
  const seqs = useLoad<Sequence[]>(b('/sequences'));
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Search by name, or by caption / campaign of anything the item is scheduled in.
  const textIndex = useMemo(() => {
    const idx = new Map<string, string>();
    const add = (ids: string[], text: string) => ids.forEach((id) => idx.set(id, (idx.get(id) ?? '') + ' ' + text.toLowerCase()));
    posts.data?.forEach((p) => add(p.mediaIds, `${p.caption} ${p.campaign}`));
    seqs.data?.forEach((s) => s.sets.forEach((set) => add(set.mediaIds, `${set.caption} ${s.campaign} ${s.name}`)));
    return idx;
  }, [posts.data, seqs.data]);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return media.filter((m) => {
      if (filter === 'image' && m.kind !== 'image') return false;
      if (filter === 'video' && m.kind !== 'video') return false;
      if (filter === 'unposted' && m.posted) return false;
      if (!needle) return true;
      return m.name.toLowerCase().includes(needle) || (textIndex.get(m.id) ?? '').includes(needle);
    });
  }, [media, filter, q, textIndex]);

  async function handleFiles(list: FileList | File[]) {
    const files = Array.from(list);
    if (!files.length) return;
    const problems: string[] = [];
    const ok: File[] = [];
    for (const f of files) {
      if (!ACCEPTED.includes(f.type)) problems.push(`${f.name}: only JPG, PNG, WebP, MP4 and WebM are supported`);
      else ok.push(f);
    }
    setProgress(0);
    const ready: File[] = [];
    for (const f of ok) {
      const c = await compressImage(f);
      if (c.size > MAX_BYTES) problems.push(`${f.name}: ${fileSize(c.size)} is over the 20 MB limit`);
      else ready.push(c);
    }
    setErrors(problems);
    if (!ready.length) {
      setProgress(null);
      return;
    }
    try {
      const created = await uploadFiles<Media[]>(b('/media'), ready, setProgress);
      await reloadMedia();
      // FR-3: newly uploaded items stay selected so they can be scheduled immediately.
      setSelected(created.map((m) => m.id));
      setFilter('all');
      setQ('');
      toast(`Uploaded ${created.length} item${created.length === 1 ? '' : 's'}`);
    } catch (e) {
      setErrors([...problems, errMsg(e)]);
    } finally {
      setProgress(null);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    void handleFiles(e.dataTransfer.files);
  }

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  async function remove() {
    const n = selected.length;
    if (!confirm(`Delete ${n} item${n === 1 ? '' : 's'}? They'll be removed from any scheduled posts and sequences.`)) return;
    try {
      await api(b('/media/delete'), { body: { ids: selected } });
      setSelected([]);
      await Promise.all([reloadMedia(), posts.reload(), seqs.reload()]);
      toast(`Deleted ${n} item${n === 1 ? '' : 's'}`);
    } catch (e) {
      toast(errMsg(e), 'error');
    }
  }

  const ids = selected.join(',');

  return (
    <div className="page" onDragOver={(e) => (e.preventDefault(), setDragging(true))} onDragLeave={() => setDragging(false)} onDrop={onDrop}>
      <div className="page-head">
        <h1>Library</h1>
        <button className="btn primary" onClick={() => inputRef.current?.click()} disabled={progress !== null}>
          Upload
        </button>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPTED.join(',')}
          hidden
          onChange={(e) => e.target.files && void handleFiles(e.target.files)}
        />
      </div>

      <button className={`dropzone ${dragging ? 'dragging' : ''}`} onClick={() => inputRef.current?.click()} disabled={progress !== null}>
        {progress !== null ? (
          <span className="upload-progress">
            <span>Uploading… {Math.round(progress * 100)}%</span>
            <span className="bar">
              <span style={{ width: `${progress * 100}%` }} />
            </span>
          </span>
        ) : (
          <span>
            <strong>Drop photos and videos here</strong> or tap to choose. JPG, PNG, WebP, MP4, WebM up to 20 MB each.
          </span>
        )}
      </button>
      {errors.length > 0 && (
        <ul className="error-list" role="alert">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}

      <div className="row wrap between toolbar">
        <div className="chips scroll-x">
          {(
            [
              ['all', 'All'],
              ['image', 'Photos'],
              ['video', 'Videos'],
              ['unposted', 'Not yet posted'],
            ] as [Filter, string][]
          ).map(([v, l]) => (
            <button key={v} className={`chip ${filter === v ? 'on' : ''}`} onClick={() => setFilter(v)}>
              {l}
            </button>
          ))}
        </div>
        <input className="input search" type="search" placeholder="Search name, caption, campaign" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {!media.length && progress === null ? (
        <Empty title="Your library is empty">
          <p>Upload a batch of product photos and videos to plan a week of posts in one sitting.</p>
        </Empty>
      ) : posts.loading && !posts.data ? (
        <Spinner />
      ) : (
        <>
          <div className="row between small muted">
            <span>{visible.length} items</span>
            {visible.length > 0 && (
              <button className="link" onClick={() => setSelected(selected.length === visible.length ? [] : visible.map((m) => m.id))}>
                {selected.length === visible.length ? 'Clear selection' : 'Select all'}
              </button>
            )}
          </div>
          <div className="media-grid">
            {visible.map((m) => {
              const idx = selected.indexOf(m.id);
              return (
                <button key={m.id} className={`media-tile ${idx >= 0 ? 'selected' : ''}`} onClick={() => toggle(m.id)} aria-pressed={idx >= 0} title={m.name}>
                  <Thumb media={m} size="lg" />
                  {idx >= 0 && <span className="pick-order">{idx + 1}</span>}
                  {m.posted && <span className="tile-tag">Posted</span>}
                </button>
              );
            })}
          </div>
        </>
      )}

      {selected.length > 0 && (
        <div className="bulk-bar" role="region" aria-label="Selected items">
          <span>
            <strong>{selected.length}</strong> selected
          </span>
          <button className="btn primary sm" onClick={() => navigate(`/posts/new?media=${ids}`)}>
            Schedule
          </button>
          <button className="btn sm" onClick={() => navigate(`/sequences/new?media=${ids}`)}>
            Sequence
          </button>
          <button className="btn danger sm" onClick={remove}>
            Delete
          </button>
          <button className="btn ghost sm" onClick={() => setSelected([])} aria-label="Clear selection">
            ✕
          </button>
        </div>
      )}
    </div>
  );
}

import { ReactNode, useEffect, useRef } from 'react';
import type { Media, Platform } from '../types';
import { PLATFORMS } from '../util';

export function PlatformBadge({ platform, handle }: { platform: Platform | null; handle?: string | null }) {
  if (!platform) return <span className="badge muted-badge">No account</span>;
  const p = PLATFORMS[platform];
  return (
    <span className="badge" style={{ ['--badge' as string]: p.color }} title={handle ? `${p.label} · ${handle}` : p.label}>
      <span className="dot" aria-hidden />
      {p.label}
      {handle ? <span className="badge-handle"> · {handle}</span> : null}
    </span>
  );
}

export function Thumb({ media, size = 'md' }: { media: Media | undefined; size?: 'sm' | 'md' | 'lg' }) {
  if (!media) return <div className={`thumb thumb-${size} thumb-missing`} aria-label="Missing media" />;
  return (
    <div className={`thumb thumb-${size}`}>
      {media.kind === 'image' ? (
        <img src={media.url} alt={media.name} loading="lazy" decoding="async" />
      ) : (
        <>
          <video src={`${media.url}#t=0.1`} preload="metadata" muted playsInline aria-label={media.name} />
          <span className="thumb-play" aria-hidden>
            ▶
          </span>
        </>
      )}
    </div>
  );
}

export function ThumbStrip({ ids, mediaById, max = 4 }: { ids: string[]; mediaById: Map<string, Media>; max?: number }) {
  if (!ids.length) return <div className="thumb thumb-md thumb-text" aria-label="Text only">Aa</div>;
  return (
    <div className="thumb-strip">
      {ids.slice(0, max).map((id) => (
        <Thumb key={id} media={mediaById.get(id)} />
      ))}
      {ids.length > max && <span className="thumb-more">+{ids.length - max}</span>}
    </div>
  );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.classList.add('no-scroll');
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('no-scroll');
      prev?.focus?.();
    };
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="btn ghost icon" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <p className="empty-title">{title}</p>
      {children}
    </div>
  );
}

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="spinner-wrap" role="status">
      <span className="spinner" aria-hidden />
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function Field({ label, hint, children, error }: { label: string; hint?: string; children: ReactNode; error?: string }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && !error && <span className="field-hint">{hint}</span>}
      {error && <span className="field-error">{error}</span>}
    </label>
  );
}

export function Chips<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="chips" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          className={`chip ${value === o.value ? 'on' : ''}`}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

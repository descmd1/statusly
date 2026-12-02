/**
 * FR-8 publishing. Mobile: opens the device share sheet with the media and caption,
 * so the seller picks WhatsApp → My Status (or Instagram → Story, etc.).
 * Desktop or no file sharing: copies the caption, downloads the media and opens the platform.
 */
import type { Media, Platform } from './types';
import { PLATFORMS } from './util';

const fileCache = new Map<string, File>();

async function fileFor(m: Media): Promise<File> {
  const hit = fileCache.get(m.id);
  if (hit) return hit;
  const res = await fetch(m.url);
  if (!res.ok) throw new Error(`Could not load ${m.name}`);
  const blob = await res.blob();
  const ext = m.url.split('.').pop() ?? '';
  const file = new File([blob], `${m.name.replace(/[^\w-]+/g, '_') || 'statusly'}.${ext}`, { type: m.mime || blob.type });
  fileCache.set(m.id, file);
  return file;
}

/** Warms the cache so the share sheet can open instantly on the next tap. */
export function prefetch(media: Media[]) {
  media.forEach((m) => void fileFor(m).catch(() => undefined));
}

export type ShareResult = 'shared' | 'cancelled' | 'retry' | 'fallback';

export async function shareItem(media: Media[], caption: string, platform: Platform | null): Promise<ShareResult> {
  const files = await Promise.all(media.map(fileFor));
  const data: ShareData = { files, text: caption || undefined };
  if (typeof navigator.share === 'function' && navigator.canShare?.(files.length ? data : { text: caption })) {
    try {
      await navigator.share(files.length ? data : { text: caption });
      return 'shared';
    } catch (e) {
      const name = (e as DOMException)?.name;
      if (name === 'AbortError') return 'cancelled';
      // Loading files can outlast the tap's "user activation"; the files are cached now, so a second tap works.
      if (name === 'NotAllowedError') return 'retry';
      throw e;
    }
  }
  await fallback(files, caption, platform);
  return 'fallback';
}

async function fallback(files: File[], caption: string, platform: Platform | null) {
  if (caption) {
    try {
      await navigator.clipboard.writeText(caption);
    } catch {
      // clipboard blocked; caption is still visible on screen
    }
  }
  for (const f of files) {
    const url = URL.createObjectURL(f);
    const a = document.createElement('a');
    a.href = url;
    a.download = f.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
  if (platform) window.open(PLATFORMS[platform].url, '_blank', 'noopener');
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

import type { Caption, Platform, Post, Sequence } from './types';

export const PLATFORMS: Record<Platform, { label: string; short: string; color: string; url: string; auto: boolean }> = {
  whatsapp: { label: 'WhatsApp', short: 'WA', color: '#25d366', url: 'https://web.whatsapp.com/', auto: false },
  whatsapp_business: { label: 'WhatsApp Business', short: 'WB', color: '#128c7e', url: 'https://web.whatsapp.com/', auto: false },
  instagram: { label: 'Instagram', short: 'IG', color: '#d62976', url: 'https://www.instagram.com/', auto: false },
  facebook: { label: 'Facebook', short: 'FB', color: '#1877f2', url: 'https://www.facebook.com/', auto: false },
  tiktok: { label: 'TikTok', short: 'TT', color: '#111111', url: 'https://www.tiktok.com/upload', auto: false },
  snapchat: { label: 'Snapchat', short: 'SC', color: '#e6c700', url: 'https://web.snapchat.com/', auto: false },
};
export const PLATFORM_LIST = Object.keys(PLATFORMS) as Platform[];

export const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// ----- dates (local calendar strings, YYYY-MM-DD)

const DAY = 86_400_000;
const toUtc = (d: string) => {
  const [y, m, dd] = d.split('-').map(Number);
  return Date.UTC(y, m - 1, dd);
};
const fromUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const addDays = (d: string, n: number) => fromUtc(toUtc(d) + n * DAY);
export const weekday = (d: string) => new Date(toUtc(d)).getUTCDay();
export const startOfWeek = (d: string) => addDays(d, -weekday(d));
export const startOfMonth = (d: string) => d.slice(0, 8) + '01';
export const addMonths = (d: string, n: number) => {
  const [y, m] = d.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  return fromUtc(t.getTime());
};

/** Today in the given IANA time zone. */
export function todayIn(tz: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

/** Current HH:mm in the given time zone, rounded up to the next hour. */
export function nextHourIn(tz: string): string {
  try {
    const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hour12: false }).format(new Date()));
    return `${String(Math.min(23, h + 1)).padStart(2, '0')}:00`;
  } catch {
    return '09:00';
  }
}

export function fmtDate(d: string, withYear = false): string {
  const [y, m, dd] = d.split('-').map(Number);
  return `${WEEKDAYS_SHORT[weekday(d)]} ${dd} ${MONTHS[m - 1]}${withYear ? ` ${y}` : ''}`;
}

export function fmtTime(t: string): string {
  const [h, m] = t.split(':').map(Number);
  const suffix = h < 12 ? 'am' : 'pm';
  const h12 = h % 12 || 12;
  return m ? `${h12}:${String(m).padStart(2, '0')}${suffix}` : `${h12}${suffix}`;
}

export function relDay(d: string, today: string): string {
  if (d === today) return 'Today';
  if (d === addDays(today, 1)) return 'Tomorrow';
  if (d === addDays(today, -1)) return 'Yesterday';
  return fmtDate(d);
}

export function fileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

// ----- captions

export function composeCaption(c: Pick<Caption, 'text' | 'price' | 'phone'>): string {
  const lines = [c.text.trim()];
  if (c.price.trim()) lines.push(`Price: ${c.price.trim()}`);
  if (c.phone.trim()) lines.push(`Order: ${c.phone.trim()}`);
  return lines.filter(Boolean).join('\n');
}

// ----- summaries

export function repeatSummary(p: Pick<Post, 'repeat' | 'days' | 'until' | 'date'>): string {
  if (p.repeat === 'once') return 'One time';
  const until = p.until ? ` until ${fmtDate(p.until)}` : '';
  if (p.repeat === 'daily') return `Daily${until}`;
  const days = (p.days.length ? p.days : [weekday(p.date)]).map((d) => WEEKDAYS_SHORT[d]).join(', ');
  return `Weekly on ${days}${until}`;
}

export function cadenceSummary(s: Pick<Sequence, 'every' | 'n' | 'loop' | 'until'>): string {
  const every = s.every === 'expire' ? 'Next set as the last expires (24h)' : s.every === 'weekly' ? 'Every week' : `Every ${s.n} day${s.n === 1 ? '' : 's'}`;
  const end = s.loop ? `, loops${s.until ? ` until ${fmtDate(s.until)}` : ''}` : s.until ? `, ends ${fmtDate(s.until)}` : '';
  return every + end;
}

export const campaignsOf = (posts: Post[], seqs: Sequence[]) =>
  [...new Set([...posts.map((p) => p.campaign), ...seqs.map((s) => s.campaign)].filter(Boolean))].sort();

export function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : 'Something went wrong';
}

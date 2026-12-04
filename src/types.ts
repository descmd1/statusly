export type Platform = 'whatsapp' | 'whatsapp_business' | 'instagram' | 'facebook' | 'tiktok' | 'snapchat';
export type Repeat = 'once' | 'daily' | 'weekly';
export type Every = 'expire' | 'days' | 'weekly';

export interface User {
  id: string;
  email: string;
  name: string;
  remindersEnabled: boolean;
  /** Active subscription. Without one, only the paywall is shown. */
  pro: boolean;
}

export interface Billing {
  plan: 'free' | 'pro';
  proUntil: string | null;
  subscriptionStatus: string | null;
  canCancel: boolean;
  priceKobo: number;
  limits: { businesses: number; media: number } | null;
  usage: { businesses: number; media: number };
  paymentsEnabled: boolean;
}

export interface Business {
  id: string;
  name: string;
  color: string;
  timezone: string;
}

export interface Account {
  id: string;
  platform: Platform;
  handle: string;
  isDefault: boolean;
}

export interface Media {
  id: string;
  kind: 'image' | 'video';
  name: string;
  mime: string;
  size: number;
  url: string;
  createdAt: string;
  posted: boolean;
}

export interface Caption {
  id: string;
  title: string;
  text: string;
  price: string;
  phone: string;
}

export interface Spread {
  from: string;
  to: string;
}

export interface PostInput {
  mediaIds: string[];
  caption: string;
  campaign: string;
  accounts: string[];
  date: string;
  time: string;
  spread: Spread | null;
  repeat: Repeat;
  days: number[];
  until: string | null;
  paused: boolean;
}

export interface Post extends PostInput {
  id: string;
}

export interface SeqSet {
  mediaIds: string[];
  caption: string;
}

export interface SequenceInput {
  name: string;
  campaign: string;
  accounts: string[];
  date: string;
  time: string;
  spread: Spread | null;
  every: Every;
  n: number;
  loop: boolean;
  until: string | null;
  sets: SeqSet[];
}

export interface TimelineEntry {
  step: number;
  setIndex: number;
  date: string;
  live: boolean;
  done: boolean;
}

export interface Sequence extends SequenceInput {
  id: string;
  paused: boolean;
  live: number | null;
  timeline: TimelineEntry[];
}

export interface Log {
  id: string;
  ref: string;
  source: 'post' | 'sequence';
  account: string | null;
  platform: Platform | null;
  mediaIds: string[];
  caption: string;
  campaign: string;
  date: string;
  time: string;
  postedAt: string;
  views: number | null;
  replies: number | null;
  orders: number | null;
}

export interface Occurrence {
  key: string;
  logId: string;
  source: 'post' | 'sequence';
  ref: string;
  title: string;
  setIndex: number | null;
  item: number | null;
  accountId: string | null;
  platform: Platform | null;
  handle: string | null;
  mediaIds: string[];
  caption: string;
  campaign: string;
  date: string;
  time: string;
  at: string;
  log: Log | null;
}

export interface TodayData {
  today: string;
  now: string;
  timezone: string;
  ready: Occurrence[];
  upcoming: Occurrence[];
  posted: Occurrence[];
}

export interface AggRow {
  name: string;
  posts: number;
  withResults: number;
  views: number;
  replies: number;
  orders: number;
  avgViews: number;
}

export interface Analytics {
  totals: Omit<AggRow, 'name'>;
  campaigns: AggRow[];
  platforms: AggRow[];
  weekdays: AggRow[];
  bestWeekday: string | null;
  top: Log[];
}

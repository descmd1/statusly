import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, getToken, revokeSession, Session, setSession } from './api';
import type { Account, Business, Caption, Media, User } from './types';

const BIZ_KEY = 'statusly.business';

function readBiz(): string | null {
  try {
    return localStorage.getItem(BIZ_KEY);
  } catch {
    return null;
  }
}
function writeBiz(id: string) {
  try {
    localStorage.setItem(BIZ_KEY, id);
  } catch {
    // ignore
  }
}

interface AppState {
  ready: boolean;
  user: User | null;
  businesses: Business[];
  business: Business | null;
  accounts: Account[];
  captions: Caption[];
  media: Media[];
  /** Prefixes a path with the active business, e.g. b('/posts') → /businesses/123/posts */
  b: (path: string) => string;
  signIn: (session: Session, user: User) => Promise<void>;
  signOut: () => void;
  updateUser: (user: User) => void;
  /** Reloads the signed-in user (e.g. after paying, to leave the paywall). */
  refreshUser: () => Promise<User>;
  selectBusiness: (id: string) => void;
  reloadBusinesses: () => Promise<Business[]>;
  reloadAccounts: () => Promise<void>;
  reloadCaptions: () => Promise<void>;
  reloadMedia: () => Promise<void>;
  toast: (message: string, kind?: 'ok' | 'error') => void;
}

const Ctx = createContext<AppState | null>(null);

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp outside AppProvider');
  return v;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [businessId, setBusinessId] = useState<string | null>(readBiz());
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [captions, setCaptions] = useState<Caption[]>([]);
  const [media, setMedia] = useState<Media[]>([]);
  const [toastMsg, setToastMsg] = useState<{ text: string; kind: 'ok' | 'error'; id: number } | null>(null);

  const business = businesses.find((x) => x.id === businessId) ?? businesses[0] ?? null;
  const bid = business?.id ?? null;

  const b = useCallback((path: string) => `/businesses/${bid}${path}`, [bid]);

  const toast = useCallback((text: string, kind: 'ok' | 'error' = 'ok') => {
    const id = Date.now();
    setToastMsg({ text, kind, id });
    window.setTimeout(() => setToastMsg((t) => (t?.id === id ? null : t)), kind === 'error' ? 6000 : 3000);
  }, []);

  const reloadBusinesses = useCallback(async () => {
    const list = await api<Business[]>('/businesses');
    setBusinesses(list);
    return list;
  }, []);

  const signOut = useCallback(() => {
    revokeSession();
    setUser(null);
    setBusinesses([]);
    setAccounts([]);
    setCaptions([]);
    setMedia([]);
  }, []);

  const signIn = useCallback(
    async (session: Session, u: User) => {
      setSession(session);
      setUser(u);
      if (u.pro) await reloadBusinesses();
    },
    [reloadBusinesses],
  );

  const refreshUser = useCallback(async () => {
    const { user: u } = await api<{ user: User }>('/auth/me');
    setUser(u);
    if (u.pro) await reloadBusinesses();
    return u;
  }, [reloadBusinesses]);

  // A 402 means the subscription ended mid-session: reload the user so the paywall shows.
  useEffect(() => {
    const onPaywall = () => void refreshUser().catch(() => undefined);
    window.addEventListener('statusly:paywall', onPaywall);
    return () => window.removeEventListener('statusly:paywall', onPaywall);
  }, [refreshUser]);

  // Restore session on load
  useEffect(() => {
    (async () => {
      if (getToken()) {
        try {
          const { user: u } = await api<{ user: User }>('/auth/me');
          setUser(u);
          if (u.pro) await reloadBusinesses();
        } catch {
          setSession(null);
        }
      }
      setReady(true);
    })();
    const onLogout = () => signOut();
    window.addEventListener('statusly:logout', onLogout);
    return () => window.removeEventListener('statusly:logout', onLogout);
  }, [reloadBusinesses, signOut]);

  const reloadAccounts = useCallback(async () => {
    if (bid) setAccounts(await api<Account[]>(`/businesses/${bid}/accounts`));
  }, [bid]);
  const reloadCaptions = useCallback(async () => {
    if (bid) setCaptions(await api<Caption[]>(`/businesses/${bid}/captions`));
  }, [bid]);
  const reloadMedia = useCallback(async () => {
    if (bid) setMedia(await api<Media[]>(`/businesses/${bid}/media`));
  }, [bid]);

  // Load business-scoped data whenever the active business changes
  useEffect(() => {
    setAccounts([]);
    setCaptions([]);
    setMedia([]);
    if (!bid) return;
    Promise.all([reloadAccounts(), reloadCaptions(), reloadMedia()]).catch((e) => toast(e.message, 'error'));
  }, [bid, reloadAccounts, reloadCaptions, reloadMedia, toast]);

  const selectBusiness = useCallback((id: string) => {
    writeBiz(id);
    setBusinessId(id);
  }, []);

  const value = useMemo<AppState>(
    () => ({
      ready,
      user,
      businesses,
      business,
      accounts,
      captions,
      media,
      b,
      signIn,
      signOut,
      updateUser: setUser,
      refreshUser,
      selectBusiness,
      reloadBusinesses,
      reloadAccounts,
      reloadCaptions,
      reloadMedia,
      toast,
    }),
    [ready, user, businesses, business, accounts, captions, media, b, signIn, signOut, refreshUser, selectBusiness, reloadBusinesses, reloadAccounts, reloadCaptions, reloadMedia, toast],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      {toastMsg && (
        <div className={`toast ${toastMsg.kind}`} role="status" aria-live="polite">
          {toastMsg.text}
        </div>
      )}
    </Ctx.Provider>
  );
}

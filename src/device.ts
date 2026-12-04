/**
 * Device features: installing Statusly to the home screen, and push notifications
 * for due posts. Both need the service worker in /public/sw.js.
 */
import { useEffect, useState } from 'react';
import { api } from './api';

// ---------------------------------------------------------------- service worker

let registration: Promise<ServiceWorkerRegistration | null> = Promise.resolve(null);

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  registration = navigator.serviceWorker.register('/sw.js').catch(() => null);
}

// ---------------------------------------------------------------- install

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const installListeners = new Set<() => void>();
const notifyInstall = () => installListeners.forEach((f) => f());

/** Call once at startup: Chrome fires beforeinstallprompt early, before React renders. */
export function captureInstallPrompt() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    notifyInstall();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    notifyInstall();
  });
}

export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

export const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export type InstallState = 'installed' | 'prompt' | 'ios' | 'unavailable';

/** Whether the app can be installed here, and how. */
export function useInstall(): { state: InstallState; install: () => Promise<boolean> } {
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => force((n) => n + 1);
    installListeners.add(f);
    return () => void installListeners.delete(f);
  }, []);
  const state: InstallState = isStandalone() ? 'installed' : deferredPrompt ? 'prompt' : isIos() ? 'ios' : 'unavailable';
  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    deferredPrompt = null;
    notifyInstall();
    return outcome === 'accepted';
  };
  return { state, install };
}

// ---------------------------------------------------------------- push

export type PushState =
  | 'on' // subscribed on this device
  | 'off' // can be turned on
  | 'blocked' // the user denied permission in the browser
  | 'needs-install' // iPhone/iPad: push only works once added to the home screen
  | 'unsupported' // browser can't, or the server has no push keys
  | 'loading';

const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

function base64UrlToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

let serverKey: Promise<string | null> | null = null;
const getServerKey = () => (serverKey ??= api<{ publicKey: string | null }>('/push/key').then((r) => r.publicKey).catch(() => null));

async function currentState(): Promise<PushState> {
  if (!pushSupported()) return isIos() && !isStandalone() ? 'needs-install' : 'unsupported';
  if (!(await getServerKey())) return 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  const reg = await registration;
  const sub = await reg?.pushManager.getSubscription();
  return sub ? 'on' : 'off';
}

/** Push notification state for this device, with actions to turn it on or off. */
export function usePush() {
  const [state, setState] = useState<PushState>('loading');
  useEffect(() => {
    void currentState().then(setState);
  }, []);

  const enable = async (): Promise<PushState> => {
    const key = await getServerKey();
    const reg = await registration;
    if (!key || !reg) {
      setState('unsupported');
      return 'unsupported';
    }
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      const s = permission === 'denied' ? 'blocked' : 'off';
      setState(s);
      return s;
    }
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToBytes(key) }));
    await api('/push/subscribe', { body: sub.toJSON() });
    setState('on');
    return 'on';
  };

  const disable = async () => {
    const reg = await registration;
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await api('/push/unsubscribe', { body: { endpoint: sub.endpoint } }).catch(() => undefined);
      await sub.unsubscribe();
    }
    setState('off');
  };

  return { state, enable, disable };
}

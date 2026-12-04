/* Statusly service worker: makes the app installable and shows push notifications.
 * It deliberately caches nothing, so a new deploy is always picked up straight away. */

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

// Page loads go to the network; only when offline is a small notice shown instead.
self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return;
  event.respondWith(
    fetch(event.request).catch(
      () =>
        new Response(
          '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Statusly</title>' +
            '<body style="font-family:system-ui,sans-serif;background:#111614;color:#e5e7eb;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center;padding:24px">' +
            '<div><h1 style="color:#22c55e">You’re offline</h1><p>Statusly needs an internet connection. Reconnect and try again.</p>' +
            '<button onclick="location.reload()" style="padding:12px 20px;border-radius:999px;border:0;background:#22c55e;color:#06140b;font-weight:700">Try again</button></div>',
          { headers: { 'Content-Type': 'text/html; charset=utf-8' } },
        ),
    ),
  );
});

// Reminder from the server: { title, body, url, tag }
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'Statusly', {
      body: data.body || 'A post is ready to share.',
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: data.tag || 'statusly',
      renotify: true,
      data: { url: data.url || '/' },
    }),
  );
});

// Tapping the notification opens the post: reuse an open Statusly window if there is one.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || '/', self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const existing = windows.find((w) => new URL(w.url).origin === self.location.origin);
      if (existing) {
        await existing.focus();
        return existing.navigate(url);
      }
      return self.clients.openWindow(url);
    })(),
  );
});

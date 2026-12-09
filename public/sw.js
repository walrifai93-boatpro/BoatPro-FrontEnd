/*
 * BoatPro portal service worker — browser (Web Push) notifications only.
 *
 * It caches nothing and intercepts no requests: its whole job is to show a
 * notification the backend pushed while the portal tab is closed, and to open
 * the right console page when one is clicked. The portal uses a HashRouter and
 * can be hosted in a subfolder, so pages are opened as `<scope>#<path>`.
 */

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let msg = {};
  try {
    msg = event.data ? event.data.json() : {};
  } catch (_) {
    msg = { title: 'BoatPro', body: event.data ? event.data.text() : '' };
  }
  const title = msg.title || 'BoatPro';
  const options = {
    body: msg.body || '',
    icon: new URL('logo.png', self.registration.scope).href,
    badge: new URL('favicon.png', self.registration.scope).href,
    data: { url: typeof msg.url === 'string' && msg.url.startsWith('/') ? msg.url : '/notifications' },
    // A repeat of the same reminder replaces the earlier one instead of stacking.
    tag: msg.tag || undefined,
    renotify: !!msg.tag,
    // An SOS or a fraud alert stays on screen until someone deals with it.
    requireInteraction: !!msg.urgent,
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const path = (event.notification.data && event.notification.data.url) || '/notifications';
  const target = new URL('#' + path, self.registration.scope).href;

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      // Reuse an open portal tab rather than piling up new ones.
      for (const client of windows) {
        if (client.url.startsWith(self.registration.scope) && 'focus' in client) {
          await client.focus();
          if ('navigate' in client) {
            try {
              await client.navigate(target);
            } catch (_) {
              /* cross-origin or not controlled — the focus is enough */
            }
          }
          return;
        }
      }
      await self.clients.openWindow(target);
    })()
  );
});

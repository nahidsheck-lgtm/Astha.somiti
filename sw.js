// Astha Somiti live web updater with offline fallback.
const CACHE_NAME = 'astha-somiti-live-v1';
const APP_SHELL_URL = new URL('./', self.registration.scope).href;
const LIVE_BASE_URL = 'https://nahidsheck-lgtm.github.io/Astha.somiti/';

self.addEventListener('install', event => {
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(
      names.filter(name => name.startsWith('astha-somiti-') && name !== CACHE_NAME)
           .map(name => caches.delete(name))
    );
    await self.clients.claim();
  })());
});

function liveUrlFor(requestUrl) {
  const request = new URL(requestUrl);
  const scope = new URL(self.registration.scope);
  if (request.origin !== scope.origin || !request.pathname.startsWith(scope.pathname)) return null;
  const relativePath = request.pathname.slice(scope.pathname.length);
  const target = new URL(relativePath || './', LIVE_BASE_URL);
  target.search = request.search;
  return target.href;
}

async function getLiveOrLocal(request, cache) {
  const liveUrl = liveUrlFor(request.url);
  if (liveUrl) {
    try {
      const liveResponse = await fetch(liveUrl, { cache: 'no-store', redirect: 'follow' });
      const type = liveResponse.headers.get('content-type') || '';
      const isNavigation = request.mode === 'navigate';
      const valid = liveResponse.ok &&
        (isNavigation ? /text\/html/i.test(type) : !/text\/html/i.test(type) || request.destination === 'document');
      if (valid && (liveResponse.type === 'cors' || liveResponse.type === 'basic')) {
        await cache.put(request, liveResponse.clone());
        if (isNavigation) await cache.put(APP_SHELL_URL, liveResponse.clone());
        return liveResponse;
      }
    } catch (error) {
      // Continue to bundled app and cached copy when the live host is unavailable.
    }
  }

  try {
    const localResponse = await fetch(request, { cache: 'no-cache' });
    if (localResponse && localResponse.ok && localResponse.type === 'basic') {
      await cache.put(request, localResponse.clone());
      if (request.mode === 'navigate') await cache.put(APP_SHELL_URL, localResponse.clone());
    }
    return localResponse;
  } catch (error) {
    const cached = await cache.match(request) ||
      (request.mode === 'navigate' ? await cache.match(APP_SHELL_URL) : null);
    return cached || Response.error();
  }
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Do not proxy Firebase, authentication, API, or other dynamic endpoints.
  const path = url.pathname.toLowerCase();
  if (/\/(identitytoolkit|securetoken|firestore|googleapis|api)\//.test(path)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    return getLiveOrLocal(request, cache);
  })());
});

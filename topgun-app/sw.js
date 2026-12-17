/* ==========================================================================
   TOPGUN [TOPG] 작전앱 — Service Worker
   앱 셸(HTML·CSS·JS·아이콘·패치 스냅샷)을 미리 캐시해 오프라인에서도 열립니다.
   Supabase·Steam 같은 외부 API 는 캐시하지 않고 그대로 네트워크로 보냅니다.
   파일을 고치면 VERSION 을 올리면 새 캐시로 교체됩니다.
   ========================================================================== */
'use strict';

const VERSION = 'topgun-app-v1.0.12';
const SHELL_CACHE = VERSION + '-shell';
const RUNTIME_CACHE = VERSION + '-runtime';
const SCOPE = self.registration ? self.registration.scope : self.location.href.replace(/sw\.js.*$/, '');

const SHELL = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.webmanifest',
  './data/patches.json',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/icon-maskable-512.png',
  './assets/apple-touch-icon.png',
  './assets/patch.png',
  './assets/favicon.png',
  './assets/og-image.png'
];

const abs = (path) => new URL(path, SCOPE).href;

/* 앱 셸 미리 받기 한도 시간 — 한 파일이 응답 없이 매달리면 설치가 영영 끝나지 않아
   옛 캐시가 계속 쓰이게 됩니다. 그 경우만 건너뛰고 설치는 반드시 완료시킵니다. */
const SHELL_FETCH_TIMEOUT_MS = 10000;

function fetchShell(path) {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = setTimeout(() => { if (ctrl) ctrl.abort(); }, SHELL_FETCH_TIMEOUT_MS);
  const init = { cache: 'reload' };
  if (ctrl) init.signal = ctrl.signal;
  return fetch(new Request(abs(path), init)).finally(() => clearTimeout(timer));
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    await Promise.all(SHELL.map(async (path) => {
      try {
        const res = await fetchShell(path);
        if (res && (res.ok || res.type === 'opaque')) await cache.put(abs(path), res);
      } catch (e) {
        /* 한 파일이 실패·시간 초과해도 설치는 계속 */
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map((key) => {
      if (key.indexOf('topgun-app-') === 0 && key !== SHELL_CACHE && key !== RUNTIME_CACHE) {
        return caches.delete(key);
      }
      return Promise.resolve(false);
    }));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'SKIP_WAITING') self.skipWaiting();
});

/* 모든 캐시에서 찾기 (셸 캐시 → 런타임 캐시) */
async function matchAny(requestOrUrl) {
  try {
    const hit = await caches.match(requestOrUrl, { ignoreSearch: true });
    if (hit) return hit;
  } catch (e) { /* 무시 */ }
  return null;
}

async function putRuntime(request, response) {
  try {
    const cache = await caches.open(RUNTIME_CACHE);
    await cache.put(request, response);
  } catch (e) { /* 저장 실패는 무시 */ }
}

async function putShell(key, response) {
  try {
    const cache = await caches.open(SHELL_CACHE);
    await cache.put(key, response);
  } catch (e) { /* 저장 실패는 무시 */ }
}

function offlineResponse() {
  return new Response('오프라인 상태입니다. 앱을 한 번 열어 두면 캐시에서 열립니다.', {
    status: 503,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  });
}

/* 문서: 네트워크 우선(최신 HTML), 실패하면 캐시된 앱 셸 */
async function handleNavigation(request) {
  try {
    const fresh = await fetch(request);
    if (fresh && fresh.ok) putShell(abs('./index.html'), fresh.clone());
    return fresh;
  } catch (e) {
    const cached = (await matchAny(request)) || (await matchAny(abs('./index.html'))) || (await matchAny(abs('./')));
    return cached || offlineResponse();
  }
}

/* 정적 파일: 캐시 우선 + 뒤에서 갱신(오프라인에서도 항상 열림) */
async function handleStatic(request) {
  const cached = await matchAny(request);
  const network = fetch(request).then((res) => {
    if (res && res.ok && res.type === 'basic') putRuntime(request, res.clone());
    return res;
  }).catch(() => null);

  if (cached) return cached;
  const fresh = await network;
  if (fresh) return fresh;
  const shell = await matchAny(abs('./index.html'));
  return shell || offlineResponse();
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  let url;
  try { url = new URL(request.url); } catch (e) { return; }

  // 외부 API(Supabase · Steam)는 캐시하지 않고 그대로 통과
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/rest/v1/') >= 0) return;

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigation(request));
    return;
  }

  event.respondWith(handleStatic(request));
});

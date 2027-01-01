/* FC 온라인 상대 분석기 — 기본 앱 셸 캐시 서비스 워커
   정적 파일(HTML·매니페스트·아이콘)을 캐시해 두었다가 네트워크가 없어도 화면을 보여 줍니다.
   NEXON Open API(open.api.nexon.com)와 캡처 글자 읽기(OCR)에 쓰는 CDN(cdn.jsdelivr.net,
   tessdata.projectnaptha.com) 등 외부 도메인 요청은 가로채지 않고 네트워크로 그대로 보냅니다. */
const CACHE_NAME = 'fc-scout-v2';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  /* 외부 도메인(open.api.nexon.com 등): 캐시하지 않고 네트워크 패스스루 */
  if (url.origin !== self.location.origin) return;

  /* 페이지 이동: 네트워크 우선, 실패하면 캐시된 index.html */
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html')))
    );
    return;
  }

  /* 정적 자산: 캐시 우선, 없으면 네트워크에서 받아 캐시 */
  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      });
    })
  );
});

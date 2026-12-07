/* Misto · 奇点俱乐部 PWA & 多媒体缓存 Service Worker
 * - 静态图标与清单：Cache-First（misto-pwa-v2）
 * - 多媒体资源（OSS 图片/头像/封面、站内 banners & sounds）：按去签名 query 后的 origin+pathname 做 Cache-First + 上限 200 条自动淘汰（misto-media-v1）
 * - HTML 页面与实时接口：一律网络优先，不拦截长连接
 */
const STATIC_CACHE = "misto-pwa-v2";
const MEDIA_CACHE = "misto-media-v1";
const MAX_MEDIA_ENTRIES = 200;

const PRECACHE_URLS = [
  "/manifest.webmanifest",
  "/icon.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
  "/sounds/misto-dewdrop.wav",
  "/sounds/misto-starlight.wav",
  "/sounds/misto-marimba.wav",
];

const MEDIA_EXT_RE = /\.(png|jpe?g|webp|gif|avif|svg|ico|wav|mp3|ogg|m4a)$/i;
const MEDIA_HOSTS = new Set([
  "oss.astro-talk.org",
  "astro-publish.oss-cn-hongkong.aliyuncs.com",
]);

function isStaticAsset(url) {
  return (
    url.origin === self.location.origin &&
    (url.pathname === "/manifest.webmanifest" ||
      url.pathname === "/icon.svg" ||
      url.pathname.startsWith("/icons/") ||
      url.pathname.startsWith("/sounds/") ||
      url.pathname.startsWith("/banners/"))
  );
}

function isCacheableMedia(req, url) {
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/_next/")) {
    return false;
  }
  if (MEDIA_HOSTS.has(url.hostname)) {
    return true;
  }
  if (req.destination === "image" || req.destination === "audio") {
    return true;
  }
  return MEDIA_EXT_RE.test(url.pathname);
}

function mediaCacheKey(url) {
  // 去除签名 query 参数，确保同一 OSS 对象每次重新签名仍可命中本地缓存
  return `${url.origin}${url.pathname}`;
}

async function trimMediaCache(cache) {
  const keys = await cache.keys();
  if (keys.length <= MAX_MEDIA_ENTRIES) return;
  const overflow = keys.length - MAX_MEDIA_ENTRIES;
  await Promise.all(keys.slice(0, overflow).map((k) => cache.delete(k)));
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  const keep = new Set([STATIC_CACHE, MEDIA_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.protocol !== "http:" && url.protocol !== "https:") return;

  // 1. 本站固定静态资产（图标、音效、预置封面）：Cache-First
  if (isStaticAsset(url)) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        const res = await fetch(req);
        if (res && res.ok) {
          void cache.put(req, res.clone());
        }
        return res;
      }),
    );
    return;
  }

  // 2. 多媒体文件（含 OSS 签名图片/头像/封面/音频）：去签名 Key Cache-First + LRU 上限淘汰
  if (isCacheableMedia(req, url)) {
    const key = mediaCacheKey(url);
    event.respondWith(
      caches.open(MEDIA_CACHE).then(async (cache) => {
        const cached = await cache.match(key);
        if (cached) return cached;
        const res = await fetch(req);
        if (res && (res.ok || res.type === "opaque")) {
          await cache.put(key, res.clone()).catch(() => {});
          void trimMediaCache(cache);
        }
        return res;
      }),
    );
    return;
  }

  // 3. 本站页面与其余请求：网络优先，离线时回退缓存
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req).catch(() => caches.match(req).then((cached) => cached || Response.error())),
    );
  }
});

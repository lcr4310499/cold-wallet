// 离线缓存：安装时缓存全部静态文件，之后页面所有请求只从本地缓存读取、绝不转发到网络。
// 注意：为防止浏览器在联网状态下检查 sw.js 更新，首次缓存并核对 SHA-256 后应让设备保持永久离线。
const VERSION = "1.3.0";
const CACHE = "cold-wallet-" + VERSION;
const PAGE = "cold-wallet.html";
const ASSETS = [PAGE, "manifest.webmanifest", "icon-180.png", "icon-512.png"];

const url = (p) => new URL(p, self.registration.scope).href;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(ASSETS.map((p) => new Request(url(p), { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(event.request, { ignoreSearch: true });
    if (hit) return hit;
    if (event.request.mode === "navigate") {
      const page = await cache.match(url(PAGE));
      if (page) return page;
    }
    return new Response("", { status: 404, statusText: "Offline Cache Only" });
  })());
});

// 页面询问时，返回缓存中页面文件的版本与 SHA-256，供用户与发布的哈希核对
self.addEventListener("message", (event) => {
  if (event.data !== "status" || !event.ports[0]) return;
  event.waitUntil((async () => {
    const res = await (await caches.open(CACHE)).match(url(PAGE));
    let sha256 = null;
    if (res) {
      const digest = await crypto.subtle.digest("SHA-256", await res.arrayBuffer());
      sha256 = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
    }
    event.ports[0].postMessage({ version: VERSION, cached: !!res, sha256 });
  })());
});

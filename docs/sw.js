/* Clinic OS v2.0 Resilient Offline-First Service Worker (0 AI Tokens) */
"use strict";

const CACHE_NAME = "clinic-os-v2.0.0";

const APP_SHELL_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/styles.css",
  "./js/store.js",
  "./js/search.js",
  "./js/safety_engine.js",
  "./js/calculators.js",
  "./js/market_db.js",
  "./js/rx_builder.js",
  "./js/renderers.js",
  "./js/app.js"
];

const OPTIONAL_DATA_ASSETS = [
  "./data/clinic_bundle.json",
  "./data/meta.json",
  "./data/eg_market.json"
];

async function cacheUrlsResiliently(cache, urls, forceNetwork) {
  await Promise.allSettled(
    urls.map((url) =>
      fetch(url, forceNetwork ? { cache: "no-store" } : undefined)
        .then((res) => {
          if (res && res.ok) {
            return cache.put(url, res.clone());
          }
          return null;
        })
        .catch(() => null)
    )
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(async (cache) => {
        // Cache every asset independently so a single missing optional file never breaks offline install
        await cacheUrlsResiliently(cache, APP_SHELL_ASSETS, true);
        await cacheUrlsResiliently(cache, OPTIONAL_DATA_ASSETS, true);
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (!event.data) return;
  if (event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
  if (event.data.type === "REFRESH_DATA") {
    event.waitUntil(
      caches.open(CACHE_NAME).then((cache) =>
        cacheUrlsResiliently(cache, OPTIONAL_DATA_ASSETS, true)
      )
    );
  }
  if (event.data.type === "REFRESH_ALL") {
    event.waitUntil(
      caches.open(CACHE_NAME).then(async (cache) => {
        await cacheUrlsResiliently(cache, APP_SHELL_ASSETS, true);
        await cacheUrlsResiliently(cache, OPTIONAL_DATA_ASSETS, true);
      })
    );
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Network-first for meta.json so app detects new GitHub builds immediately when online
  if (url.pathname.endsWith("/meta.json")) {
    event.respondWith(
      fetch(req, { cache: "no-store" })
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Navigation requests (opening PWA in Airplane Mode): serve cached index.html cleanly
  if (req.mode === "navigate") {
    event.respondWith(
      caches.match("./index.html").then((cachedIndex) => {
        const net = fetch(req)
          .then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put("./index.html", copy));
            }
            return res;
          })
          .catch(() => null);

        if (cachedIndex) {
          event.waitUntil(net);
          return cachedIndex;
        }
        return net.then((res) => res || caches.match("./"));
      })
    );
    return;
  }

  // Cache-first with background revalidation for instant 0ms offline startup
  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => null);

      if (cached) {
        event.waitUntil(networkFetch);
        return cached;
      }
      return networkFetch.then((res) => res || caches.match("./index.html"));
    })
  );
});

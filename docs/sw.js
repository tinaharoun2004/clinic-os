/* Clinic OS Offline-First Service Worker (0 AI Tokens) */
"use strict";

const CACHE_NAME = "clinic-os-v1.0.0";

const APP_SHELL_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icon.png",
  "./css/styles.css",
  "./js/store.js",
  "./js/search.js",
  "./js/safety_engine.js",
  "./js/calculators.js",
  "./js/renderers.js",
  "./js/app.js"
];

const OPTIONAL_DATA_ASSETS = [
  "./data/clinic_bundle.json",
  "./data/meta.json"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(APP_SHELL_ASSETS);
      await Promise.allSettled(
        OPTIONAL_DATA_ASSETS.map((url) =>
          fetch(url, { cache: "no-store" })
            .then((res) => {
              if (res && res.ok) {
                return cache.put(url, res);
              }
              return null;
            })
            .catch(() => null)
        )
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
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
        Promise.allSettled(
          OPTIONAL_DATA_ASSETS.map((url) =>
            fetch(url, { cache: "no-store" }).then((res) => {
              if (res && res.ok) return cache.put(url, res);
              return null;
            })
          )
        )
      )
    );
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Network-first for meta.json so app detects new GitHub builds immediately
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

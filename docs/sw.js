/* Clinic OS v2.3.0 Offline-First Service Worker (Fresh Online + Instant Airplane Mode + SA STG + Visual Atlas Cache) */
"use strict";

const CACHE_NAME = "clinic-os-v2.3.0";
const ATLAS_CACHE_NAME = "clinic-os-atlas-v1";
const NETWORK_TIMEOUT_MS = 2500;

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
  "./js/stg_db.js",
  "./js/drug_images.js",
  "./js/rx_builder.js",
  "./js/renderers.js",
  "./js/app.js"
];

const OPTIONAL_DATA_ASSETS = [
  "./data/clinic_bundle.json",
  "./data/meta.json",
  "./data/eg_market.json",
  "./data/sa_stg_diseases.json",
  "./data/visual_atlas.json"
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

function fetchWithTimeout(req, timeoutMs) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Network timeout")), timeoutMs);
    fetch(req, { cache: "no-store" })
      .then((res) => {
        clearTimeout(timer);
        resolve(res);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(async (cache) => {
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
            .filter((key) => key !== CACHE_NAME && key !== ATLAS_CACHE_NAME)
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

  // Visual Drug Atlas images (./img/atlas/*.webp): Fast Cache-First permanently in dedicated atlas cache
  // Never resolves to null so iPad Safari never stalls painting visible WebP thumbnails!
  if (url.pathname.includes("/img/atlas/")) {
    event.respondWith(
      caches.open(ATLAS_CACHE_NAME).then((cache) =>
        cache.match(req, { ignoreSearch: true }).then((cached) => {
          if (cached) return cached;
          return fetch(req)
            .then((res) => {
              if (res && res.ok) {
                cache.put(req, res.clone());
              }
              return res;
            })
            .catch(() => Response.error());
        })
      )
    );
    return;
  }

  // Large offline databases (27k EG market + 1,277 SA STG diseases): Cache-First + background revalidate
  if (url.pathname.endsWith("/eg_market.json") || url.pathname.endsWith("/sa_stg_diseases.json")) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const net = fetch(req)
          .then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(req, copy));
            }
            return res;
          })
          .catch(() => cached || Response.error());
        if (cached) {
          event.waitUntil(net);
          return cached;
        }
        return net;
      })
    );
    return;
  }

  // Navigation & App Shell (.html, .css, .js, clinic_bundle.json, visual_atlas.json, meta.json):
  // Network-First with fast 2.5s timeout -> instant Cache fallback when offline!
  event.respondWith(
    fetchWithTimeout(req, NETWORK_TIMEOUT_MS)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          const cacheKey = req.mode === "navigate" ? "./index.html" : req;
          caches.open(CACHE_NAME).then((c) => c.put(cacheKey, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then((cached) => {
          if (cached) return cached;
          if (req.mode === "navigate") {
            return caches.match("./index.html").then((idx) => idx || caches.match("./"));
          }
          return Response.error();
        })
      )
  );
});

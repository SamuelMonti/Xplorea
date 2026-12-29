"use strict";

// Keeps a copy of the pages and pictures already seen, used only when there is no connection.
// Personal information (Supabase, /api) is never kept here.
const CACHE = "xplorea-1";
const FIRST = ["/offline.html", "/css/common.css", "/css/site.css", "/css/responsive.css", "/images/logo.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FIRST)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((names) => Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin || /^\/(api|supabase|local|downloads)\//.test(url.pathname) || request.headers.has("range")) return;
  // One copy per page: what follows the "?" can hold a private link and is not kept.
  const key = url.origin + url.pathname;
  event.respondWith(fetch(request).then((response) => {
    if (response.ok && response.type === "basic" && !response.redirected) {
      const copy = response.clone();
      event.waitUntil(caches.open(CACHE).then((cache) => cache.put(key, copy)));
    }
    return response;
  }).catch(async () => (await caches.match(key)) || (request.mode === "navigate" && (await caches.match("/offline.html"))) || Response.error()));
});

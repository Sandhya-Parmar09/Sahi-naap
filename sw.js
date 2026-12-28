// Lets the app open without internet.
// App files: newest from the network, saved copy when offline. Large vendor files never change, so they are reused.
const CACHE = "sahi-naap-1";
const APP = ["./", "index.html", "manifest.webmanifest", "css/app.css", "vendor/fonts/anek.css", "vendor/fonts/anek-latin.woff2", "icons/icon.svg", "icons/icon-192.png",
  "js/app.js", "js/chart.js", "js/checks.js", "js/devices.js", "js/i18n.js", "js/segments.js", "js/session.js", "js/store.js", "js/talk.js"];

self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(APP)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("sahi-naap-") && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(url.pathname.includes("/vendor/") ? saved(e.request) : fresh(e.request));
});
async function keep(request, response) {
  if (response.ok && response.status === 200) await (await caches.open(CACHE)).put(request, response.clone()).catch(() => {});
  return response;
}
async function saved(request) { return (await caches.match(request)) || keep(request, await fetch(request)); }
async function fresh(request) {
  try { return await keep(request, await fetch(request, { cache: "no-cache" })); }
  catch (error) {
    const copy = await caches.match(request, { ignoreSearch: true }) || (request.mode === "navigate" && await caches.match("index.html"));
    if (copy) return copy;
    throw error;
  }
}

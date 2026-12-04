// build.mjs prefixes the release fingerprint and the offline file list.
const prefix = "ob-ward-shell-";
const cacheName = prefix + release;
const scope = new URL(self.registration.scope);
const indexPath = new URL("index.html", scope).pathname;
const shellUrl = name => name === "index.html" ? scope.href : new URL(name, scope).href;
const shell = new Set(shellFiles.map(shellUrl));
const mediaTypes = {
  html: ["text/html"],
  css: ["text/css"],
  mjs: ["text/javascript", "application/javascript", "application/ecmascript"],
  webmanifest: ["application/manifest+json", "application/json", "application/octet-stream"],
  png: ["image/png"],
  webp: ["image/webp"],
  woff2: ["font/woff2", "application/font-woff", "application/octet-stream"]
};
let preparation;

async function cacheShell() {
  const cache = await caches.open(cacheName);
  const existing = new Set((await cache.keys()).map(request => request.url));
  if ([...shell].every(url => existing.has(url))) return;

  // Consume each validated response as it arrives. Remove an incomplete release if a fetch fails.
  const writes = await Promise.allSettled(shellFiles.map(async name => {
    const url = shellUrl(name);
    const response = await fetch(url, { cache: "reload", credentials: "same-origin", redirect: "error" });
    const kind = name.slice(name.lastIndexOf(".") + 1);
    const type = response.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
    if (!response.ok || !mediaTypes[kind]?.includes(type)) throw new Error("App resource unavailable");
    if (name === "index.html" && !(await response.clone().text()).includes(`data-ward-release="${release}"`)) {
      throw new Error("App shell release unavailable");
    }
    await cache.put(url, response);
  }));
  const failure = writes.find(result => result.status === "rejected");
  if (failure) {
    await caches.delete(cacheName);
    throw failure.reason;
  }
}

function prepare() {
  preparation ??= cacheShell().finally(() => { preparation = undefined; });
  return preparation;
}

self.addEventListener("install", event => {
  event.waitUntil(prepare().then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("message", event => {
  const reply = event.ports[0];
  const ready = "ward-offline-ready";
  if (!reply || (event.data !== ready && event.data !== `${ready}:${release}`)) return;
  event.waitUntil(prepare().then(() => reply.postMessage(true), () => reply.postMessage(false)));
});

self.addEventListener("fetch", event => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== scope.origin) return;

  let fallback;
  if (request.mode === "navigate"
      && [scope.pathname, indexPath].includes(url.pathname)
      && [...url.searchParams.keys()].every(key => key === "tool")) {
    fallback = scope.href;
  } else if (shell.has(url.href)) {
    fallback = url.href;
  }
  if (fallback) {
    // Preserve sign-in redirects and server responses while connected. Use local files after a network failure.
    event.respondWith(fetch(request).catch(async () => (await caches.match(fallback, { cacheName })) ?? Response.error()));
  }
});

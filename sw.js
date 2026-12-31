// Startet die App auch ohne Empfang. Die Einkaufsdaten selbst speichert Firebase auf dem Gerät.
// Nur nötig, wenn sich Symbole oder die Firebase-Version ändern: Nummer erhöhen.
const CACHE = "einkaufsliste-5";
const FILES = [
  "./", "./manifest.json", "./icon-180.png", "./icon-192.png", "./icon-512.png",
  "https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js",
  "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js",
  "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js"
].map(file => new URL(file, self.registration.scope).href);
const PAGE = FILES[0];

self.addEventListener("install", event => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)));
});

self.addEventListener("activate", event => event.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith("einkaufsliste-") && name !== CACHE) await caches.delete(name);
  await self.clients.claim();
})()));

// Seite: neueste Version, wenn sie sofort da ist, sonst die gespeicherte. Die neue wird dann beim nächsten Start benutzt.
// Der Knopf „Aktualisieren“ (?t=) wartet länger auf die neueste.
async function page(event) {
  const cache = await caches.open(CACHE);
  const fresh = fetch(PAGE, { cache: "no-cache" }).then(async response => {
    if (!response.ok) throw new Error(response.status);
    await cache.put(PAGE, response.clone());
    return response;
  });
  event.waitUntil(fresh.catch(() => {}));
  const stored = await cache.match(PAGE);
  if (!stored) return fresh;
  const wait = new Promise(resolve => setTimeout(() => resolve(stored), event.request.url.includes("?t=") ? 3000 : 600));
  return Promise.race([fresh, wait]).catch(() => stored);
}

self.addEventListener("fetch", event => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = request.url.split(/[?#]/)[0];
  if (request.mode === "navigate") {
    if (url === PAGE || url === PAGE + "index.html") event.respondWith(page(event));
  } else if (FILES.includes(url)) {
    event.respondWith(caches.match(url).then(stored => stored || fetch(request)));
  }
});

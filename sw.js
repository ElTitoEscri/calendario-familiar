// Service worker: guarda una copia de la app para que abra rápido y sin cobertura.
// Estrategia "primero red, si falla usar la copia guardada".
// Si cambias archivos y no ves los cambios en el móvil, sube el número de versión.
const CACHE = "calendario-familiar-v5";
const ARCHIVOS = [
  "./", "./index.html", "./css/styles.css",
  "./js/config.js", "./js/store.js", "./js/app.js",
  "./manifest.json", "./icons/icon-192.png", "./icons/icon-512.png"
];
const HOSTS_CACHEABLES = [self.location.host, "cdn.jsdelivr.net", "www.gstatic.com"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(claves => Promise.all(claves.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || !HOSTS_CACHEABLES.includes(url.host)) return;
  // Los archivos propios se piden siempre comprobando con el servidor si hay
  // versión nueva (sin esto, el navegador podía usar una copia de hasta 10 min).
  const propio = url.host === self.location.host;
  e.respondWith(
    fetch(e.request, propio ? { cache: "no-cache" } : undefined)
      .then(resp => {
        if (resp.ok) {
          const copia = resp.clone();
          caches.open(CACHE).then(c => c.put(e.request, copia));
        }
        return resp;
      })
      .catch(() => caches.match(e.request))
  );
});

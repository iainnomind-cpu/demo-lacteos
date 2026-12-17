/* Itzania ERP — service worker.
 *
 * Hace que el sistema abra y funcione con el celular en modo avión. La
 * primera vez que se abre con señal se guarda todo lo necesario; de ahí en
 * adelante la aplicación arranca desde el propio dispositivo.
 *
 * Estrategia:
 *   - Navegación: primero la red con un límite de 3 segundos (para no dejar
 *     al repartidor esperando con media barra de señal), y si no contesta,
 *     la copia guardada.
 *   - Archivos del build (/_next/static): primero la copia; no cambian nunca
 *     porque llevan el hash en el nombre.
 *   - Todo lo demás del propio sitio: se sirve la copia y se refresca atrás.
 */

const CACHE = "itzania-v1";
const PORTADA = "/";

const ESENCIALES = [
  "/",
  "/acopio",
  "/acopio/liquidacion",
  "/produccion",
  "/calidad",
  "/inventario",
  "/clientes",
  "/clientes/mapa",
  "/rutas",
  "/despacho",
  "/pos",
  "/gastos",
  "/reportes",
  "/manifest.webmanifest",
  "/icono.svg",
];

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // Una ruta que falle no debe tumbar la instalación completa.
      await Promise.all(
        ESENCIALES.map((url) => cache.add(url).catch(() => undefined)),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    (async () => {
      const nombres = await caches.keys();
      await Promise.all(nombres.filter((n) => n !== CACHE).map((n) => caches.delete(n)));
      await self.clients.claim();
    })(),
  );
});

function esMismoSitio(url) {
  return new URL(url).origin === self.location.origin;
}

async function redConLimite(peticion, ms) {
  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), ms);
  try {
    return await fetch(peticion, { signal: control.signal });
  } finally {
    clearTimeout(reloj);
  }
}

self.addEventListener("fetch", (evento) => {
  const peticion = evento.request;
  if (peticion.method !== "GET" || !esMismoSitio(peticion.url)) return;

  const url = new URL(peticion.url);

  // Páginas del sistema.
  if (peticion.mode === "navigate") {
    evento.respondWith(
      (async () => {
        try {
          const red = await redConLimite(peticion, 3000);
          const cache = await caches.open(CACHE);
          cache.put(peticion, red.clone());
          return red;
        } catch {
          const cache = await caches.open(CACHE);
          return (
            (await cache.match(peticion)) ??
            (await cache.match(url.pathname)) ??
            (await cache.match(PORTADA)) ??
            new Response("Sin conexión y sin copia guardada de esta pantalla.", {
              status: 503,
              headers: { "Content-Type": "text/plain; charset=utf-8" },
            })
          );
        }
      })(),
    );
    return;
  }

  // Archivos del build: nunca cambian, se sirven de la copia.
  if (url.pathname.startsWith("/_next/static") || url.pathname.startsWith("/icono")) {
    evento.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        const guardado = await cache.match(peticion);
        if (guardado) return guardado;
        const red = await fetch(peticion);
        cache.put(peticion, red.clone());
        return red;
      })(),
    );
    return;
  }

  // Resto: copia primero, y se actualiza por detrás para la próxima vez.
  evento.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const guardado = await cache.match(peticion);
      const red = fetch(peticion)
        .then((r) => {
          if (r.ok) cache.put(peticion, r.clone());
          return r;
        })
        .catch(() => guardado);
      return guardado ?? (await red);
    })(),
  );
});

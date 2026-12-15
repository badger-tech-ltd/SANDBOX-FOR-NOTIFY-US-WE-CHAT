
/* =========================================
   NOTIFY US WE CHAT — SERVICE WORKER
   ========================================= */

const CACHE_NAME = "notifyus-shell-v2";

const APP_SHELL = [
    "./",
    "./index.html",
    "./install.js",
    "./site.webmanifest",
    "./manifest.json",
    "./favicon.ico",
    "./favicon-32x32.png",
    "./favicon-16x16.png",
    "./apple-touch-icon.png"
];

/* =========================================
   INSTALL — CACHE APP FILES
   ========================================= */

self.addEventListener("install", event => {
    event.waitUntil(
        (async () => {
            const cache = await caches.open(CACHE_NAME);

            await Promise.allSettled(
                APP_SHELL.map(async file => {
                    try {
                        const response = await fetch(file);

                        if (response.ok) {
                            await cache.put(file, response);
                        }
                    } catch (error) {
                        console.warn("Could not cache:", file);
                    }
                })
            );

            await self.skipWaiting();
        })()
    );
});

/* =========================================
   ACTIVATE — REMOVE OLD CACHES
   ========================================= */

self.addEventListener("activate", event => {
    event.waitUntil(
        (async () => {
            const cacheNames = await caches.keys();

            await Promise.all(
                cacheNames
                    .filter(name => name !== CACHE_NAME)
                    .map(name => caches.delete(name))
            );

            await self.clients.claim();
        })()
    );
});

/* =========================================
   FETCH — LOAD CACHED FILES
   ========================================= */

self.addEventListener("fetch", event => {
    const request = event.request;

    // Only handle GET requests.
    if (request.method !== "GET") return;

    const url = new URL(request.url);

    // Only cache files from this website.
    if (url.origin !== self.location.origin) return;

    // HTML navigation: network first, cached fallback.
    if (request.mode === "navigate") {
        event.respondWith(
            (async () => {
                try {
                    const response = await fetch(request);

                    if (response.ok) {
                        const cache = await caches.open(CACHE_NAME);
                        await cache.put("./index.html", response.clone());
                    }

                    return response;

                } catch (error) {
                    return (
                        await caches.match(request) ||
                        await caches.match("./index.html") ||
                        Response.error()
                    );
                }
            })()
        );

        return;
    }

    // Other resources: cache first, network fallback.
    event.respondWith(
        (async () => {
            const cachedResponse = await caches.match(request);

            if (cachedResponse) {
                return cachedResponse;
            }

            try {
                const response = await fetch(request);

                if (response.ok) {
                    const cache = await caches.open(CACHE_NAME);
                    await cache.put(request, response.clone());
                }

                return response;

            } catch (error) {
                return Response.error();
            }
        })()
    );
});

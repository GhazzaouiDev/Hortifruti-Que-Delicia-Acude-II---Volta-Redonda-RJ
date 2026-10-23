const CACHE_NAME = 'hortifruti-pwa-v1';

// Ficheiros estruturais a guardar no telemóvel para loading rápido
const ASSETS_TO_CACHE = [
    '/',
    '/index.html',
    '/app.js',
    '/config.js'
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(cache => {
            return cache.addAll(ASSETS_TO_CACHE);
        })
    );
});

self.addEventListener('fetch', event => {
    // Ignorar requisições ao Supabase (DB) e Cloudinary (Imagens)
    // Queremos que os produtos, preços e logos dinâmicos sejam SEMPRE em tempo real
    if (event.request.url.includes('supabase.co') || event.request.url.includes('cloudinary.com')) {
        return;
    }

    // Para a estrutura da app (HTML, JS), tenta usar o cache primeiro para ser instantâneo
    event.respondWith(
        caches.match(event.request).then(response => {
            return response || fetch(event.request);
        })
    );
});
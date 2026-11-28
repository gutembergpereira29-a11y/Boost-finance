self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await caches.delete('boost-finance-v1');
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  if (event.request.mode !== 'navigate' || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(fetch(event.request).catch(() => new Response(
    '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Boost Finance</title><h1>Sem conexão</h1><p>Conecte-se à internet e recarregue para acessar o Boost Finance.</p></html>',
    {status:503,headers:{'Content-Type':'text/html; charset=utf-8'}}
  )));
});

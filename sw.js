const CACHE_NAME = 'meow-budget-shell-v1.0.0';
const ROOT = new URL('./', self.registration.scope);
const ENTRY = new URL('index.html', ROOT).href;
const ASSETS = ['manifest.webmanifest','icon-192.png','icon-512.png','icon-180.png'].map(path=>new URL(path,ROOT).href);
const RELEASE_MARKER = '<meta name="meow-release" content="';
async function isApp(response) {
  return response && response.ok && (await response.clone().text()).includes(RELEASE_MARKER);
}
self.addEventListener('install', event => {
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE_NAME);
    const response=await fetch(new Request(ENTRY+'?release=1.0.0',{cache:'reload'}));
    if(!await isApp(response))throw new Error('Production app is not available yet');
    await cache.put(ENTRY,response);
    await cache.addAll(ASSETS.map(url=>new Request(url,{cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async()=>{
    const names=await caches.keys();
    await Promise.all(names.filter(k=>k.startsWith('meow-budget-shell-')&&k!==CACHE_NAME).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  if(url.origin!==ROOT.origin)return;
  // Never intercept the isolated cloud test page or unrelated navigation.
  const appPath=url.pathname===ROOT.pathname || url.pathname===new URL(ENTRY).pathname;
  if(event.request.mode==='navigate'&&appPath){
    if(url.searchParams.has('recovery'))return;
    event.respondWith((async()=>{
      try{
        const response=await fetch(event.request,{cache:'no-store'});
        if(await isApp(response)){
          const cache=await caches.open(CACHE_NAME);
          try{await cache.put(ENTRY,response.clone())}catch(e){console.warn('App shell cache failed',e)}
          return response;
        }
      }catch(e){}
      const cached=await (await caches.open(CACHE_NAME)).match(ENTRY);
      return cached||new Response('喵喵記帳暫時無法載入，請連接網絡後重試。',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
    })());
    return;
  }
  if(ASSETS.includes(url.href)){
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE_NAME);
      return (await cache.match(url.href))||fetch(event.request);
    })());
  }
});

import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({server:{proxy:{'/api':'http://127.0.0.1:8000'}},plugins:[react(),{name:'yangiyil-offline-shell',apply:'build',enforce:'post',generateBundle(_options,bundle){
 const assets=Object.keys(bundle).filter(name=>name.startsWith('assets/')&&/\.(js|css|woff2)$/.test(name)).map(name=>'/'+name)
 const urls=['/index.html','/manifest.webmanifest','/icon-192.png','/icon-512.png','/holiday-cards.webp','/holiday-cutouts.webp','/section-illustrations.png','/settings-cutout.webp','/mascots.webp','/wish-tree.webp','/wish-header.webp','/wish-ornament.webp','/friends-time-options.png','/friends-options-set-a.png','/friends-options-set-b.png','/friends-options-set-c.png',...assets]
 const version='yangiyil-shell-'+assets.join('|')
 const source='const CACHE='+JSON.stringify(version)+';const URLS='+JSON.stringify(urls)+';'+
 `self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(URLS))));
 self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('yangiyil-shell-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
 self.addEventListener('fetch',event=>{const req=event.request,url=new URL(req.url);if(req.method!=='GET'||url.origin!==self.location.origin||url.search||req.headers.has('Authorization'))return;if(req.mode==='navigate'&&(url.pathname==='/'||url.pathname==='/index.html')){event.respondWith(fetch(req).catch(()=>caches.open(CACHE).then(cache=>cache.match('/index.html')).then(response=>response||Response.error())));return}if(URLS.includes(url.pathname)&&url.pathname!=='/index.html'){event.respondWith(caches.open(CACHE).then(cache=>cache.match(url.pathname)).then(response=>response||fetch(req)))}});`
 this.emitFile({type:'asset',fileName:'sw.js',source})
}}]})

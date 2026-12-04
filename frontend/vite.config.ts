import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({server:{proxy:{'/api':'http://127.0.0.1:8000'}},plugins:[react(),{
 name:'retire-legacy-yangiyil-worker',apply:'build',generateBundle(){
 // Existing installations update the old worker at the same URL. No offline application cache is created.
 this.emitFile({type:'asset',fileName:'sw.js',source:`self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('yangiyil-shell-'))await caches.delete(key);await self.registration.unregister();await self.clients.claim()})()));`})
 }
}]})

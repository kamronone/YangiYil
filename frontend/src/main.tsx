import {StrictMode} from 'react'
import {createRoot} from 'react-dom/client'
import TelegramGate from './TelegramGate'
import './styles.css'
import './ui-v3.css'
import './admin-v3.css'
import {telegram} from './api'
try{const tg=telegram();tg?.ready();if(tg?.initData)tg.expand?.()}catch{}
createRoot(document.getElementById('root')!).render(<StrictMode><TelegramGate/></StrictMode>)
// Retire old website/PWA service workers; never cache authenticated API responses.
if('serviceWorker' in navigator)navigator.serviceWorker.getRegistrations().then(all=>Promise.all(all.filter(r=>new URL(r.scope).origin===location.origin).map(r=>r.unregister()))).catch(()=>{})

if('caches' in window)caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('yangiyil-shell-')).map(k=>caches.delete(k)))).catch(()=>{})

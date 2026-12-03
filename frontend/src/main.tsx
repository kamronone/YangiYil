import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
import {telegram} from './api'
try{const tg=telegram();tg?.ready();if(tg?.initData)tg.expand?.()}catch{/* Browser launch remains available. */}
createRoot(document.getElementById('root')!).render(<StrictMode><App/></StrictMode>)

if(import.meta.env.PROD && 'serviceWorker' in navigator){window.addEventListener('load',()=>{navigator.serviceWorker.register('/sw.js').catch(()=>{})},{once:true})}

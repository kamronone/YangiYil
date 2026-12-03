import {useEffect,useState} from 'react'
import type {Lang} from './i18n'
interface InstallEvent extends Event {prompt():Promise<void>;userChoice:Promise<{outcome:'accepted'|'dismissed'}>}
const copy={uz:{title:'Ilovani oʻrnating',hint:'iPhone: Safari → Ulashish → Bosh ekranga qoʻshish.',install:'Oʻrnatish',offline:'Internet aloqasi yoʻq. Faqat mahalliy rejim.'},ru:{title:'Установить приложение',hint:'iPhone: Safari → Поделиться → На экран «Домой».',install:'Установить',offline:'Нет интернета. Только локальный режим.'},en:{title:'Install the app',hint:'iPhone: Safari → Share → Add to Home Screen.',install:'Install',offline:'Offline. Local mode only.'}}
export default function InstallPanel({lang}:{lang:Lang}){
 const [prompt,setPrompt]=useState<InstallEvent|null>(null)
 const [online,setOnline]=useState(navigator.onLine)
 const [standalone,setStandalone]=useState(window.matchMedia('(display-mode: standalone)').matches||(navigator as Navigator&{standalone?:boolean}).standalone===true)
 const t=copy[lang]
 useEffect(()=>{const install=(event:Event)=>{event.preventDefault();setPrompt(event as InstallEvent)};const update=()=>setOnline(navigator.onLine);const installed=()=>{setStandalone(true);setPrompt(null)};window.addEventListener('beforeinstallprompt',install);window.addEventListener('online',update);window.addEventListener('offline',update);window.addEventListener('appinstalled',installed);return()=>{window.removeEventListener('beforeinstallprompt',install);window.removeEventListener('online',update);window.removeEventListener('offline',update);window.removeEventListener('appinstalled',installed)}},[])
 return <>{!online&&<p className="notice" role="status">{t.offline}</p>}{!standalone&&<section className="panel install-panel"><strong>{t.title}</strong><p>{t.hint}</p>{prompt&&<button onClick={async()=>{try{await prompt.prompt();await prompt.userChoice}catch{}finally{setPrompt(null)}}}>{t.install}</button>}</section>}</>
}

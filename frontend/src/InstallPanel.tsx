import {useEffect,useState} from 'react'
import type {Lang} from './i18n'
const offline={uz:'Internet aloqasi yoʻq. Faqat mahalliy rejim.',ru:'Нет интернета. Только локальный режим.',en:'Offline. Local mode only.'}
export default function InstallPanel({lang}:{lang:Lang}){
 const [online,setOnline]=useState(navigator.onLine)
 useEffect(()=>{const update=()=>setOnline(navigator.onLine);window.addEventListener('online',update);window.addEventListener('offline',update);return()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update)}},[])
 return online?null:<p className="notice" role="status">{offline[lang]}</p>
}

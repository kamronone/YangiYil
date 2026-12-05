import {useEffect,useRef,useState} from 'react'
import {api} from './api'
import type {Lang} from './i18n'
const copy={ru:{label:'Новости и поздравления в Telegram',hint:'Получайте сообщения от YangiYil. Можно отключить в любое время.',error:'Не удалось сохранить настройку. Повторите.'},uz:{label:'Telegramda yangiliklar va tabriklar',hint:'YangiYil xabarlarini oling. Istalgan vaqtda oʻçiriş mumkin.',error:'Sozlama saqlanmadi. Qayta urining.'},en:{label:'News and greetings in Telegram',hint:'Receive YangiYil messages. Unsubscribe anytime.',error:'Could not save preference. Try again.'}}
export default function BroadcastConsent({lang,token}:{lang:Lang;token:string}){
 const t=copy[lang],[enabled,setEnabled]=useState<boolean|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(false),lock=useRef(false),live=useRef(false)
 useEffect(()=>{live.current=true;api<{enabled:boolean}>('/api/broadcast/preferences',token).then(v=>{if(live.current)setEnabled(v.enabled)}).catch(()=>{if(live.current)setError(true)});return()=>{live.current=false}},[token])
 async function change(value:boolean){if(lock.current)return;lock.current=true;setBusy(true);setError(false);try{const v=await api<{enabled:boolean}>('/api/broadcast/preferences',token,'PUT',{enabled:value});if(live.current)setEnabled(v.enabled)}catch{if(live.current)setError(true)}finally{lock.current=false;if(live.current)setBusy(false)}}
 return <section className="panel ux-settings-panel"><label className="toggle-line"><span>{t.label}</span><input type="checkbox" checked={enabled===true} disabled={enabled===null||busy} onChange={e=>void change(e.target.checked)}/></label><p>{t.hint}</p>{error&&<p role="alert" className="error">{t.error}</p>}</section>
}

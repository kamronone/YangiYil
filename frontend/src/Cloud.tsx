import {useRef,useState,useEffect} from 'react'
import type {Lang} from './i18n'
import type {TelegramSession} from './api'
import NotificationPanel from './NotificationPanel'
import {api} from './api'
import {HolidayIcon} from './HolidayArt'
const copy={ru:{title:'Аккаунт',error:'Не удалось выполнить действие. Повторите.',loading:'Загрузка…'},uz:{title:'Hisob',error:'Amal bajarilmadi. Qayta urining.',loading:'Yuklanmoqda…'},en:{title:'Account',error:'Action failed. Try again.',loading:'Loading…'}}
export default function Cloud({lang,session,onAdmin}:{lang:Lang;session:TelegramSession;onAdmin:()=>void}){
 const c=copy[lang]
 const [busy,setBusy]=useState(false),[error,setError]=useState(false)
 const [adminAllowed,setAdminAllowed]=useState(false)
 const active=useRef(false),pending=useRef(false)
 useEffect(()=>{let live=true;setAdminAllowed(false);api<{allowed:boolean}>('/api/admin/access',session.access_token).then(r=>{if(live)setAdminAllowed(r.allowed===true)}).catch(()=>{});return()=>{live=false}},[session.access_token])
 useEffect(()=>{active.current=true;return()=>{active.current=false}},[])
 async function run(action:()=>Promise<void>){if(pending.current||!active.current)return;pending.current=true;setBusy(true);setError(false);try{await action()}catch{if(active.current)setError(true)}finally{pending.current=false;if(active.current)setBusy(false)}}
 return <><h1 className="section-heading"><HolidayIcon name="cloud"/> {c.title}</h1><NotificationPanel lang={lang} token={session.access_token} busy={busy} run={run}/>{adminAllowed&&<section className="panel settings-account"><button className="settings-entry" onClick={onAdmin}><HolidayIcon name="awards"/><span>{({ru:'Админ-панель',uz:'Admin paneli',en:'Admin dashboard'})[lang]}</span><span className="feature-arrow" aria-hidden="true">›</span></button></section>}{busy&&<p role="status">{c.loading}</p>}{error&&<p className="error" role="alert">{c.error}</p>}</>
}

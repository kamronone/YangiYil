import {useRef,useState,useEffect} from 'react'
import type {Lang} from './i18n'
import type {TelegramSession} from './api'
import NotificationPanel from './NotificationPanel'
import AdminPanel from './AdminPanel'
import {HolidayIcon} from './HolidayArt'
const copy={ru:{title:'Аккаунт',error:'Не удалось выполнить действие. Повторите.',loading:'Загрузка…'},uz:{title:'Hisob',error:'Amal bajarilmadi. Qayta urining.',loading:'Yuklanmoqda…'},en:{title:'Account',error:'Action failed. Try again.',loading:'Loading…'}}
export default function Cloud({lang,session}:{lang:Lang;session:TelegramSession}){
 const c=copy[lang]
 const [busy,setBusy]=useState(false),[error,setError]=useState(false)
 const active=useRef(false),pending=useRef(false)
 useEffect(()=>{active.current=true;return()=>{active.current=false}},[])
 async function run(action:()=>Promise<void>){if(pending.current||!active.current)return;pending.current=true;setBusy(true);setError(false);try{await action()}catch{if(active.current)setError(true)}finally{pending.current=false;if(active.current)setBusy(false)}}
 return <><h1 className="section-heading"><HolidayIcon name="cloud"/> {c.title}</h1><NotificationPanel lang={lang} token={session.access_token} busy={busy} run={run}/><AdminPanel lang={lang} token={session.access_token} busy={busy} run={run}/>{busy&&<p role="status">{c.loading}</p>}{error&&<p className="error" role="alert">{c.error}</p>}</>
}

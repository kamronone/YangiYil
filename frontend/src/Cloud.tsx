import {useState,useEffect} from 'react'
import BroadcastConsent from './BroadcastConsent'
import type {Lang} from './i18n'
import type {TelegramSession} from './api'
import {api} from './api'
import {HolidayIcon} from './HolidayArt'

const copy={ru:{title:'Аккаунт',profile:'Профиль Telegram'},uz:{title:'Hisob',profile:'Telegram profili'},en:{title:'Account',profile:'Telegram profile'}}
export default function Cloud({lang,session,onAdmin}:{lang:Lang;session:TelegramSession;onAdmin:()=>void}){
 const c=copy[lang]
 const [adminAllowed,setAdminAllowed]=useState(false)
 useEffect(()=>{let live=true;setAdminAllowed(false);api<{allowed:boolean}>('/api/admin/access',session.access_token).then(r=>{if(live)setAdminAllowed(r.allowed===true)}).catch(()=>{});return()=>{live=false}},[session.access_token])
 return <><h1 className="section-heading"><HolidayIcon name="cloud"/> {c.title}</h1><section className="panel ux-settings-panel"><h2>{c.profile}</h2><p>{session.display_name}</p><BroadcastConsent lang={lang} token={session.access_token}/></section>{adminAllowed&&<section className="panel settings-account"><button className="settings-entry" onClick={onAdmin}><HolidayIcon name="awards"/><span>{({ru:'Админ-панель',uz:'Admin paneli',en:'Admin dashboard'})[lang]}</span><span className="feature-arrow" aria-hidden="true">›</span></button></section>}</>
}

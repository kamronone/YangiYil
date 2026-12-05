import {useState,useEffect} from 'react'
import BroadcastConsent from './BroadcastConsent'
import ActivityPrivacy from './ActivityPrivacy'
import type {Lang} from './i18n'
import type {TelegramSession} from './api'
import {api} from './api'
import {HolidayIcon,SectionHeading} from './HolidayArt'

const copy={ru:{title:'Аккаунт',profile:'Профиль Telegram'},uz:{title:'Hisob',profile:'Telegram profili'},en:{title:'Account',profile:'Telegram profile'}}
export default function Cloud({lang,session,onAdmin}:{lang:Lang;session:TelegramSession;onAdmin:()=>void}){
 const c=copy[lang]
 const [adminAllowed,setAdminAllowed]=useState(false)
 useEffect(()=>{let live=true;setAdminAllowed(false);api<{allowed:boolean}>('/api/admin/access',session.access_token).then(r=>{if(live)setAdminAllowed(r.allowed===true)}).catch(()=>{});return()=>{live=false}},[session.access_token])
 return <><SectionHeading name="cloud" title={c.title}/><section className="panel ux-settings-panel"><div className="ux-profile-summary"><span className="ux-profile-avatar" aria-hidden="true">{Array.from(session.display_name.trim())[0]?.toLocaleUpperCase()||"Y"}</span><div><small>{c.profile}</small><h2>{session.display_name}</h2></div></div><BroadcastConsent lang={lang} token={session.access_token}/><ActivityPrivacy lang={lang}/></section>{adminAllowed&&<section className="panel settings-account"><button className="settings-entry" onClick={onAdmin}><HolidayIcon name="awards"/><span>{({ru:'Админ-панель',uz:'Admin paneli',en:'Admin dashboard'})[lang]}</span><span className="feature-arrow" aria-hidden="true">›</span></button></section>}</>
}

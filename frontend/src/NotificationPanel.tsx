import {useState} from 'react'
import type {Lang} from './i18n'
import {api} from './api'
type Pref={enabled:boolean;santa:boolean;capsule:boolean;advent:boolean;friends:boolean;lang:Lang}
const copy={
ru:{title:'Уведомления Telegram',load:'Загрузить настройки',enabled:'Получать уведомления',santa:'Жеребьёвка и подарки',capsule:'Открытие капсулы',advent:'Ежедневные задания',friends:'Новые друзья на ёлке',save:'Сохранить',saved:'Настройки сохранены',note:'Для доставки нужно разрешить боту отправлять сообщения. Отправка пока не активирована.'},
uz:{title:'Telegram bildirishnomalari',load:'Sozlamalarni yuklash',enabled:'Bildirishnomalarni olish',santa:'Qurʼa va sovgʻalar',capsule:'Kapsulani ochish',advent:'Kunlik topshiriqlar',friends:'Archadagi yangi doʻstlar',save:'Saqlash',saved:'Sozlamalar saqlandi',note:'Yetkazish uchun botga xabar yuborishga ruxsat bering. Yuborish hali faollashtirilmagan.'},
en:{title:'Telegram notifications',load:'Load preferences',enabled:'Receive notifications',santa:'Draw and gifts',capsule:'Capsule opening',advent:'Daily challenges',friends:'New friends on your tree',save:'Save',saved:'Preferences saved',note:'Allow the bot to message you. Delivery is not enabled yet.'}}
export default function NotificationPanel({lang,token,busy,run}:{lang:Lang;token:string;busy:boolean;run:(f:()=>Promise<void>)=>Promise<void>}){
 const t=copy[lang], [pref,setPref]=useState<Pref|null>(null),[saved,setSaved]=useState(false)
 return <details className="panel"><summary>{t.title}</summary><div className="stack mt-3"><p>{t.note}</p><button disabled={busy} onClick={()=>void run(async()=>{setPref(await api<Pref>('/api/notifications/preferences',token));setSaved(false)})}>{t.load}</button>{pref&&<>{(['enabled','santa','capsule','advent','friends'] as const).map(k=><label className="toggle-line" key={k}><span>{t[k]}</span><input type="checkbox" checked={pref[k]} disabled={busy||(k!=='enabled'&&!pref.enabled)} onChange={e=>{setPref({...pref,[k]:e.target.checked});setSaved(false)}}/></label>)}<button className="primary" disabled={busy} onClick={()=>void run(async()=>{setPref(await api<Pref>('/api/notifications/preferences',token,'PUT',{...pref,lang}));setSaved(true)})}>{t.save}</button>{saved&&<p role="status">{t.saved}</p>}</>}</div></details>
}

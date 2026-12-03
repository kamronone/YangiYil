import {useState,useEffect} from 'react'
import type {Lang} from './i18n'
import {api} from './api'
import {HolidayIcon} from './HolidayArt'
const metricIcons=['cloud','cloud','settings','santa','santa','tree','capsule','capsule','advent','advent','settings'] as const
type Counts={users:number;registrations_24h:number;users_with_sessions:number;groups:number;drawn_groups:number;wishes:number;capsules:number;available_capsules:number;advent_openings:number;opted_in:number;passkeys:number}
type Overview={counts:Counts;notifications:Record<string,number>;database:string;notifications_enabled:boolean;generated_at:string}
type Day={day:string;total:number}
const labels={
ru:{title:'Админ-панель',refresh:'Обновить',back:'Закрыть',note:'Только агрегированная статистика. Личные данные не отображаются.',registration:'Регистрации за 7 дней',notifications:'Очередь уведомлений',db:'База данных',enabled:'Отправка включена',disabled:'Отправка выключена',updated:'Обновлено',loading:'Загрузка…',metrics:['Пользователи','Регистрации за 24 ч','Пользователи с действующей сессией','Группы Санты','Жеребьёвки','Желания','Капсулы','Доступные капсулы','Открытия календаря','Подписки на уведомления','Ключи Passkey'],statuses:['В очереди','Отправляются','Отправлены','Ошибка','Неизвестный результат','Пропущены']},
uz:{title:'Admin paneli',refresh:'Yangilash',back:'Yopish',note:'Faqat umumiy statistika. Shaxsiy maʼlumotlar koʻrsatilmaydi.',registration:'7 kunlik roʻyxatdan oʻtishlar',notifications:'Bildirishnomalar navbati',db:'Maʼlumotlar bazasi',enabled:'Yuborish yoqilgan',disabled:'Yuborish oʻchirilgan',updated:'Yangilandi',loading:'Yuklanmoqda…',metrics:['Foydalanuvchilar','24 soatlik roʻyxatdan oʻtishlar','Faol sessiyali foydalanuvchilar','Qorbobo guruhlari','Qurʼalar','Tilaklar','Kapsulalar','Ochiladigan kapsulalar','Taqvim ochilishlari','Obunalar','Passkey kalitlari'],statuses:['Navbatda','Yuborilmoqda','Yuborildi','Xato','Nomaʼlum natija','Oʻtkazildi']},
en:{title:'Admin dashboard',refresh:'Refresh',back:'Close',note:'Aggregate statistics only. No personal data displayed.',registration:'Registrations over 7 days',notifications:'Notification queue',db:'Database',enabled:'Delivery enabled',disabled:'Delivery disabled',updated:'Updated',loading:'Loading…',metrics:['Users','Registrations in 24h','Users with valid sessions','Santa groups','Completed draws','Wishes','Capsules','Available capsules','Calendar openings','Notification opt-ins','Passkeys'],statuses:['Pending','Sending','Sent','Failed','Uncertain','Skipped']}}
const keys:(keyof Counts)[]=['users','registrations_24h','users_with_sessions','groups','drawn_groups','wishes','capsules','available_capsules','advent_openings','opted_in','passkeys']
const statuses=['pending','sending','sent','failed','uncertain','skipped']
export default function AdminPanel({lang,token,busy,run}:{lang:Lang;token:string;busy:boolean;run:(f:()=>Promise<void>)=>Promise<void>}){
 const t=labels[lang]
 const [allowed,setAllowed]=useState(false)
 const [open,setOpen]=useState(false)
 const [data,setData]=useState<Overview|null>(null)
 const [days,setDays]=useState<Day[]>([])
 useEffect(()=>{let alive=true;setAllowed(false);setOpen(false);setData(null);setDays([]);api<{allowed:boolean}>('/api/admin/access',token).then(r=>{if(alive)setAllowed(r.allowed===true)}).catch(()=>{});return()=>{alive=false}},[token])
 async function refresh(){
  setData(null);setDays([])
  const [o,r]=await Promise.all([api<Overview>('/api/admin/overview',token),api<{days:Day[]}>('/api/admin/registrations',token)])
  setData(o);setDays(r.days)
 }
 if(!allowed)return null
 const peak=Math.max(1,...days.map(d=>d.total))
 return <section className="panel stack festive-admin"><div className="admin-heading"><h2 className="holiday-inline"><HolidayIcon name="awards"/> {t.title}</h2><button disabled={busy} onClick={()=>{if(open){setOpen(false);setData(null);setDays([])}else{setOpen(true);void run(refresh)}}}>{open?t.back:t.title}</button></div>{open&&<><p>{t.note}</p><button disabled={busy} onClick={()=>void run(refresh)}>{t.refresh}</button>{busy&&!data&&<p role="status">{t.loading}</p>}{data&&<><div className="admin-status"><span>{t.db}: {data.database.toUpperCase()}</span><span>{data.notifications_enabled?t.enabled:t.disabled}</span></div><div className="admin-metrics">{keys.map((k,i)=><div key={k}><HolidayIcon name={metricIcons[i]}/><small>{t.metrics[i]}</small><strong>{data.counts[k].toLocaleString()}</strong></div>)}</div><h2>{t.registration}</h2><div className="admin-chart">{days.map(d=><div key={d.day}><small>{d.day.slice(5)}</small><div className="admin-track"><div style={{width:100*d.total/peak+'%'}}/></div><strong>{d.total}</strong></div>)}</div><h2>{t.notifications}</h2>{statuses.map((s,i)=><div className="listrow" key={s}><span>{t.statuses[i]}</span><strong>{data.notifications[s]??0}</strong></div>)}<p className="notice">{t.updated}: {new Date(data.generated_at).toLocaleString(lang)}</p></>}</>}</section>
}

import {useState,useEffect,useRef} from 'react'
import type {FormEvent} from 'react'
import {translations} from './i18n'
import type {Lang} from './i18n'
import {api,ApiError,telegram} from './api'
import NotificationPanel from './NotificationPanel'
import AdminPanel from './AdminPanel'
import {HolidayIcon} from './HolidayArt'
import type {Capsule,TelegramSession} from './api'
import {tashkentDay,adventDate} from './domain'
const copy={
ru:{login:'Войти через Telegram',logout:'Выйти',hint:'Откройте приложение внутри Telegram. Для облачного режима требуется настроенный сервер.',private:'Облачные данные отдельно от локального демо. Демо автоматически не переносится.',refresh:'Обновить',create:'Создать группу',join:'Вступить',invite:'Код приглашения',rotate:'Новый код',recipient:'Ваш получатель',members:'Участников',wishlist:'Список подарков',save:'Сохранить',failed:'Сервер недоступен или операция не выполнена. Проверьте подключение.',expired:'Сессия истекла. Войдите снова.',denied:'Действие недоступно.',conflict:'Действие уже выполнено или группа закрыта.',invalid:'Проверьте данные.',busy:'Загрузка…',inviteHint:'Передайте код только участникам. Новый код отменяет старый.',cloud:'Облачный режим'},
uz:{login:'Telegram orqali kirish',logout:'Chiqish',hint:'Ilovani Telegram ichida oching. Bulutli rejim uchun sozlangan server kerak.',private:'Bulutli va mahalliy demo maʼlumotlari alohida. Demo avtomatik koʻchirilmaydi.',refresh:'Yangilash',create:'Guruh yaratish',join:'Qoʻshilish',invite:'Taklif kodi',rotate:'Yangi kod',recipient:'Sovgʻa oluvchi',members:'Ishtirokchilar',wishlist:'Sovgʻalar roʻyxati',save:'Saqlash',failed:'Server mavjud emas yoki amal bajarilmadi. Aloqani tekshiring.',expired:'Sessiya tugadi. Qayta kiring.',denied:'Amal mavjud emas.',conflict:'Amal bajarilgan yoki guruh yopiq.',invalid:'Maʼlumotlarni tekshiring.',busy:'Yuklanmoqda…',inviteHint:'Kodni faqat ishtirokchilarga bering. Yangi kod eskisini bekor qiladi.',cloud:'Bulutli rejim'},
en:{login:'Sign in with Telegram',logout:'Sign out',hint:'Open the app inside Telegram. Cloud mode requires a configured server.',private:'Cloud data is separate from the local demo. Demo data is not imported automatically.',refresh:'Refresh',create:'Create group',join:'Join',invite:'Invitation code',rotate:'New code',recipient:'Your recipient',members:'Members',wishlist:'Gift wishlist',save:'Save',failed:'Server unavailable or operation failed. Check your connection.',expired:'Session expired. Sign in again.',denied:'Action unavailable.',conflict:'Action already completed or group closed.',invalid:'Check your input.',busy:'Loading…',inviteHint:'Share only with members. A new code invalidates the old one.',cloud:'Cloud mode'}}
export default function Cloud({lang,session}:{lang:Lang;session:TelegramSession}){
 const c=copy[lang],t=translations[lang]
 const [capsules,setCapsules]=useState<Capsule[]>([])
 const [opened,setOpened]=useState<number[]>([])
 const [busy,setBusy]=useState(false),[error,setError]=useState('')
 const [notice,setNotice]=useState('')
 const [detail,setDetail]=useState('')
 const [section,setSection]=useState<'capsule'|'advent'>('capsule')
 const active=useRef(true),pending=useRef(false)
 useEffect(()=>{active.current=true;try{telegram()?.ready()}catch{}return()=>{active.current=false}},[])
 function clear(){setCapsules([]);setOpened([]);setDetail('');setNotice('')}
 function fail(e:unknown){if(e instanceof ApiError){if(e.status===401){clear();setError(c.expired+' '+({ru:'Для нового входа Telegram откройте Mini App заново.',uz:'Telegram orqali qayta kirish uchun Mini Appʼni qayta oching.',en:'Reopen the Telegram Mini App for a fresh login.'}[lang]));return}if(e.status===429){setError({ru:'Слишком много запросов. Повторите через минуту.',uz:'Soʻrovlar juda koʻp. Bir daqiqadan keyin urinib koʻring.',en:'Too many requests. Try again in a minute.'}[lang]);return}if(e.status===403||e.status===404){setError(c.denied);return}if(e.status===409){setError(c.conflict);return}if(e.status===422){setError(c.invalid);return}}setError(c.failed)}
 async function refresh(token:string){
 const [cap,a]=await Promise.all([api<Capsule[]>('/api/capsules',token),api<{opened:number[]}>('/api/advent',token)])
 if(active.current){setCapsules(cap);setOpened(a.opened)}
 }
 async function run(action:()=>Promise<void>){if(pending.current)return;pending.current=true;setBusy(true);setError('');setNotice('');try{await action()}catch(e){if(active.current)fail(e)}finally{pending.current=false;if(active.current)setBusy(false)}}
 useEffect(()=>{void run(()=>refresh(session.access_token))},[session.access_token])
 function submit(e:FormEvent<HTMLFormElement>,action:(f:FormData,token:string)=>Promise<void>){e.preventDefault();const form=e.currentTarget,f=new FormData(form);if(!session)return;void run(async()=>{await action(f,session.access_token);if(active.current)form.reset()})}
 const token=session?.access_token

 return <><h1 className="section-heading"><HolidayIcon name="cloud"/> {c.cloud}</h1><><div className="row"><button disabled={busy} onClick={()=>void run(()=>refresh(session.access_token))}>{c.refresh}</button></div>
 <NotificationPanel lang={lang} token={session.access_token} busy={busy} run={run}/>
 <AdminPanel lang={lang} token={session.access_token} busy={busy} run={run}/>
 <div className="row cloud-tabs festive-tabs">{(['capsule','advent'] as const).map(k=><button key={k} aria-pressed={section===k} disabled={busy} onClick={()=>{setSection(k);setDetail('')}}><span>{t[k]}</span></button>)}</div>
 {section==='capsule'&&<><form className="panel stack" onSubmit={e=>submit(e,async(f,k)=>{await api('/api/capsules',k,'POST',{letter:String(f.get('letter')),open_on:String(f.get('date'))});await refresh(k)})}><label>{t.letter}<textarea name="letter" maxLength={4000} required autoComplete="off"/></label><label>{t.openDate}<input type="date" name="date" min={tashkentDay(new Date(Date.now()+86400000))} defaultValue="2027-12-31" required/></label><button disabled={busy} className="primary">{t.seal}</button></form><section className="panel">{capsules.map(x=><div className="listrow" key={x.id}><div><HolidayIcon name="capsule" className="inline-art"/> {x.open_on}</div><button disabled={busy||!x.can_open} onClick={()=>void run(async()=>{const r=await api<{letter:string}>('/api/capsules/'+x.id,token);setDetail(r.letter)})}>{t.read}</button></div>)}{!capsules.length&&<p>{t.empty}</p>}</section></>}
 {section==='advent'&&<><section className="panel calendar">{Array.from({length:31},(_,i)=>i+1).map(n=><button key={n} disabled={busy||tashkentDay()<adventDate(n)} className={opened.includes(n)?'opened':''} onClick={()=>void run(async()=>{await api('/api/advent/'+n,token,'POST');setOpened(a=>a.includes(n)?a:[...a,n]);setDetail(t.tasks[(n-1)%t.tasks.length])})}>{n}{opened.includes(n)?' ✓':''}</button>)}</section><p>{t.done}: {opened.length}/31</p></>}
 {detail&&<section className="panel"><p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{detail}</p><button onClick={()=>setDetail('')}>OK</button></section>}
 </>{busy&&<p role="status">{c.busy}</p>}{notice&&<p role="status">{notice}</p>}{error&&<p className="error" role="alert">{error}</p>}</>
}

import {useState,useEffect,useRef} from 'react'
import type {FormEvent} from 'react'
import {translations} from './i18n'
import type {Lang} from './i18n'
import {api,ApiError,telegram} from './api'
import {inviteLink} from './invite'
import {supported,registerPasskey,loginPasskey} from './passkeys'
import SecurityPanel from './SecurityPanel'
import NotificationPanel from './NotificationPanel'
import AdminPanel from './AdminPanel'
import type {Wish,Capsule,Group,Session} from './api'
import {tashkentDay,adventDate} from './domain'
const copy={
ru:{login:'Войти через Telegram',logout:'Выйти',hint:'Откройте приложение внутри Telegram. Для облачного режима требуется настроенный сервер.',private:'Облачные данные отдельно от локального демо. Демо автоматически не переносится.',refresh:'Обновить',create:'Создать группу',join:'Вступить',invite:'Код приглашения',rotate:'Новый код',recipient:'Ваш получатель',members:'Участников',wishlist:'Список подарков',save:'Сохранить',failed:'Сервер недоступен или операция не выполнена. Проверьте подключение.',expired:'Сессия истекла. Войдите снова.',denied:'Действие недоступно.',conflict:'Действие уже выполнено или группа закрыта.',invalid:'Проверьте данные.',busy:'Загрузка…',inviteHint:'Передайте код только участникам. Новый код отменяет старый.',cloud:'Облачный режим'},
uz:{login:'Telegram orqali kirish',logout:'Chiqish',hint:'Ilovani Telegram ichida oching. Bulutli rejim uchun sozlangan server kerak.',private:'Bulutli va mahalliy demo maʼlumotlari alohida. Demo avtomatik koʻchirilmaydi.',refresh:'Yangilash',create:'Guruh yaratish',join:'Qoʻshilish',invite:'Taklif kodi',rotate:'Yangi kod',recipient:'Sovgʻa oluvchi',members:'Ishtirokchilar',wishlist:'Sovgʻalar roʻyxati',save:'Saqlash',failed:'Server mavjud emas yoki amal bajarilmadi. Aloqani tekshiring.',expired:'Sessiya tugadi. Qayta kiring.',denied:'Amal mavjud emas.',conflict:'Amal bajarilgan yoki guruh yopiq.',invalid:'Maʼlumotlarni tekshiring.',busy:'Yuklanmoqda…',inviteHint:'Kodni faqat ishtirokchilarga bering. Yangi kod eskisini bekor qiladi.',cloud:'Bulutli rejim'},
en:{login:'Sign in with Telegram',logout:'Sign out',hint:'Open the app inside Telegram. Cloud mode requires a configured server.',private:'Cloud data is separate from the local demo. Demo data is not imported automatically.',refresh:'Refresh',create:'Create group',join:'Join',invite:'Invitation code',rotate:'New code',recipient:'Your recipient',members:'Members',wishlist:'Gift wishlist',save:'Save',failed:'Server unavailable or operation failed. Check your connection.',expired:'Session expired. Sign in again.',denied:'Action unavailable.',conflict:'Action already completed or group closed.',invalid:'Check your input.',busy:'Loading…',inviteHint:'Share only with members. A new code invalidates the old one.',cloud:'Cloud mode'}}
export default function Cloud({lang,incomingInvite=''}:{lang:Lang;incomingInvite?:string}){
 const c=copy[lang],t=translations[lang]
 const [session,setSession]=useState<Session|null>(null)
 const [wishes,setWishes]=useState<Wish[]>([])
 const [capsules,setCapsules]=useState<Capsule[]>([])
 const [groups,setGroups]=useState<Group[]>([])
 const [opened,setOpened]=useState<number[]>([])
 const [busy,setBusy]=useState(false),[error,setError]=useState('')
 const [notice,setNotice]=useState(''),[invite,setInvite]=useState('')
 const [detail,setDetail]=useState('')
 const [section,setSection]=useState<'santa'|'tree'|'capsule'|'advent'>('santa')
 const active=useRef(true),pending=useRef(false)
 useEffect(()=>{active.current=true;try{telegram()?.ready()}catch{}return()=>{active.current=false}},[])
 function clear(){setSession(null);setWishes([]);setCapsules([]);setGroups([]);setOpened([]);setInvite('');setDetail('');setNotice('')}
 function fail(e:unknown){if(e instanceof ApiError){if(e.status===401){clear();setError(c.expired);return}if(e.status===403||e.status===404){setError(c.denied);return}if(e.status===409){setError(c.conflict);return}if(e.status===422){setError(c.invalid);return}}setError(c.failed)}
 async function refresh(token:string){
 const [w,cap,g,a]=await Promise.all([api<Wish[]>('/api/wishes',token),api<Capsule[]>('/api/capsules',token),api<Group[]>('/api/santa/groups',token),api<{opened:number[]}>('/api/advent',token)])
 if(active.current){setWishes(w);setCapsules(cap);setGroups(g);setOpened(a.opened)}
 }
 async function run(action:()=>Promise<void>){if(pending.current)return;pending.current=true;setBusy(true);setError('');setNotice('');try{await action()}catch(e){if(active.current)fail(e)}finally{pending.current=false;if(active.current)setBusy(false)}}
 function login(){void run(async()=>{const init=telegram()?.initData;if(!init){setError(c.hint);return}const s=await api<Session>('/api/auth/telegram',undefined,'POST',{init_data:init});if(!active.current)return;await refresh(s.access_token);if(active.current)setSession(s)})}
 function submit(e:FormEvent<HTMLFormElement>,action:(f:FormData,token:string)=>Promise<void>){e.preventDefault();const form=e.currentTarget,f=new FormData(form);if(!session)return;void run(async()=>{await action(f,session.access_token);if(active.current)form.reset()})}
 const token=session?.access_token
 const shareText={ru:'Поделиться приглашением',uz:'Taklifni ulashish',en:'Share invitation'}[lang]
 const copyText={ru:'Скопировать ссылку',uz:'Havolani nusxalash',en:'Copy link'}[lang]
 async function shareInvite(){const url=inviteLink(location.origin,invite);if(navigator.share){try{await navigator.share({title:'YangiYil',url});return}catch(e){if(e instanceof DOMException&&e.name==='AbortError')return}}await navigator.clipboard.writeText(url);setNotice(t.saved)}

 return <><h1>☁️ {c.cloud}</h1><p>{c.private}</p>{!session?<section className="panel"><p>{c.hint}</p><button className="primary" disabled={busy} onClick={login}>{c.login}</button>{supported()&&<button className="mt-3" disabled={busy} onClick={()=>void run(async()=>{const s=await loginPasskey();await refresh(s.access_token);if(active.current)setSession(s)})}>{({ru:'Войти с Passkey',uz:'Passkey orqali kirish',en:'Sign in with passkey'})[lang]}</button>}</section>:<>
 <div className="row"><button disabled={busy} onClick={()=>void run(()=>refresh(session.access_token))}>{c.refresh}</button><button disabled={busy} onClick={()=>void run(async()=>{try{await api('/api/auth/logout',session.access_token,'POST')}finally{clear()}})}>{c.logout}</button></div>
 <SecurityPanel lang={lang} token={session.access_token} busy={busy} run={run} register={()=>registerPasskey(session.access_token)}/>
 <NotificationPanel lang={lang} token={session.access_token} busy={busy} run={run}/>
 <AdminPanel lang={lang} token={session.access_token} busy={busy} run={run}/>
 <div className="row cloud-tabs">{(['santa','tree','capsule','advent'] as const).map(k=><button key={k} aria-pressed={section===k} disabled={busy} onClick={()=>{setSection(k);setDetail('');setInvite('')}}>{t[k]}</button>)}</div>
 {section==='santa'&&<><form className="panel stack" onSubmit={e=>submit(e,async(f,k)=>{const g=await api<{invite_token:string}>('/api/santa/groups',k,'POST',{name:String(f.get('name')),budget:Number(f.get('budget'))});setInvite(g.invite_token);await refresh(k)})}><label>{t.group}<input name="name" maxLength={80} required/></label><label>{t.budget}<input name="budget" type="number" min={0} max={1000000000} step={1} defaultValue={0} required/></label><button disabled={busy} className="primary">{c.create}</button></form>
 <form className="panel stack" onSubmit={e=>submit(e,async(f,k)=>{await api('/api/santa/join',k,'POST',{token:String(f.get('code')).trim()});await refresh(k)})}><label>{c.invite}<input name="code" defaultValue={incomingInvite} minLength={32} maxLength={128} required autoComplete="off"/></label><button disabled={busy}>{c.join}</button></form>
 {invite&&<section className="panel"><label>{c.invite}<input readOnly value={invite} onFocus={e=>e.target.select()}/></label><p>{c.inviteHint}</p><div className="row"><button disabled={busy} onClick={()=>void run(shareInvite)}>{shareText}</button><button disabled={busy} onClick={()=>void run(async()=>{await navigator.clipboard.writeText(inviteLink(location.origin,invite));setNotice(t.saved)})}>{copyText}</button></div></section>}
 {groups.map(g=><section className="panel stack" key={g.id}><strong>{g.name}</strong><p>{t.budget}: {g.budget.toLocaleString()} · {c.members}: {g.member_count}</p><form className="stack" onSubmit={e=>submit(e,async(f,k)=>{await api('/api/santa/groups/'+g.id+'/wishlist',k,'PUT',{wishlist:String(f.get('wishlist'))});setNotice(t.saved)})}><label>{c.wishlist}<input name="wishlist" maxLength={500}/></label><button disabled={busy}>{c.save}</button></form>{g.is_owner&&!g.drawn_at&&<><button disabled={busy} onClick={()=>void run(async()=>{const result=await api<{invite_token:string}>('/api/santa/groups/'+g.id+'/invite',token,'POST');setInvite(result.invite_token)})}>{c.rotate}</button><button disabled={busy||g.member_count<2} className="primary" onClick={()=>void run(async()=>{await api('/api/santa/groups/'+g.id+'/draw',token,'POST');await refresh(session.access_token)})}>{t.draw}</button></>}{g.drawn_at&&<button disabled={busy} onClick={()=>void run(async()=>{const r=await api<{display_name:string;wishlist:string}>('/api/santa/groups/'+g.id+'/recipient',token);setDetail(c.recipient+': '+r.display_name+'\n'+r.wishlist)})}>{c.recipient}</button>}</section>)}</>}
 {section==='tree'&&<><form className="panel stack" onSubmit={e=>submit(e,async(f,k)=>{await api('/api/wishes',k,'POST',{body:String(f.get('body'))});await refresh(k)})}><label>{t.wish}<input name="body" maxLength={200} required/></label><button disabled={busy} className="primary">{t.add}</button></form><section className="panel">{wishes.map(w=><div className="listrow" key={w.id}><div>✦ {w.body}</div><button disabled={busy} onClick={()=>void run(async()=>{await api('/api/wishes/'+w.id,token,'DELETE');await refresh(session.access_token)})}>{t.remove}</button></div>)}{!wishes.length&&<p>{t.empty}</p>}</section></>}
 {section==='capsule'&&<><form className="panel stack" onSubmit={e=>submit(e,async(f,k)=>{await api('/api/capsules',k,'POST',{letter:String(f.get('letter')),open_on:String(f.get('date'))});await refresh(k)})}><label>{t.letter}<textarea name="letter" maxLength={4000} required autoComplete="off"/></label><label>{t.openDate}<input type="date" name="date" min={tashkentDay(new Date(Date.now()+86400000))} defaultValue="2027-12-31" required/></label><button disabled={busy} className="primary">{t.seal}</button></form><section className="panel">{capsules.map(x=><div className="listrow" key={x.id}><div>💌 {x.open_on}</div><button disabled={busy||!x.can_open} onClick={()=>void run(async()=>{const r=await api<{letter:string}>('/api/capsules/'+x.id,token);setDetail(r.letter)})}>{t.read}</button></div>)}{!capsules.length&&<p>{t.empty}</p>}</section></>}
 {section==='advent'&&<><section className="panel calendar">{Array.from({length:31},(_,i)=>i+1).map(n=><button key={n} disabled={busy||tashkentDay()<adventDate(n)} className={opened.includes(n)?'opened':''} onClick={()=>void run(async()=>{await api('/api/advent/'+n,token,'POST');setOpened(a=>a.includes(n)?a:[...a,n]);setDetail(t.tasks[(n-1)%t.tasks.length])})}>{n}{opened.includes(n)?' ✓':''}</button>)}</section><p>{t.done}: {opened.length}/31</p></>}
 {detail&&<section className="panel"><p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{detail}</p><button onClick={()=>setDetail('')}>OK</button></section>}
 </>}{busy&&<p role="status">{c.busy}</p>}{notice&&<p role="status">{notice}</p>}{error&&<p className="error" role="alert">{error}</p>}</>
}

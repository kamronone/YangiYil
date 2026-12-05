import {useEffect,useRef,useState} from 'react'
import {api,ApiError,telegram,miniAppLink} from './api'
import './advent-v6.css'
import {translations} from './i18n'
import type {Lang} from './i18n'
import {SectionIntro,GiftReveal} from './HolidayArt'
import {adventDate} from './domain'
import {taskForDay} from './adventTasks'
import {availableDays,importableDays,normalizeAdvent,adventProgress} from './adventModel'
import type {AdventSnapshot} from './adventModel'
const copy={
 ru:{loading:'Загрузка календаря…',refresh:'Обновить',failed:'Не удалось загрузить или сохранить данные. Повторите.',offline:'Нет подключения к интернету.',transfer:'Перенести открытые дни',confirm:'Перенести прогресс с этого устройства в ваш аккаунт?',remaining:'Осталось перенести',close:'Закрыть',locked:'Этот день ещё не наступил.'},
 uz:{loading:'Taqvim yuklanmoqda…',refresh:'Yangilaş',failed:'Maʼlumotni yuklaş yoki saqlaş imkoni boʻlmadi. Qayta urining.',offline:'Internetga ulaniş yoʻq.',transfer:'Oçilgan kunlarni koʻçiriş',confirm:'Şu qurilmadagi natijalarni hisobingizga koʻçirasizmi?',remaining:'Koʻçirilmagan kunlar',close:'Yopiş',locked:'Bu kun hali kelmadi.'},
 en:{loading:'Loading calendar…',refresh:'Refresh',failed:'Could not load or save data. Try again.',offline:'No internet connection.',transfer:'Import opened days',confirm:'Import progress from this device into your account?',remaining:'Days left to import',close:'Close',locked:'This day has not arrived yet.'}
}
export default function CloudAdvent({lang,bot,token,legacy,onImported,onOpened}:{lang:Lang;bot:string;token:string;legacy:readonly number[];onImported:(days:readonly number[])=>void;onOpened:(days:number[])=>void}){
 const t=translations[lang],c=copy[lang]
 const ux={ru:{today:'Сегодня',open:'Открыть задание дня',again:'Посмотреть задание дня',month:'Декабрь 2026',done:'Открыто',available:'Доступно',locked:'Ещё рано',progress:'Ваш прогресс'},uz:{today:'Bugun',open:'Bugungi topşiriqni oçiş',again:'Bugungi topşiriqni koʻriş',month:'Dekabr 2026',done:'Oçilgan',available:'Mavjud',locked:'Hali erta',progress:'Natijangiz'},en:{today:'Today',open:'Open today’s challenge',again:'View today’s challenge',month:'December 2026',done:'Opened',available:'Available',locked:'Not yet',progress:'Your progress'}}[lang]
 const gifts={
  ru:{title:'Подарки декабря',sub:'Открывайте по одному праздничному заданию каждый день.',streak:'Дней подряд открыто',waiting:'Подарков ждут',next:'Следующий подарок',dec:'декабря',open:'Открыть подарок дня',view:'Посмотреть подарок дня',share:'Отправить задание друзьям',invite:'Откройте свой подарок в YangiYil!',complete:'Все 31 подарка открыты!',past:'Открыть пропущенный подарок',shareError:'Не удалось открыть Telegram. Попробуйте ещё раз.'},
  uz:{title:'Dekabr sovğalari',sub:'Har kuni yangi bayram topşiriğini oçing.',streak:'Ketma-ket oçilgan kunlar',waiting:'Kutilayotgan sovğalar',next:'Keyingi sovğa',dec:'dekabr',open:'Bugungi sovğani oçiş',view:'Bugungi sovğani koʻriş',share:'Topşiriqni doʻstlarga yuboriş',invite:'YangiYilʼda oʻz sovğangizni oçing!',complete:'Barça 31 sovğa oçildi!',past:'Oʻtkazib yuborilgan sovğani oçiş',shareError:'Telegramni oçib boʻlmadi. Qayta urining.'},
  en:{title:'December gifts',sub:'Open one festive challenge every day.',streak:'Consecutive opened days',waiting:'Gifts waiting',next:'Next gift',dec:'December',open:'Open today’s gift',view:'View today’s gift',share:'Share challenge with friends',invite:'Open your own gift in YangiYil!',complete:'All 31 gifts opened!',past:'Open a missed gift',shareError:'Could not open Telegram. Try again.'}
 }[lang]
 const [shareError,setShareError]=useState(false)
 const [snapshot,setSnapshot]=useState<AdventSnapshot|null>(null)
 const [selected,setSelected]=useState<number|null>(null)
 const [busy,setBusy]=useState(false),[error,setError]=useState<''|'failed'|'offline'|'locked'>('')
 const active=useRef(false),pending=useRef(false),callback=useRef(onOpened),dialog=useRef<HTMLDialogElement>(null)
 callback.current=onOpened
 function apply(next:AdventSnapshot){if(active.current){const normalized=normalizeAdvent(next);setSnapshot(normalized);callback.current(normalized.opened)}}
 async function refresh(){apply(await api<AdventSnapshot>('/api/advent',token))}
 async function run(action:()=>Promise<void>,quiet=false){
  if(!active.current||pending.current)return
  if(!navigator.onLine){if(!quiet)setError('offline');return}
  pending.current=true;setBusy(true);if(!quiet)setError('')
  try{await action();if(active.current)setError('')}
  catch(e){if(active.current)setError(e instanceof ApiError&&e.status===403?'locked':'failed')}
  finally{pending.current=false;if(active.current)setBusy(false)}
 }
 useEffect(()=>{
  active.current=true
  const reload=()=>{if(document.visibilityState!=='visible')return;if(navigator.onLine)void run(refresh,true);else setError('offline')}
  const offline=()=>setError('offline')
  reload()
  const timer=window.setInterval(reload,60000)
  document.addEventListener('visibilitychange',reload);window.addEventListener('online',reload);window.addEventListener('offline',offline)
  return()=>{active.current=false;window.clearInterval(timer);document.removeEventListener('visibilitychange',reload);window.removeEventListener('online',reload);window.removeEventListener('offline',offline)}
 },[token])
 useEffect(()=>{const d=dialog.current;if(!d)return;if(selected!==null&&!d.open)d.showModal();else if(selected===null&&d.open)d.close()},[selected])
 const unlocked=new Set(snapshot?availableDays(snapshot.today):[])
 const opened=new Set(snapshot?.opened??[])
 const progress=snapshot?adventProgress(snapshot):null
 const missed=[...unlocked].find(day=>!opened.has(day))
 const transferable=snapshot?importableDays(legacy,snapshot.today):[]
 const today=snapshot&&/^2026-12-(0[1-9]|[12][0-9]|3[01])$/.test(snapshot.today)?Number(snapshot.today.slice(-2)):null
 function openDay(day:number){
  setShareError(false)
  if(!unlocked.has(day)||busy)return
  if(opened.has(day)){setSelected(day);return}
  void run(async()=>{const response=await api<{calendar:AdventSnapshot}>('/api/advent/'+day,token,'POST');if(active.current){apply(response.calendar);setSelected(day)}})
 }
 function transfer(){
  if(!transferable.length||!window.confirm(c.confirm))return
  void run(async()=>{const next=await api<AdventSnapshot>('/api/advent/import',token,'POST',{days:transferable});if(active.current){apply(next);onImported(transferable)}})
 }
 function shareChallenge(day:number){
  if(!opened.has(day))return
  const task=taskForDay(lang,day)
  if(!task)return
  const link=miniAppLink(bot,'page_advent')||miniAppLink('YangiYil202Bot','page_advent')
  const url='https://t.me/share/url?'+new URLSearchParams({url:link,text:'🎁 '+day+' '+gifts.dec+' · YangiYil 2027\n'+task+'\n'+gifts.invite})
  setShareError(false)
  try{const tg=telegram();if(tg?.openTelegramLink)tg.openTelegramLink(url);else if(!window.open(url,'_blank','noopener,noreferrer')){/* noopener may return null even on success */}}catch{setShareError(true)}
 }
 return <><SectionIntro name="advent" title={gifts.title} description={gifts.sub}/>
 {today!==null&&<section className="panel ux-advent-today"><div className="ux-date-tile"><strong>{today}</strong><small>{ux.today}</small></div><div><h2>{ux.month}</h2><p>{opened.has(today)?ux.done:ux.available}</p></div><button className="primary" disabled={busy} onClick={()=>openDay(today)}>{opened.has(today)?gifts.view:gifts.open} ›</button></section>}
 {progress&&<section className="panel yy-advent-summary"><div className="yy-advent-stats"><div><strong>{progress.streak}</strong><small>{gifts.streak}</small></div><div><strong>{progress.waiting}</strong><small>{gifts.waiting}</small></div></div>{progress.complete?<p role="status">🎉 {gifts.complete}</p>:progress.nextDay!==null?<p>{gifts.next}: <strong>{progress.nextDay} {gifts.dec}</strong></p>:null}{missed!==undefined&&missed!==today&&<button type="button" disabled={busy} onClick={()=>openDay(missed)}>{gifts.past} · {missed}</button>}</section>}
 {snapshot&&<section className="panel ux-advent-calendar"><div className="ux-calendar-heading"><h2>{ux.month}</h2><strong>{opened.size}/31</strong></div><div className="calendar festive-calendar">{Array.from({length:31},(_,i)=>i+1).map(day=><button type="button" key={day} disabled={!unlocked.has(day)||busy} className={(opened.has(day)?'opened ':'')+(snapshot.today===adventDate(day)?'today':'')} aria-label={day+' '+(opened.has(day)?ux.done:unlocked.has(day)?ux.available:ux.locked)} onClick={()=>openDay(day)}><span className="calendar-number">{day}</span><span className={'calendar-state '+(opened.has(day)?'done':'')} aria-hidden="true">{opened.has(day)?'✓':!unlocked.has(day)?'·':'✧'}</span></button>)}</div><div className="ux-calendar-legend"><span>✓ {ux.done}</span><span>✧ {ux.available}</span><span>· {ux.locked}</span></div><div className="advent-progress"><div className="advent-progress-label"><span>{ux.progress}</span><strong>{opened.size}/31</strong></div><div className="advent-progress-track" role="progressbar" aria-label={ux.progress} aria-valuemin={0} aria-valuemax={31} aria-valuenow={opened.size}><span style={{width:opened.size/31*100+'%'}}/></div></div></section>}
 {legacy.length>0&&<section className="panel stack"><p>{c.remaining}: {legacy.length}</p><button type="button" disabled={busy||!transferable.length} onClick={transfer}>{c.transfer}</button></section>}
 {busy&&<p role="status">{c.loading}</p>}{error&&<p className="error" role="alert">{c[error]}</p>}
 <dialog ref={dialog} className="message-dialog" aria-labelledby="advent-title" onClose={()=>setSelected(null)}>{selected!==null&&<><GiftReveal name="advent"/><h2 id="advent-title">{t.challenge} · {selected}</h2><p>{taskForDay(lang,selected)}</p><div className="yy-advent-dialog-share"><button type="button" className="primary" onClick={()=>shareChallenge(selected)}>{gifts.share}</button>{shareError&&<p role="alert" className="error">{gifts.shareError}</p>}</div><div className="dialog-actions"><button className="message-close" onClick={()=>setSelected(null)}>{c.close}</button></div></>}</dialog></>
}

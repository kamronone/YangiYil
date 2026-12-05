import './admin-v3.css'
import AdminAudience from './AdminAudience'
import AdminAnalytics from './AdminAnalytics'
import {useEffect,useRef,useState} from 'react'
import type {Lang} from './i18n'
import {api,ApiError} from './api'
import {HolidayIcon} from './HolidayArt'
import type {IconName} from './HolidayArt'
import {queueKeys,queueTotal,chartHeight,chartTotal,metricRatio,adminLoadState} from './adminModel'
type Counts={users:number;registrations_24h:number;users_with_sessions:number;groups:number;drawn_groups:number;wishes:number;capsules:number;available_capsules:number;advent_openings:number;opted_in:number;friend_trees?:number;friend_results?:number}
type QuizMetrics={quiz_completed:number;gift_votes:number;perfect_scores:number;completed_retries:number;improved_retries:number;average_score:number|null}
type Overview={counts:Counts;quiz?:QuizMetrics;notifications:Record<string,number>;database:string;notifications_enabled:boolean;generated_at:string}
type Day={day:string;total:number}
const labels={
 ru:{title:'Админ-панель',refresh:'Обновить',registration:'Регистрации за 7 дней',notifications:'Очередь уведомлений',db:'База данных',ok:'Доступна',unknown:'Неизвестно',enabled:'Отправка включена',disabled:'Отправка выключена',updated:'Обновлено',loading:'Загрузка…',denied:'Доступ недоступен. Откройте Mini App заново для свежего входа.',error:'Не удалось загрузить статистику. Повторите.',back:'К аккаунту',people:'Аудитория',features:'Разделы',services:'Сервисы',total:'Всего',metrics:['Пользователи','Новые за 24 часа','С действующей сессией','Группы Санты','Жеребьёвки','Желания','Капсулы','Доступные капсулы','Открытые дни','Подписки на уведомления','Ёлки друзей','Результаты друзей'],statuses:['В очереди','Отправляются','Отправлены','Ошибка','Неизвестный результат','Пропущены']},
 uz:{title:'Admin paneli',refresh:'Yangilaş',registration:'7 kunlik roʻyxatdan oʻtişlar',notifications:'Bildirişnomalar navbati',db:'Maʼlumotlar bazasi',ok:'Mavjud',unknown:'Nomaʼlum',enabled:'Yuboriş yoqilgan',disabled:'Yuboriş oʻçirilgan',updated:'Yangilandi',loading:'Yuklanmoqda…',denied:'Kiriş imkoni yoʻq. Mini Appʼni qayta oçing.',error:'Statistika yuklanmadi. Qayta urining.',back:'Hisobga',people:'Auditoriya',features:'Boʻlimlar',services:'Xizmatlar',total:'Jami',metrics:['Foydalanuvçilar','24 soatda yangilar','Amaldagi sessiyalar egasi','Qorbobo guruhlari','Qurʼalar','Tilaklar','Kapsulalar','Oçiladigan kapsulalar','Oçilgan kunlar','Bildirişnoma obunalari','Doʻstlar arçalari','Doʻstlar natijalari'],statuses:['Navbatda','Yuborilmoqda','Yuborildi','Xato','Nomaʼlum natija','Oʻtkazildi']},
 en:{title:'Admin dashboard',refresh:'Refresh',registration:'Registrations over 7 days',notifications:'Notification queue',db:'Database',ok:'Available',unknown:'Unknown',enabled:'Delivery enabled',disabled:'Delivery disabled',updated:'Updated',loading:'Loading…',denied:'Access unavailable. Reopen the Mini App for a fresh login.',error:'Could not load statistics. Try again.',back:'Account',people:'Audience',features:'Features',services:'Services',total:'Total',metrics:['Users','New in 24 hours','With valid sessions','Santa groups','Completed draws','Wishes','Capsules','Available capsules','Opened calendar days','Notification opt-ins','Friends trees','Friends results'],statuses:['Pending','Sending','Sent','Failed','Uncertain','Skipped']}
}
const keys:(keyof Counts)[]=['users','registrations_24h','users_with_sessions','groups','drawn_groups','wishes','capsules','available_capsules','advent_openings','opted_in','friend_trees','friend_results']
const icons:IconName[]=['home','awards','cloud','santa','santa','tree','capsule','capsule','advent','cloud','tree','awards']
export default function AdminPanel({lang,token,onBack}:{lang:Lang;token:string;onBack:()=>void}){
 const t=labels[lang]
 const quizLabels={ru:{title:'Викторины и подарки',completed:'Завершённые викторины',gifts:'Голоса за подарки',perfect:'Результаты 10/10',retries:'Повторные попытки',improved:'Улучшили результат',average:'Средний лучший балл',perfectRate:'Доля 10/10',improvementRate:'Доля улучшений'},uz:{title:'Testlar va sovğalar',completed:'Yakunlangan testlar',gifts:'Sovğa ovozlari',perfect:'10/10 natijalar',retries:'Takroriy urinişlar',improved:'Yaxşilangan natijalar',average:'Oʻrtaça eng yaxşi ball',perfectRate:'10/10 uluşi',improvementRate:'Yaxşilaniş uluşi'},en:{title:'Quizzes and gifts',completed:'Completed quizzes',gifts:'Gift votes',perfect:'Perfect scores',retries:'Completed retries',improved:'Improved scores',average:'Average best score',perfectRate:'Perfect-score rate',improvementRate:'Retry improvement rate'}}[lang]
 const [data,setData]=useState<Overview|null>(null),[days,setDays]=useState<Day[]|null>(null)
 const detail={ru:{partial:'График регистраций недоступен. Остальная статистика загружена.',session:'Действующие сессии не означают, что пользователи сейчас онлайн.',notification:'Статус настройки, а не подтверждение доставки.',issues:'Проблемы доставки',empty:'Нет данных'},uz:{partial:'Roʻyxatdan oʻtiş grafigi mavjud emas. Qolgan statistika yuklandi.',session:'Amaldagi sessiyalar foydalanuvçilar onlayn ekanini bildirmaydi.',notification:'Sozlama holati, yetkazilganlik tasdiği emas.',issues:'Yetkaziş muammolari',empty:'Maʼlumot yoʻq'},en:{partial:'Registration chart unavailable. Other statistics loaded.',session:'Valid sessions do not mean users are online now.',notification:'Configuration status, not delivery confirmation.',issues:'Delivery issues',empty:'No data'}}[lang]
 const [busy,setBusy]=useState(true),[error,setError]=useState<''|'error'|'denied'>('')
 const live=useRef(false),pending=useRef(false),denied=useRef(false)
 const fmt=(n:number|undefined)=>typeof n==='number'?n.toLocaleString(lang==='uz'?'uz-UZ':lang==='ru'?'ru-RU':'en-US'):'—'
 async function refresh(){
  if(pending.current||!live.current||denied.current)return
  pending.current=true;setBusy(true);setError('')
  try{
   const [o,r]=await Promise.allSettled([api<Overview>('/api/admin/overview',token),api<{days:Day[]}>('/api/admin/registrations',token)])
   const state=adminLoadState(o,r,e=>e instanceof ApiError?e.status:undefined)
   if(live.current){denied.current=state.error==='denied';if(denied.current||state.overview){setData(state.overview);setDays(state.registrations?.days??null)}setError(state.error)}
  }catch(e){if(live.current){denied.current=e instanceof ApiError&&(e.status===403||e.status===401);if(denied.current){setData(null);setDays(null)}setError(denied.current?'denied':'error')}}
  finally{pending.current=false;if(live.current)setBusy(false)}
 }
 useEffect(()=>{live.current=true;denied.current=false;setData(null);setDays(null);const reload=()=>{if(document.visibilityState==='visible'&&navigator.onLine)void refresh()};reload();const timer=window.setInterval(reload,60000);document.addEventListener('visibilitychange',reload);window.addEventListener('online',reload);return()=>{live.current=false;window.clearInterval(timer);document.removeEventListener('visibilitychange',reload);window.removeEventListener('online',reload)}},[token])
 const peak=Math.max(1,...(days??[]).map(d=>d.total))
 function metric(index:number){return <div className="dashboard-metric" key={keys[index]}><HolidayIcon name={icons[index]}/><strong>{fmt(data?.counts[keys[index]])}</strong><small>{t.metrics[index]}</small></div>}
 return <><div className="dashboard-header"><div><h1>{t.title}</h1>{data&&<small>{t.updated}: {new Date(data.generated_at).toLocaleString(lang,{timeZone:'Asia/Tashkent'})}</small>}</div></div>
 {busy&&<p role="status" className="dashboard-loading">{t.loading}</p>}
 {error&&<section className="panel stack"><p className="error" role="alert">{t[error]}</p><button onClick={onBack}>{t.back}</button></section>}
 {data&&<><section className="panel dashboard-section"><h2>{t.people}</h2><div className="dashboard-metrics audience">{[0,1,2].map(metric)}</div><p className="dashboard-hint">{detail.session}</p></section>
 <AdminAnalytics lang={lang} token={token}/>
 <section className="panel dashboard-section"><div className="dashboard-title"><h2>{t.registration}</h2><strong>{days?fmt(chartTotal(days)):'—'}</strong></div>{days===null?<p className="dashboard-hint" role="status">{detail.partial}</p>:days.length===0?<p className="dashboard-hint">{detail.empty}</p>:<div className="dashboard-chart" aria-label={t.registration}>{days.map(d=><div className="dashboard-day" key={d.day}><span>{fmt(d.total)}</span><div className="dashboard-bar-track"><div style={{height:chartHeight(d.total,peak)+'%'}}/></div><small>{d.day.slice(8,10)}.{d.day.slice(5,7)}</small></div>)}</div>}</section>
 
 {data.quiz&&<section className="panel dashboard-section"><h2>{quizLabels.title}</h2><div className="dashboard-metrics quiz-metrics">{[
 [quizLabels.completed,fmt(data.quiz.quiz_completed)],
 [quizLabels.gifts,fmt(data.quiz.gift_votes)],
 [quizLabels.perfect,fmt(data.quiz.perfect_scores)],
 [quizLabels.retries,fmt(data.quiz.completed_retries)],
 [quizLabels.improved,fmt(data.quiz.improved_retries)],
 [quizLabels.average,data.quiz.average_score===null?'—':fmt(data.quiz.average_score)+'/10']
 ].map(([label,value])=><div className="dashboard-metric" key={label}><strong>{value}</strong><small>{label}</small></div>)}</div>{[[quizLabels.perfectRate,metricRatio(data.quiz.perfect_scores,data.quiz.quiz_completed)],[quizLabels.improvementRate,metricRatio(data.quiz.improved_retries,data.quiz.completed_retries)]].map(([label,value])=><div key={label} className="dashboard-ratio"><div><span>{label}</span><strong>{value===null?'—':value+'%'}</strong></div><div className="dashboard-ratio-track"><span style={{width:(value??0)+'%'}}/></div></div>)}</section>}
 <section className="panel dashboard-section"><h2>{t.features}</h2><div className="dashboard-metrics">{[10,11,3,4,5,6,7,8,9].map(metric)}</div></section>
 <section className="panel dashboard-section"><h2>{t.services}</h2><div className="dashboard-service"><span><i className={data.database==='ok'?'healthy':'inactive'}/>{t.db}</span><strong>{data.database==='ok'?t.ok:t.unknown}</strong></div><div className="dashboard-service"><span><i className={data.notifications_enabled?'healthy':'inactive'}/>Telegram</span><strong>{data.notifications_enabled?t.enabled:t.disabled}</strong></div><p className="dashboard-hint">{detail.notification}</p></section>
 <section className="panel dashboard-section"><div className="dashboard-title"><h2>{t.notifications}</h2><strong>{fmt(queueTotal(data.notifications))}</strong></div>{((data.notifications.failed??0)+(data.notifications.uncertain??0))>0&&<div className="dashboard-issues" role="status"><span>{detail.issues}</span><strong>{fmt((data.notifications.failed??0)+(data.notifications.uncertain??0))}</strong></div>}{queueKeys.map((key,index)=><div key={key} className="dashboard-queue"><span><i className={'queue-'+key}/>{t.statuses[index]}</span><strong>{fmt(data.notifications[key]??0)}</strong></div>)}</section></>}
 {data&&<AdminAudience lang={lang} token={token}/>}
 <button className="dashboard-back" onClick={onBack}>{t.back}</button></>
}

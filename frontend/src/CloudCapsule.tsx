import {useEffect,useRef,useState} from 'react'
import type {FormEvent} from 'react'
import {api,ApiError} from './api'
import type {Capsule} from './api'
import type {Capsule as LocalCapsule} from './domain'
import type {Lang} from './i18n'
import {translations} from './i18n'
import {SectionIntro,HolidayIcon} from './HolidayArt'
import {legacyCapsuleItems,tomorrow} from './capsuleModel'
import type {CapsuleSnapshot} from './capsuleModel'
const copy={
 ru:{loading:'Загрузка…',refresh:'Обновить',error:'Не удалось выполнить запрос. Проверьте подключение.',locked:'Дата открытия ещё не наступила.',limit:'Достигнут лимит капсул или запрос конфликтует с сохранённым.',transfer:'Перенести письма',confirm:'Перенести локальные письма на сервер с шифрованием?',legacy:'Письма на этом устройстве',invalid:'Проверьте дату и текст письма.',close:'Закрыть',unavailable:'Шифрование пока недоступно. Письмо не будет отправлено.'},
 uz:{loading:'Yuklanmoqda…',refresh:'Yangilaş',error:'Soʻrov bajarilmadi. Aloqani tekşiring.',locked:'Oçiş sanasi hali kelmadi.',limit:'Kapsulalar limiti yoki soʻrov ziddiyati.',transfer:'Maktublarni koʻçiriş',confirm:'Mahalliy maktublar şifrlangan holda serverga koʻçirilsinmi?',legacy:'Şu qurilmadagi maktublar',invalid:'Sana va maktubni tekşiring.',close:'Yopiş',unavailable:'Şifrlaş hozirça mavjud emas. Maktub yuborilmaydi.'},
 en:{loading:'Loading…',refresh:'Refresh',error:'Request failed. Check your connection.',locked:'The opening date has not arrived.',limit:'Capsule limit reached or request conflicts with saved data.',transfer:'Import letters',confirm:'Import local letters into encrypted server storage?',legacy:'Letters on this device',invalid:'Check the date and letter.',close:'Close',unavailable:'Encryption is unavailable. Your letter will not be submitted.'}
}
export default function CloudCapsule({lang,token,legacy,onImported,onCount}:{lang:Lang;token:string;legacy:readonly LocalCapsule[];onImported:(values:readonly LocalCapsule[])=>void;onCount:(count:number)=>void}){
 const t=translations[lang],c=copy[lang]
 const ux={ru:{write:'Напишите письмо себе в будущее',placeholder:'Дорогой я будущего…',letters:'Мои письма',empty:'Здесь появятся ваши запечатанные письма.',ready:'Можно открыть',sealed:'Запечатано',saved:'Письмо сохранено!',dateHint:'Выберите день, когда сможете прочитать письмо.'},uz:{write:'Kelajakdagi oʻzingizga maktub yozing',placeholder:'Aziz kelajakdagi men…',letters:'Maktublarim',empty:'Muhrlangan maktublaringiz şu yerda koʻrinadi.',ready:'Oçiş mumkin',sealed:'Muhrlangan',saved:'Maktub saqlandi!',dateHint:'Maktubni oʻqiy oladigan kunni tanlang.'},en:{write:'Write a letter to your future self',placeholder:'Dear future me…',letters:'My letters',empty:'Your sealed letters will appear here.',ready:'Ready to open',sealed:'Sealed',saved:'Letter saved!',dateHint:'Choose when you can read your letter.'}}[lang]
 const [saved,setSaved]=useState(false)
 const [snapshot,setSnapshot]=useState<CapsuleSnapshot|null>(null)
 const [letter,setLetter]=useState(''),[date,setDate]=useState('')
 const [busy,setBusy]=useState(false),[error,setError]=useState<''|'error'|'locked'|'limit'|'invalid'>('')
 const [opened,setOpened]=useState<string|null>(null)
 const active=useRef(false),pending=useRef(false),dialog=useRef<HTMLDialogElement>(null),countRef=useRef(onCount)
 const request=useRef<{letter:string;date:string;id:string}|null>(null)
 countRef.current=onCount
 function apply(value:CapsuleSnapshot){if(active.current){setSnapshot(value);countRef.current(value.items.length)}}
 async function refresh(){const value=await api<CapsuleSnapshot>('/api/capsules/snapshot',token);apply(value);if(active.current)setDate(old=>old|| (value.today<'2027-12-31'?'2027-12-31':tomorrow(value.today)))}
 async function run(action:()=>Promise<void>){
  if(!active.current||pending.current)return
  pending.current=true;setBusy(true);setError('')
  try{await action()}catch(e){if(active.current)setError(e instanceof ApiError?(e.status===403?'locked':e.status===409?'limit':e.status===422?'invalid':'error'):'error')}
  finally{pending.current=false;if(active.current)setBusy(false)}
 }
 useEffect(()=>{
  active.current=true
  const reload=()=>{if(document.visibilityState==='visible'&&navigator.onLine)void run(refresh)}
  const visibility=()=>{if(document.visibilityState!=='visible')setOpened(null);else reload()}
  void run(refresh)
  const timer=window.setInterval(reload,60000)
  document.addEventListener('visibilitychange',visibility);window.addEventListener('online',reload)
  return()=>{active.current=false;window.clearInterval(timer);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('online',reload)}
 },[token])
 useEffect(()=>{const d=dialog.current;if(!d)return;if(opened!==null&&!d.open)d.showModal();else if(opened===null&&d.open)d.close()},[opened])
 function seal(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  setSaved(false)
  const body=letter.trim()
  if(!snapshot?.encryption_ready||!body||date<=snapshot.today){setError('invalid');return}
  if(request.current?.letter!==body||request.current?.date!==date)request.current={letter:body,date,id:crypto.randomUUID()}
  const id=request.current.id
  void run(async()=>{await api('/api/capsules',token,'POST',{letter:body,open_on:date,request_id:id});if(active.current){setLetter('');request.current=null;setSaved(true);await refresh()}})
 }
 function read(item:Capsule){
  if(!snapshot?.encryption_ready||!item.can_open)return
  void run(async()=>{const value=await api<{letter:string}>('/api/capsules/'+item.id,token);if(active.current&&document.visibilityState==='visible')setOpened(value.letter)})
 }
 function transfer(){
  if(!snapshot?.encryption_ready||!window.confirm(c.confirm))return
  const values=[...legacy]
  let entries:ReturnType<typeof legacyCapsuleItems>
  try{entries=legacyCapsuleItems(values)}catch{setError('invalid');return}
  void run(async()=>{
   for(const entry of entries){if(!active.current)return;await api('/api/capsules/import',token,'POST',entry)}
   if(active.current){onImported(values);await refresh()}
  })
 }
 return <><SectionIntro name="capsule" title={t.capsule} description={t.capsuleNote}/>
 {snapshot&&!snapshot.encryption_ready&&<section className="panel ux-unavailable" role="status"><HolidayIcon name="capsule"/><h2>{({ru:'Капсулы пока недоступны',uz:'Kapsulalar hozirça mavjud emas',en:'Capsules are not available yet'})[lang]}</h2><p>{({ru:'Попробуйте позже.',uz:'Keyinroq urinib koʻring.',en:'Please try again later.'})[lang]}</p></section>}
 {snapshot?.encryption_ready&&<form className="panel stack ux-letter-form" onSubmit={seal}><h2>{ux.write}</h2><label>{t.letter}<textarea placeholder={ux.placeholder} name="letter" maxLength={4000} required autoComplete="off" value={letter} disabled={busy||!snapshot?.encryption_ready} onChange={e=>{setLetter(e.target.value);setSaved(false)}}/><small className="ux-letter-count">{letter.length}/4000</small></label><label>{t.openDate}<input type="date" name="date" min={snapshot?tomorrow(snapshot.today):undefined} required value={date} disabled={busy||!snapshot} onChange={e=>setDate(e.target.value)}/><small>{ux.dateHint}</small></label><button className="primary" disabled={busy||!snapshot?.encryption_ready||!letter.trim()||date<=snapshot.today}>{t.seal}</button>{saved&&<p className="ux-success" role="status">✓ {ux.saved}</p>}</form>}
 {snapshot&&(snapshot.encryption_ready||snapshot.items.length>0)&&<section className="panel ux-letter-list"><h2>{ux.letters} · {snapshot.items.length}</h2>{snapshot.items.length?snapshot.items.map(item=><div className="listrow" key={item.id}><div><strong>{item.can_open?ux.ready:ux.sealed}</strong><small>{t.openOn}: {new Intl.DateTimeFormat(lang==='uz'?'uz-Latn-UZ':lang,{dateStyle:'medium',timeZone:'UTC'}).format(new Date(item.open_on+'T00:00:00Z'))}</small></div>{item.can_open?<button disabled={busy||!snapshot.encryption_ready} onClick={()=>read(item)}>{t.read}</button>:<span className="ux-lock" aria-hidden="true">🔒</span>}</div>):<p>{ux.empty}</p>}</section>}
 {legacy.length>0&&<section className="panel stack"><p>{c.legacy}: {legacy.length}</p><button type="button" disabled={busy||!snapshot?.encryption_ready} onClick={transfer}>{c.transfer}</button></section>}
 {(!snapshot||error||!snapshot.encryption_ready)&&<button className="cloud-wish-refresh" disabled={busy} onClick={()=>void run(refresh)}>{c.refresh}</button>}
 {busy&&<p role="status">{c.loading}</p>}{error&&<p className="error" role="alert">{c[error]}</p>}
 <dialog ref={dialog} className="message-dialog" aria-labelledby="capsule-title" onClose={()=>setOpened(null)}><h2 id="capsule-title">{t.letter}</h2><div style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{opened}</div><div className="dialog-actions"><button className="message-close" onClick={()=>setOpened(null)}>{c.close}</button></div></dialog></>
}

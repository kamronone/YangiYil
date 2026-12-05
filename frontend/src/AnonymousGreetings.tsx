import {useEffect,useState,useRef} from 'react'
import {api,ApiError} from './api'
import type {Lang} from './i18n'
import './anonymous-greetings.css'
type Item={id:string;sealed:boolean;body:string|null}
type Inbox={owner:boolean;sent:boolean;items:Item[]}
const copy={
 uz:{title:'Maxfiy tilaklar',write:'Anonim tilak yozing',hint:'Ismingiz arça egasiga koʻrsatilmaydi. Spamdan himoya uçun hisobingiz tizimda ishlatiladi.',placeholder:'Yangi yil tilagingiz…',sealed:'1-yanvar kuni oçilsin',send:'Tilakni yuboriş',sent:'Tilagingiz yuborildi!',empty:'Hali tilaklar yoʻq.',locked:'1-yanvarda oçiladi',remove:'Oʻçiriş',confirm:'Bu tilakni oʻçirasizmi?',error:'Tilaklarni yuklab yoki yuborib boʻlmadi.'},
 ru:{title:'Анонимные поздравления',write:'Оставьте анонимное пожелание',hint:'Владелец не увидит ваше имя. Аккаунт используется системой для защиты от спама.',placeholder:'Ваше новогоднее пожелание…',sealed:'Открыть 1 января',send:'Отправить пожелание',sent:'Пожелание отправлено!',empty:'Пока нет поздравлений.',locked:'Откроется 1 января',remove:'Удалить',confirm:'Удалить это поздравление?',error:'Не удалось загрузить или отправить поздравление.'},
 en:{title:'Anonymous greetings',write:'Leave an anonymous wish',hint:'The owner cannot see your name. Your account is used internally for spam prevention.',placeholder:'Your holiday wish…',sealed:'Open on January 1',send:'Send wish',sent:'Your wish was sent!',empty:'No greetings yet.',locked:'Opens January 1',remove:'Delete',confirm:'Delete this greeting?',error:'Could not load or send the greeting.'}
}
export default function AnonymousGreetings({treeId,token,lang}:{treeId:string;token:string;lang:Lang}){
 const t=copy[lang],path='/api/friends/trees/'+treeId+'/greetings'
 const [inbox,setInbox]=useState<Inbox|null>(null),[body,setBody]=useState(''),[sealed,setSealed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(false)
 const pending=useRef(false),version=useRef(0)
 useEffect(()=>{
  let active=true,running=false
  async function load(){if(!active||running||pending.current||document.visibilityState!=='visible')return;running=true;const v=version.current;try{const next=await api<Inbox>(path,token);if(active&&v===version.current){setInbox(next);setError(false)}}catch(e){if(active&&v===version.current&&!(e instanceof ApiError&&e.status===503))setError(true)}finally{running=false}}
  void load()
  const timer=window.setInterval(()=>void load(),30000)
  document.addEventListener('visibilitychange',load)
  return()=>{active=false;window.clearInterval(timer);document.removeEventListener('visibilitychange',load)}
 },[path,token])
 async function mutate(id?:string){
  if(pending.current||(!id&&!body.trim()))return
  if(id&&!window.confirm(t.confirm))return
  pending.current=true;version.current++;setBusy(true);setError(false)
  try{if(id){await api(path+'/'+id,token,'DELETE');setInbox(old=>old?{...old,items:old.items.filter(v=>v.id!==id)}:old)}else{await api(path,token,'POST',{body:body.trim(),sealed});setInbox(old=>old?{...old,sent:true}:old);setBody('')}}catch{setError(true)}finally{pending.current=false;setBusy(false)}
 }
 if(!inbox)return null
 return <section className="panel stack yy-greetings"><h2>{inbox.owner?t.title:t.write}</h2>{inbox.owner?<>{inbox.items.length===0&&<p>{t.empty}</p>}{inbox.items.map(item=><div className="yy-greeting-item" key={item.id}><p>{item.sealed?'🔒 '+t.locked:item.body}</p><button type="button" disabled={busy} onClick={()=>void mutate(item.id)}>{t.remove}</button></div>)}</>:inbox.sent?<p role="status">✓ {t.sent}</p>:<><p className="friends-privacy">{t.hint}</p><textarea aria-label={t.write} rows={3} maxLength={300} placeholder={t.placeholder} value={body} onChange={e=>setBody(e.target.value)}/><label className="toggle-line"><span>{t.sealed}</span><input type="checkbox" checked={sealed} onChange={e=>setSealed(e.target.checked)}/></label><button type="button" className="primary" disabled={busy||!body.trim()} onClick={()=>void mutate()}>{t.send}</button></>}{error&&<p role="alert" className="error">{t.error}</p>}</section>
}

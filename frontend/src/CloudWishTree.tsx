import {useEffect,useRef,useState} from 'react'
import type {FormEvent} from 'react'
import {api,ApiError} from './api'
import type {Wish} from './api'
import {translations} from './i18n'
import type {Lang} from './i18n'
import {SectionIntro} from './HolidayArt'
import {ornamentSrc} from './ornamentArt'
import {cloudWishPage,legacyWishItems,mergeWish} from './cloudWishModel'
const copy={
 ru:{loading:'Загрузка ёлки…',retry:'Обновить',failed:'Не удалось выполнить запрос. Проверьте подключение и повторите.',limit:'На ёлке может быть до 200 желаний. Освободите место и повторите.',transfer:'Перенести сохранённые желания',transferHint:'Желания на этом устройстве',confirm:'Перенести сохранённые желания в ваш аккаунт?',close:'Закрыть',invalid:'Есть некорректные желания. Старые данные сохранены.',offline:'Нет подключения. Подключитесь к интернету.'},
 uz:{loading:'Arça yuklanmoqda…',retry:'Yangilaş',failed:'Soʻrov bajarilmadi. Aloqani tekşirib qayta urining.',limit:'Arçada 200 tagaça tilak boʻlişi mumkin. Joy boşatib qayta urining.',transfer:'Saqlangan tilaklarni koʻçiriş',transferHint:'Şu qurilmadagi tilaklar',confirm:'Saqlangan tilaklarni hisobingizga koʻçirasizmi?',close:'Yopiş',invalid:'Notoʻğri tilaklar bor. Eski maʼlumotlar saqlandi.',offline:'Internetga ulaniş yoʻq. Aloqani tekşiring.'},
 en:{loading:'Loading tree…',retry:'Refresh',failed:'Request failed. Check your connection and try again.',limit:'Your tree can hold up to 200 wishes. Free some space and retry.',transfer:'Import saved wishes',transferHint:'Wishes on this device',confirm:'Import saved wishes into your account?',close:'Close',invalid:'Some wishes are invalid. Old data is preserved.',offline:'No connection. Connect to the internet.'}
}
export default function CloudWishTree({lang,token,legacy,onImported,onCount}:{lang:Lang;token:string;legacy:readonly string[];onImported:(values:readonly string[])=>void;onCount:(n:number)=>void}){
 const t=translations[lang],c=copy[lang]
 const ux={ru:{placeholder:'Например: больше путешествовать',add:'Повесить игрушку',list:'Все желания',total:'Желаний на ёлке',saved:'Игрушка добавлена!'},uz:{placeholder:'Masalan: koʻproq sayohat qiliş',add:'Bezak qoʻşiş',list:'Barça tilaklar',total:'Arçadagi tilaklar',saved:'Bezak qoʻşildi!'},en:{placeholder:'For example: travel more',add:'Hang an ornament',list:'All wishes',total:'Wishes on the tree',saved:'Ornament added!'}}[lang]
 const [items,setItems]=useState<Wish[]|null>(null),[page,setPage]=useState(0)
 const [busy,setBusy]=useState(false),[error,setError]=useState<''|'failed'|'limit'|'invalid'|'offline'>('')
 const [selected,setSelected]=useState<Wish|null>(null),[fresh,setFresh]=useState('')
 const [draft,setDraft]=useState(''),[listOpen,setListOpen]=useState(false)
 const [online,setOnline]=useState(()=>navigator.onLine)
 const active=useRef(false),pending=useRef(false),dialog=useRef<HTMLDialogElement>(null)
 const request=useRef<{body:string;id:string}|null>(null)
 const callback=useRef(onCount)
 callback.current=onCount
 const board=cloudWishPage(items??[],page)
 function apply(next:Wish[]){if(active.current){setItems(next);callback.current(next.length);setSelected(old=>old?next.find(w=>w.id===old.id)??null:null)}}
 async function fetchTree(){const next=await api<Wish[]>('/api/wishes',token);apply(next)}
 async function run(action:()=>Promise<void>){
  if(!active.current||pending.current)return
  if(!navigator.onLine){setError('offline');return}
  pending.current=true;setBusy(true);setError('')
  try{await action()}catch(e){if(active.current)setError(e instanceof ApiError&&e.status===409?'limit':'failed')}
  finally{pending.current=false;if(active.current)setBusy(false)}
 }
 useEffect(()=>{
  active.current=true
  let disposed=false
  const refresh=()=>{if(!disposed&&document.visibilityState==='visible'&&navigator.onLine)void run(fetchTree)}
  const connection=()=>{setOnline(navigator.onLine);if(navigator.onLine)refresh()}
  refresh()
  document.addEventListener('visibilitychange',refresh)
  window.addEventListener('online',connection);window.addEventListener('offline',connection)
  return()=>{disposed=true;active.current=false;document.removeEventListener('visibilitychange',refresh);window.removeEventListener('online',connection);window.removeEventListener('offline',connection)}
 },[token])
 useEffect(()=>{const d=dialog.current;if(!d)return;if(selected&&!d.open)d.showModal();else if(!selected&&d.open)d.close()},[selected])
 function add(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  const body=draft.trim()
  if(!body||Array.from(body).length>200)return
  if(request.current?.body!==body)request.current={body,id:crypto.randomUUID()}
  const id=request.current.id
  void run(async()=>{
   const wish=await api<Wish>('/api/wishes',token,'POST',{body,request_id:id})
   if(!active.current)return
   request.current=null;setDraft('');setFresh(wish.id);setPage(0)
   apply(mergeWish(items??[],wish))
   await fetchTree()
  })
 }
 function remove(wish:Wish){
  if(!window.confirm(t.confirmWishDelete))return
  void run(async()=>{
   try{await api('/api/wishes/'+wish.id,token,'DELETE')}catch(e){if(!(e instanceof ApiError&&e.status===404))throw e}
   if(!active.current)return
   setSelected(null);setFresh('');apply((items??[]).filter(w=>w.id!==wish.id));await fetchTree()
  })
 }
 function transfer(){
  if(!window.confirm(c.confirm))return
  const snapshot=[...legacy]
  let entries:ReturnType<typeof legacyWishItems>
  try{entries=legacyWishItems(snapshot)}catch{setError('invalid');return}
  void run(async()=>{
   for(let i=0;i<entries.length;i+=20){
    if(!active.current)return
    await api('/api/wishes/import',token,'POST',{items:entries.slice(i,i+20)})
   }
   if(!active.current)return
   onImported(snapshot);setPage(0);await fetchTree()
  })
 }
 return <><SectionIntro name="tree" title={t.tree} description={t.treeIntro}/><section className="panel">
  <div className="wish-tree-toolbar"><span>{ux.total}</span><strong aria-live="polite">{items===null?'…':items.length}</strong></div>
  <div className="tree wish-tree-scene"><img className="wish-tree-image" src="/wish-tree-empty.webp" decoding="async" alt={t.tree} width={420} height={388}/>{board.items.map(({wish,index,x,y})=><button type="button" className={'wish wish-unique '+(fresh===wish.id?'wish-new':'')} key={wish.id} style={{left:x+'%',top:y+'%'}} aria-label={t.wish+' '+(index+1)} title={t.viewWish} onClick={()=>setSelected(wish)}><img src={ornamentSrc(wish.id)} alt="" width={80} height={96} draggable={false}/></button>)}</div>
  {board.pageCount>1&&<div className="wish-pagination"><button type="button" disabled={board.page===0} aria-label={t.newerWishes} onClick={()=>{setFresh('');setPage(board.page-1)}}>‹</button><span aria-live="polite">{board.page+1}/{board.pageCount} · {t.wishes}: {items?.length??0}</span><button type="button" disabled={board.page===board.pageCount-1} aria-label={t.olderWishes} onClick={()=>{setFresh('');setPage(board.page+1)}}>›</button></div>}
  {items!==null&&<p className="wish-tree-hint">{t[items.length?'tapOrnament':'firstOrnament']}</p>}
  <form className="stack ux-wish-form" onSubmit={add}><label>{t.wish}<input name="wish" placeholder={ux.placeholder} maxLength={200} required value={draft} disabled={busy} onChange={e=>{setDraft(e.target.value);if(request.current?.body!==e.target.value.trim())request.current=null}}/></label><button className="primary" disabled={busy||!online||items===null||!draft.trim()}>{ux.add}</button></form>{fresh&&<p className="ux-success" role="status">✓ {ux.saved}</p>}
  {error&&<button className="cloud-wish-refresh" type="button" disabled={busy||!online} onClick={()=>void run(fetchTree)}>{c.retry}</button>}
  {busy&&<p className="wish-tree-hint" role="status">{c.loading}</p>}{!online&&<p className="error" role="status">{c.offline}</p>}{error&&<p className="error" role="alert">{c[error]}</p>}
 </section>
 {items&&items.length>0&&<details className="panel ux-disclosure" onToggle={e=>setListOpen(e.currentTarget.open)}><summary>{ux.list} · {items.length}</summary>{listOpen&&<div className="ux-wish-list">{items.map(w=><button key={w.id} onClick={()=>setSelected(w)}><img src={ornamentSrc(w.id)} alt="" width={26} height={32} loading="lazy" decoding="async"/><span>{w.body}</span><span aria-hidden="true">›</span></button>)}</div>}</details>}
 {legacy.length>0&&<section className="panel stack"><p>{c.transferHint}: {legacy.length}</p><button type="button" disabled={busy||!online||items===null} onClick={transfer}>{c.transfer}</button></section>}
 <dialog ref={dialog} className="wish-dialog" onClose={()=>setSelected(null)} aria-labelledby="cloud-wish-title" aria-describedby="message">{selected&&<img className="wish-dialog-art" src={ornamentSrc(selected.id)} alt="" width={80} height={96}/>}<h2 id="cloud-wish-title">{t.wish}</h2><div id="message">{selected?.body}</div><div className="dialog-actions"><button className="wish-delete" disabled={busy||!online} onClick={()=>selected&&remove(selected)}>{t.remove}</button><button className="message-close" onClick={()=>setSelected(null)}>{c.close}</button></div></dialog></>
}

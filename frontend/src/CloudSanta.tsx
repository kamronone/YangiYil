import {useEffect,useRef,useState} from 'react'
import type {FormEvent} from 'react'
import {api,ApiError,miniAppLink,telegram} from './api'
import type {Group,TelegramSession} from './api'
import {translations} from './i18n'
import type {Lang} from './i18n'
import {SectionIntro,GiftReveal} from './HolidayArt'
import {canDraw,canInvite,santaInviteCode} from './santaModel'
import {santaStage} from './journeyModel'
const copy={
 ru:{create:'Создать группу',join:'Вступить',code:'Ссылка или код приглашения',share:'Пригласить друзей',copy:'Копировать ссылку',rotate:'Создать новую ссылку',rotateConfirm:'Старая ссылка перестанет работать. Продолжить?',members:'Участники',wishlist:'Ваш список подарков',save:'Сохранить',recipient:'Ваш получатель',waiting:'Ожидаем жеребьёвку',drawn:'Жеребьёвка завершена',drawConfirm:'Провести жеребьёвку? После этого новые участники не смогут вступить.',refresh:'Обновить',empty:'Создайте группу или вступите по приглашению.',loading:'Загрузка…',error:'Не удалось выполнить действие. Проверьте подключение.',conflict:'Группа заполнена или уже закрыта.',missing:'Приглашение или группа недоступны.',invalid:'Проверьте введённые данные.',legacy:'Старая локальная жеребьёвка сохранена на устройстве, но не перенесена. Создайте новую группу.',close:'Закрыть',owner:'Организатор',joined:'Вы в группе',noWishlist:'Пожеланий пока нет'},
 uz:{create:'Guruh yaratiş',join:'Qoʻşiliş',code:'Taklif havolasi yoki kodi',share:'Doʻstlarni taklif qiliş',copy:'Havolani nusxalaş',rotate:'Yangi havola yaratiş',rotateConfirm:'Eski havola işlamaydi. Davom etasizmi?',members:'Iştirokçilar',wishlist:'Sovğa istaklaringiz',save:'Saqlaş',recipient:'Sovğa oluvçingiz',waiting:'Qurʼa kutilmoqda',drawn:'Qurʼa yakunlandi',drawConfirm:'Qurʼa taşlansinmi? Keyin yangi iştirokçilar qoʻşila olmaydi.',refresh:'Yangilaş',empty:'Guruh yarating yoki taklif orqali qoʻşiling.',loading:'Yuklanmoqda…',error:'Amal bajarilmadi. Aloqani tekşiring.',conflict:'Guruh toʻlgan yoki yopilgan.',missing:'Taklif yoki guruh mavjud emas.',invalid:'Maʼlumotlarni tekşiring.',legacy:'Eski mahalliy qurʼa qurilmada saqlangan, ammo koʻçirilmagan. Yangi guruh yarating.',close:'Yopiş',owner:'Taşkilotçi',joined:'Guruhga qoʻşildingiz',noWishlist:'Hozirça istaklar yoʻq'},
 en:{create:'Create group',join:'Join group',code:'Invitation link or code',share:'Invite friends',copy:'Copy link',rotate:'Create new link',rotateConfirm:'The old link will stop working. Continue?',members:'Members',wishlist:'Your gift wishlist',save:'Save',recipient:'Your recipient',waiting:'Waiting for the draw',drawn:'Draw complete',drawConfirm:'Draw names now? New members cannot join afterward.',refresh:'Refresh',empty:'Create a group or join with an invitation.',loading:'Loading…',error:'Action failed. Check your connection.',conflict:'Group is full or closed.',missing:'Invitation or group unavailable.',invalid:'Check your input.',legacy:'Your old local draw remains on this device and has not been imported. Create a new group.',close:'Close',owner:'Organizer',joined:'You joined the group',noWishlist:'No wishes yet'}
}
export default function CloudSanta({lang,session,incomingInvite,legacy,onCount}:{lang:Lang;session:TelegramSession;incomingInvite:string;legacy:boolean;onCount:(n:number)=>void}){
 const t=translations[lang],c=copy[lang],token=session.access_token
 const flow={ru:{steps:['Создайте группу','Пригласите друзей','Узнайте, кому дарить подарок'],groups:'Ваши группы',createHint:'Придумайте название и бюджет подарка.',joinHint:'Вставьте ссылку от организатора.',groupExample:'Например: Новый год с друзьями',waitingMember:'Организатор проведёт жеребьёвку, когда все вступят.',waitingOwner:'Нужен ещё хотя бы один участник.',inviteReady:'Приглашение готово',inviteMissing:'Создать ссылку приглашения',details:'Ссылка и настройки приглашения',wishlist:'Мои пожелания к подарку',budget:'Бюджет подарка',stage:['Сбор участников','Жеребьёвка','Подарок'],reveal:'Узнать, кому дарить',noBudget:'Без ограничения',refresh:'Обновить группы'},uz:{steps:['Guruh yarating','Doʻstlarni taklif qiling','Kimga sovğa berişingizni biling'],groups:'Guruhlaringiz',createHint:'Guruh nomi va sovğa byudjetini belgilang.',joinHint:'Taşkilotçi yuborgan havolani kiriting.',groupExample:'Masalan: Doʻstlar bilan Yangi yil',waitingMember:'Barça qoʻşilgaç, taşkilotçi qurʼa taşlaydi.',waitingOwner:'Yana kamida bitta iştirokçi kerak.',inviteReady:'Taklif tayyor',inviteMissing:'Taklif havolasini yaratiş',details:'Havola va taklif sozlamalari',wishlist:'Sovğa istaklarim',budget:'Sovğa byudjeti',stage:['Iştirokçilar','Qurʼa','Sovğa'],reveal:'Kimga sovğa berişni biliş',noBudget:'Çeklovsiz',refresh:'Guruhlarni yangilaş'},en:{steps:['Create a group','Invite friends','Find out who receives your gift'],groups:'Your groups',createHint:'Choose a name and gift budget.',joinHint:'Paste the organizer’s invitation link.',groupExample:'For example: New Year with friends',waitingMember:'The organizer will draw names when everyone joins.',waitingOwner:'At least one more participant is needed.',inviteReady:'Invitation ready',inviteMissing:'Create invitation link',details:'Invitation link and settings',wishlist:'My gift wishes',budget:'Gift budget',stage:['Participants','Draw','Gift'],reveal:'Reveal my recipient',noBudget:'No limit',refresh:'Refresh groups'}}[lang]
 const [groups,setGroups]=useState<Group[]|null>(null)
 const [busy,setBusy]=useState(false),[error,setError]=useState<''|'error'|'conflict'|'missing'|'invalid'>('')
 const [notice,setNotice]=useState<''|'saved'|'joined'>('')
 const [code,setCode]=useState(incomingInvite)
 const [entry,setEntry]=useState<'create'|'join'|null>(incomingInvite?'join':null)
 const [invites,setInvites]=useState<Record<string,string>>({})
 const [recipient,setRecipient]=useState<{groupId:string;display_name:string;wishlist:string}|null>(null)
 const active=useRef(false),pending=useRef(false),countRef=useRef(onCount)
 countRef.current=onCount
 async function refresh(){const next=await api<Group[]>('/api/santa/groups',token);if(active.current){setGroups(next);countRef.current(next.length);setRecipient(old=>old&&next.some(g=>g.id===old.groupId&&g.drawn_at)?old:null)}}
 async function run(action:()=>Promise<void>){
  if(!active.current||pending.current)return
  pending.current=true;setBusy(true);setError('');setNotice('')
  try{await action()}catch(e){if(active.current)setError(e instanceof ApiError?(e.status===409?'conflict':e.status===404||e.status===403?'missing':e.status===422?'invalid':'error'):'error')}
  finally{pending.current=false;if(active.current)setBusy(false)}
 }
 useEffect(()=>{active.current=true;const reload=()=>{if(document.visibilityState==='visible'&&navigator.onLine)void run(refresh)};reload();document.addEventListener('visibilitychange',reload);window.addEventListener('online',reload);return()=>{active.current=false;document.removeEventListener('visibilitychange',reload);window.removeEventListener('online',reload)}},[token])
 function create(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const form=e.currentTarget,data=new FormData(form)
  const name=String(data.get('name')).trim(),budget=Number(data.get('budget'))
  if(!name||!Number.isInteger(budget)||budget<0||budget>1000000000){setError('invalid');return}
  void run(async()=>{const result=await api<{id:string;invite_token:string}>('/api/santa/groups',token,'POST',{name,budget});if(!active.current)return;setInvites(old=>({...old,[result.id]:result.invite_token}));form.reset();setEntry(null);await refresh()})
 }
 function join(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const invite=santaInviteCode(code)
  if(!invite){setError('invalid');return}
  void run(async()=>{await api('/api/santa/join',token,'POST',{token:invite});if(!active.current)return;setCode('');setEntry(null);setNotice('joined');await refresh()})
 }
 function rotate(g:Group){
  if(!window.confirm(c.rotateConfirm))return
  void run(async()=>{const result=await api<{invite_token:string}>('/api/santa/groups/'+g.id+'/invite',token,'POST');if(active.current)setInvites(old=>({...old,[g.id]:result.invite_token}))})
 }
 function share(link:string){
  const url='https://t.me/share/url?url='+encodeURIComponent(link)+'&text='+encodeURIComponent(t.santa)
  const tg=telegram()
  if(tg?.openTelegramLink){tg.openTelegramLink(url);return}
  window.open(url,'_blank','noopener,noreferrer')
 }
 function saveWishlist(e:FormEvent<HTMLFormElement>,g:Group){
  e.preventDefault();const wishlist=String(new FormData(e.currentTarget).get('wishlist')).trim()
  void run(async()=>{await api('/api/santa/groups/'+g.id+'/wishlist',token,'PUT',{wishlist});if(active.current){setGroups(old=>old?.map(v=>v.id===g.id?{...v,wishlist}:v)??null);setNotice('saved')}})
 }
 return <><SectionIntro name="santa" title={t.santa} description={t.drawNote}/>
 {legacy&&<p className="wish-tree-hint">{c.legacy}</p>}
 {groups?.length===0&&!entry&&<section className="panel"><ol className="ux-steps">{flow.steps.map((text,i)=><li key={text}><span>{i+1}</span>{text}</li>)}</ol></section>}
 <div className="ux-segment" aria-label={t.santa}><button type="button" className={entry!=='join'?'primary':''} aria-pressed={entry==='create'} onClick={()=>setEntry(v=>v==='create'?null:'create')}>{c.create}</button><button type="button" className={entry==='join'?'primary':''} aria-pressed={entry==='join'} onClick={()=>setEntry(v=>v==='join'?null:'join')}>{c.join}</button></div>
 {entry==='create'&&<form className="panel stack" onSubmit={create}><p className="ux-form-hint">{flow.createHint}</p><label>{t.group}<input placeholder={flow.groupExample} name="name" maxLength={80} required disabled={busy}/></label><label>{t.budget}<input name="budget" type="number" inputMode="numeric" min={0} max={1000000000} step={1} defaultValue={0} required disabled={busy}/></label><button className="primary" disabled={busy||groups===null}>{c.create}</button></form>}
 {entry==='join'&&<form className="panel stack" onSubmit={join}><p className="ux-form-hint">{flow.joinHint}</p><label>{c.code}<input value={code} onChange={e=>setCode(e.target.value)} required maxLength={512} autoComplete="off" disabled={busy}/></label><button disabled={busy||!code.trim()}>{c.join}</button></form>}
 {groups&&groups.length>0&&<h2 className="ux-groups-title">{flow.groups}</h2>}
 {groups?.map(g=>{const stage=santaStage(g);const link=invites[g.id]?miniAppLink(session.bot_username,'santa_'+invites[g.id]):'';return <section className="panel stack santa-group" key={g.id}>
 <div className="santa-group-heading"><strong>{g.name}</strong>{g.is_owner&&<small>{c.owner}</small>}</div>
 <ol className="ux-santa-progress" aria-label={g.drawn_at?c.drawn:c.waiting}>{flow.stage.map((label,i)=><li key={label} className={i<=stage?'reached':''} aria-current={i===stage?'step':undefined}><span>{i<stage?'✓':i+1}</span><small>{label}</small></li>)}</ol>
 <div className="ux-santa-stats"><div><small>{c.members}</small><strong>{g.member_count}</strong></div><div><small>{flow.budget}</small><strong>{g.budget?g.budget.toLocaleString(lang==='uz'?'uz-UZ':lang==='ru'?'ru-RU':'en-US')+' '+({ru:'сум',uz:'soʻm',en:'UZS'})[lang]:flow.noBudget}</strong></div></div>
 {canInvite(g)&&<>{link?<><button className={canDraw(g)?'':'primary'} disabled={busy} onClick={()=>share(link)}>{c.share}</button><details className="ux-disclosure"><summary>{flow.details}</summary><div className="stack"><label>{flow.inviteReady}<input readOnly value={link} onFocus={e=>e.target.select()}/></label><button disabled={busy} onClick={()=>void run(async()=>{await navigator.clipboard.writeText(link);if(active.current)setNotice('saved')})}>{c.copy}</button><button disabled={busy} onClick={()=>rotate(g)}>{c.rotate}</button></div></details></>:<button className={canDraw(g)?'':'primary'} disabled={busy} onClick={()=>rotate(g)}>{flow.inviteMissing}</button>}</>}
 {canDraw(g)&&<button className="primary" disabled={busy} onClick={()=>{if(window.confirm(c.drawConfirm))void run(async()=>{await api('/api/santa/groups/'+g.id+'/draw',token,'POST');await refresh()})}}>{t.draw}</button>}
 {!g.drawn_at&&!canDraw(g)&&<p className="ux-form-hint">{g.is_owner?flow.waitingOwner:flow.waitingMember}</p>}
 {g.drawn_at&&<button className="primary" disabled={busy} onClick={()=>void run(async()=>{const value=await api<{display_name:string;wishlist:string}>('/api/santa/groups/'+g.id+'/recipient',token);if(active.current)setRecipient({groupId:g.id,...value})})}>{flow.reveal}</button>}
 <details className="ux-disclosure"><summary>{flow.wishlist}</summary><form className="stack" onSubmit={e=>saveWishlist(e,g)}><label>{c.wishlist}<textarea name="wishlist" key={g.wishlist??''} defaultValue={g.wishlist??''} maxLength={500} disabled={busy}/></label><button disabled={busy}>{c.save}</button></form></details>
 {recipient?.groupId===g.id&&<div className="santa-recipient" role="status"><GiftReveal/><strong>{recipient.display_name}</strong><p>{recipient.wishlist||c.noWishlist}</p><button onClick={()=>setRecipient(null)}>{c.close}</button></div>}
 </section>})}

 <button className="cloud-wish-refresh" disabled={busy} onClick={()=>void run(refresh)}>{flow.refresh}</button>
 {busy&&<p role="status">{c.loading}</p>}{notice&&<p role="status">{notice==='saved'?t.saved:c.joined}</p>}{error&&<p className="error" role="alert">{c[error]}</p>}
 </>
}

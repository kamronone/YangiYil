import {useState,useEffect,useRef} from 'react'
import Games from './Games'
import Friends from './Friends'
import {friendLaunch} from './friendQuiz'
import {telegram} from './api'
import type {TelegramSession} from './api'
import Cloud from './Cloud'
import Settings, {Awards} from './Settings'
import {HolidayArt,HolidayIcon,SectionIntro,BrandMark,Mascot,GiftReveal} from './HolidayArt'
import type {CardName} from './HolidayArt'
import {loadPreferences} from './preferences'
import type {Preferences} from './preferences'
import {readInvite} from './invite'
import {visibleWishes,treePositions} from './wishTree'
import type {FormEvent} from 'react'
import {translations} from './i18n'
import type {Lang,TextKey} from './i18n'
import {loadState,STORAGE_KEY,tashkentDay,secondsLeft,adventDate,draw} from './domain'
import type {State} from './domain'
type Page='friends'|'home'|'santa'|'tree'|'advent'|'capsule'|'games'|'cloud'|'settings'|'awards'
const sections=['home','santa','tree','advent','capsule'] as const
const holidayCards:{id:CardName;sub:TextKey;color:string}[]=[
{id:'santa',color:'red',sub:'santaSub'},{id:'tree',color:'green',sub:'treeSub'},{id:'advent',color:'blue',sub:'adventSub'},{id:'capsule',color:'brown',sub:'capsuleSub'},{id:'games',color:'red',sub:'gamesSub'},{id:'awards',color:'blue',sub:'awardsSub'}]
const labels={uz:{storage:'Saqlash imkonsiz. Oʻzgarishlar vaqtinchalik.',language:'Til',close:'Yopish'},ru:{storage:'Хранилище недоступно. Изменения временные.',language:'Язык',close:'Закрыть'},en:{storage:'Storage unavailable. Changes are temporary.',language:'Language',close:'Close'}}
export default function App({session}:{session:TelegramSession}){
 const accountStorage=STORAGE_KEY+':'+session.user_id
 const [state,setState]=useState<State>(()=>loadState(accountStorage))
 const [incomingInvite]=useState(()=>{const start=session.start_param||'';return start.startsWith('santa_')?readInvite('#invite='+start.slice(6)):''})
 const [incomingFriend]=useState(()=>friendLaunch('','',session.start_param))
 const [page,setPage]=useState<Page>(incomingFriend?'friends':incomingInvite?'cloud':'home')
 const [preferences,setPreferences]=useState<Preferences>(loadPreferences)
 const [preferencesError,setPreferencesError]=useState(false)
 const [clock,setClock]=useState(Date.now)
 const [celebration,setCelebration]=useState(0)
 const [newWish,setNewWish]=useState<number|null>(null)
 const [wishPage,setWishPage]=useState(0)
 const wishPages=Math.max(1,Math.ceil(state.wishes.length/treePositions.length))
 const activeWishPage=Math.min(wishPage,wishPages-1)
 const [storageError,setStorageError]=useState(false)
 const [message,setMessage]=useState<{title:string;body:string;wishIndex?:number}|null>(null)
 const [error,setError]=useState('')
 const dialog=useRef<HTMLDialogElement>(null)
 const t=(k:TextKey)=>translations[state.lang][k]
 const day=tashkentDay(new Date(clock))
 const seconds=secondsLeft(clock)
 useEffect(()=>{const id=window.setInterval(()=>setClock(Date.now()),1000);return()=>window.clearInterval(id)},[])
 useEffect(()=>{try{localStorage.setItem(accountStorage,JSON.stringify(state));setStorageError(false)}catch{setStorageError(true)}},[state])
 useEffect(()=>{document.documentElement.lang=state.lang},[state.lang])
 useEffect(()=>{document.documentElement.dataset.motion=preferences.snow?'on':'off'},[preferences.snow])
 useEffect(()=>{const back=telegram()?.BackButton;if(!back)return;const home=()=>{setPage('home');setNewWish(null);setError('');setMessage(null);window.scrollTo({top:0,behavior:'auto'})};try{if(page==='home')back.hide();else back.show();back.onClick(home)}catch{}return()=>{try{back.offClick(home);back.hide()}catch{}}},[page])
 useEffect(()=>{const media=window.matchMedia('(prefers-color-scheme: light)');const apply=()=>{document.documentElement.dataset.theme=preferences.theme==='system'?(media.matches?'light':'dark'):preferences.theme;document.querySelector('meta[name="theme-color"]')?.setAttribute('content',document.documentElement.dataset.theme==='light'?'#f6f5ed':'#102c28')};apply();media.addEventListener('change',apply);try{localStorage.setItem('yangiyil-preferences',JSON.stringify(preferences));setPreferencesError(false)}catch{setPreferencesError(true)}return()=>media.removeEventListener('change',apply)},[preferences])
 useEffect(()=>{const d=dialog.current;if(!d)return;if(message&&!d.open){d.showModal();d.querySelector<HTMLElement>('#message-title')?.focus({preventScroll:true})}else if(!message&&d.open)d.close()},[message])
 function navigate(next:Page){setPage(next);setNewWish(null);setError('');window.scrollTo({top:0,behavior:'auto'})}
 function change(patch:Partial<State>){setState(s=>({...s,...patch}))}
 function submitSanta(e:FormEvent<HTMLFormElement>){e.preventDefault();const f=new FormData(e.currentTarget);const names=String(f.get('names')).split(/\n/).map(n=>n.trim()).filter(Boolean);const name=String(f.get('group')).trim();const budget=Number(f.get('budget'));try{if(!name||name.length>80||!Number.isInteger(budget)||budget<0||budget>1000000000)throw Error();const pairs=draw(names);change({group:{name,budget,names,pairs}});setCelebration(n=>n+1);setError('')}catch{setError(t('invalid'))}}
 function submitWish(e:FormEvent<HTMLFormElement>){e.preventDefault();const form=e.currentTarget;const value=String(new FormData(form).get('wish')).trim();if(value&&value.length<=200){setState(s=>({...s,wishes:[...s.wishes,value]}));setNewWish(state.wishes.length);setWishPage(0);form.reset()}}
 function submitCapsule(e:FormEvent<HTMLFormElement>){e.preventDefault();const form=e.currentTarget;const f=new FormData(form);const date=String(f.get('date')),letter=String(f.get('letter')).trim();if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<=tashkentDay()||!letter||letter.length>4000){setError(t('dateError'));return}setState(s=>({...s,capsules:[...s.capsules,{date,letter}]}));setError('');form.reset()}
 function openAdvent(n:number){if(tashkentDay()<adventDate(n))return;setState(s=>s.opened.includes(n)?s:{...s,opened:[...s.opened,n]});setMessage({title:t('challenge')+' · '+n,body:translations[state.lang].tasks[(n-1)%7]})}
 return <><div className={'wrap '+(page==='home'?'home-wrap':'')}><header><button className="brand brand-button" aria-label="YangiYil" onClick={()=>navigate('home')}><BrandMark/><span className="brand-word">Yangi<span>Yil</span></span></button>{page!=='settings'&&<button className="settings-button" aria-label={t('settings')} onClick={()=>navigate('settings')}><HolidayIcon name="settings"/> <span>{t('settings')}</span></button>}</header>
 <main key={page}>
 {page==='home'&&<><section className="hero"><div className="snow" hidden={!preferences.snow} aria-hidden="true">{Array.from({length:14},(_,i)=><i key={i} style={{left:(i*37%100)+'%',animationDelay:-(i%9)+'s'}}/>)}</div><div className="hero-greeting"><Mascot name="santa"/><div className="hero-year"><div className="eyebrow">{seconds?t('until'):t('newyear')}</div><div className="year">2027</div></div><Mascot name="snowman"/></div><div className="timer">{[Math.floor(seconds/86400),Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60].map((n,i)=><div className="digit" key={i}><b>{String(n).padStart(2,'0')}</b><small>{t((['days','hours','mins','secs'] as const)[i])}</small></div>)}</div></section><h2>{t('sections')}</h2><div className="tiles holiday-grid">{holidayCards.map(s=><button className={'tile holiday-tile '+s.color} key={s.id} onClick={()=>navigate(s.id)}><HolidayArt name={s.id}/><span className="holiday-tile-caption"><span><strong>{t(s.id)}</strong><small>{t(s.sub)}</small></span><span className="tile-arrow" aria-hidden="true">›</span></span></button>)}</div><button className="panel game-entry friends-entry" onClick={()=>navigate('friends')}><Mascot name="snowman"/><span><strong>{t('friends')}</strong><small>{t('friendsSub')}</small></span><span aria-hidden="true">›</span></button></>}
 {page==='santa'&&<><SectionIntro name="santa" title={t('santa')} description={t('drawNote')}/><form className="panel stack" onSubmit={submitSanta}><label>{t('group')}<input name="group" maxLength={80} required defaultValue={state.group?.name}/></label><label>{t('budget')}<input type="number" name="budget" min={0} max={1000000000} step={1} defaultValue={state.group?.budget??0} required/></label><label>{t('names')}<textarea name="names" maxLength={4050} required defaultValue={state.group?.names.join('\n')}/></label><button className="primary">{t('draw')}</button></form>{state.group&&<section className="panel"><h2>{t('results')}</h2>{celebration>0&&<GiftReveal key={celebration}/>}{state.group.pairs.map(([a,b])=><div className="listrow" key={a}><div>{a} <small>{t('give')}</small> <b>{b}</b></div></div>)}</section>}</>}
 {page==='tree'&&<><SectionIntro name="tree" title={t('tree')} description={t('treeIntro')}/><section className="panel"><div className="wish-tree-toolbar"><span>{t('ornaments')}</span><strong aria-live="polite">{visibleWishes(state.wishes,activeWishPage).length}/{treePositions.length}</strong></div><div className="tree wish-tree-scene"><img className="wish-tree-image" src="/wish-tree-empty.webp" alt={t('tree')} width={420} height={388}/>{visibleWishes(state.wishes,activeWishPage).map(({text,index,x,y,kind})=><button className={'wish wish-kind-'+kind+' '+(newWish===index?'wish-new':'')} key={index} style={{left:x+'%',top:y+'%'}} aria-label={t('wish')+' '+(index+1)} title={t('viewWish')} onClick={()=>setMessage({title:t('wish'),body:text,wishIndex:index})}><img src="/wish-ornament.webp" alt="" width={68} height={86} draggable={false}/></button>)}</div>{wishPages>1&&<div className="wish-pagination"><button type="button" disabled={activeWishPage===0} aria-label={t('newerWishes')} onClick={()=>{setNewWish(null);setWishPage(activeWishPage-1)}}>‹</button><span aria-live="polite">{activeWishPage+1}/{wishPages} · {t('wishes')}: {state.wishes.length}</span><button type="button" disabled={activeWishPage===wishPages-1} aria-label={t('olderWishes')} onClick={()=>{setNewWish(null);setWishPage(activeWishPage+1)}}>›</button></div>}<p className="wish-tree-hint">{t(state.wishes.length?'tapOrnament':'firstOrnament')}</p><form className="stack" onSubmit={submitWish}><label>{t('wish')}<input name="wish" maxLength={200} required/></label><button className="primary">{t('add')}</button></form></section></>}
 {page==='advent'&&<><SectionIntro name="advent" title={t('advent')} description={t('calendarIntro')}/><section className="panel calendar festive-calendar">{Array.from({length:31},(_,i)=>i+1).map(n=><button key={n} disabled={day<adventDate(n)} className={(state.opened.includes(n)?'opened ':'')+(day===adventDate(n)?'today':'')} aria-label={day<adventDate(n)?n+' '+t('locked'):String(n)} onClick={()=>openAdvent(n)}><span className="calendar-number">{n}</span><span className={'calendar-state '+(state.opened.includes(n)?'done':'')} aria-hidden="true">{state.opened.includes(n)?'✓':day<adventDate(n)?'·':'✧'}</span></button>)}</section><p>{t('done')}: {state.opened.length}/31</p></>}
 {page==='capsule'&&<><SectionIntro name="capsule" title={t('capsule')} description={t('capsuleNote')}/><form className="panel stack" onSubmit={submitCapsule}><label>{t('letter')}<textarea name="letter" maxLength={4000} required/></label><label>{t('openDate')}<input type="date" name="date" min={tashkentDay(new Date(clock+86400000))} defaultValue={day<'2027-12-31'?'2027-12-31':tashkentDay(new Date(clock+86400000))} required/></label><button className="primary">{t('seal')}</button></form><section className="panel">{state.capsules.length?state.capsules.map((c,i)=><div className="listrow" key={i}><div><HolidayIcon name="capsule" className="inline-art"/> {t('sealed')}<br/><small>{t('openOn')}: {c.date}</small></div><button disabled={day<c.date} onClick={()=>{if(tashkentDay()>=c.date)setMessage({title:t('letter'),body:c.letter})}}>{t('read')}</button></div>):<p>{t('empty')}</p>}</section></>}
 {page==='games'&&<Games lang={state.lang}/>}
 {page==='friends'&&<Friends lang={state.lang} invite={incomingFriend} session={session}/>}
 {page==='cloud'&&<Cloud lang={state.lang} incomingInvite={incomingInvite} session={session}/>} 
 {page==='awards'&&<Awards lang={state.lang} state={state} standalone/>}
 {page==='settings'&&<Settings lang={state.lang} preferences={preferences} onChange={setPreferences} onLanguage={lang=>change({lang})} onCloud={()=>navigate('cloud')}/>}
 
 {error&&<p className="error" role="alert">{error}</p>}
 {(storageError||preferencesError)&&<p role="alert" className="error">{labels[state.lang].storage}</p>}
 </main><footer>YangiYil 2027 · 2.1.2</footer></div>
 <nav aria-label={t('sections')}>{sections.map(id=><button key={id} className={page===id?'active':''} aria-current={page===id?'page':undefined} onClick={()=>navigate(id)}><HolidayIcon name={id}/><span className="nav-label">{t(id)}</span></button>)}</nav>
 <dialog ref={dialog} className={message?.wishIndex!==undefined?'wish-dialog':'message-dialog'} aria-labelledby="message-title" aria-describedby="message" onClose={()=>setMessage(null)}>{page==='advent'&&<GiftReveal name="advent"/>}{message?.wishIndex!==undefined&&<img className="wish-dialog-art" src="/wish-ornament.webp" alt="" width={68} height={86}/>}<h2 id="message-title" tabIndex={-1}>{message?.title}</h2><div id="message">{message?.body}</div><div className="dialog-actions">{message?.wishIndex!==undefined&&<button className="wish-delete" onClick={()=>{const index=message.wishIndex;if(index===undefined)return;if(!window.confirm(t('confirmWishDelete')))return;setNewWish(null);setState(s=>({...s,wishes:s.wishes.filter((_,i)=>i!==index)}));setMessage(null)}}>{t('remove')}</button>}<button className="message-close" autoFocus onClick={()=>setMessage(null)}>{labels[state.lang].close}</button></div></dialog></>
}

import {useState,useEffect,useRef} from 'react'
import Games from './Games'
import Cloud from './Cloud'
import Settings, {Awards} from './Settings'
import {HolidayArt,HolidayIcon,SectionIntro,BrandMark,Mascot,GiftReveal} from './HolidayArt'
import type {CardName} from './HolidayArt'
import {loadPreferences} from './preferences'
import type {Preferences} from './preferences'
import {readInvite} from './invite'
import InstallPanel from './InstallPanel'
import type {FormEvent} from 'react'
import {translations} from './i18n'
import type {Lang,TextKey} from './i18n'
import {loadState,STORAGE_KEY,tashkentDay,secondsLeft,adventDate,draw} from './domain'
import type {State} from './domain'
type Page='home'|'santa'|'tree'|'advent'|'capsule'|'games'|'cloud'|'settings'|'awards'
const sections:Page[]=['home','santa','tree','advent','capsule']
const holidayCards:{id:CardName;sub:TextKey;color:string}[]=[
{id:'santa',color:'red',sub:'santaSub'},{id:'tree',color:'green',sub:'treeSub'},{id:'advent',color:'blue',sub:'adventSub'},{id:'capsule',color:'brown',sub:'capsuleSub'},{id:'games',color:'red',sub:'gamesSub'},{id:'awards',color:'blue',sub:'awardsSub'}]
const positions=[[50,26],[40,39],[59,42],[33,54],[65,58],[46,59],[28,72],[72,73],[50,75],[38,78],[61,80],[50,47]]
const labels={uz:{storage:'Saqlash imkonsiz. Oʻzgarishlar vaqtinchalik.',language:'Til',close:'Yopish'},ru:{storage:'Хранилище недоступно. Изменения временные.',language:'Язык',close:'Закрыть'},en:{storage:'Storage unavailable. Changes are temporary.',language:'Language',close:'Close'}}
export default function App(){
 const [state,setState]=useState<State>(loadState)
 const [incomingInvite]=useState(()=>readInvite(window.location.hash))
 const [page,setPage]=useState<Page>(incomingInvite?'cloud':'home')
 const [preferences,setPreferences]=useState<Preferences>(loadPreferences)
 const [preferencesError,setPreferencesError]=useState(false)
 const [clock,setClock]=useState(Date.now)
 const [celebration,setCelebration]=useState(0)
 const [storageError,setStorageError]=useState(false)
 const [message,setMessage]=useState<{title:string;body:string}|null>(null)
 const [error,setError]=useState('')
 const dialog=useRef<HTMLDialogElement>(null)
 const t=(k:TextKey)=>translations[state.lang][k]
 const day=tashkentDay(new Date(clock))
 const seconds=secondsLeft(clock)
 useEffect(()=>{const id=window.setInterval(()=>setClock(Date.now()),1000);return()=>window.clearInterval(id)},[])
 useEffect(()=>{try{localStorage.setItem(STORAGE_KEY,JSON.stringify(state));setStorageError(false)}catch{setStorageError(true)}},[state])
 useEffect(()=>{document.documentElement.lang=state.lang},[state.lang])
 useEffect(()=>{document.documentElement.dataset.motion=preferences.snow?'on':'off'},[preferences.snow])
 useEffect(()=>{if(incomingInvite)history.replaceState(null,'',location.pathname+location.search)},[incomingInvite])
 useEffect(()=>{const media=window.matchMedia('(prefers-color-scheme: light)');const apply=()=>{document.documentElement.dataset.theme=preferences.theme==='system'?(media.matches?'light':'dark'):preferences.theme;document.querySelector('meta[name="theme-color"]')?.setAttribute('content',document.documentElement.dataset.theme==='light'?'#f6f5ed':'#102c28')};apply();media.addEventListener('change',apply);try{localStorage.setItem('yangiyil-preferences',JSON.stringify(preferences));setPreferencesError(false)}catch{setPreferencesError(true)}return()=>media.removeEventListener('change',apply)},[preferences])
 useEffect(()=>{if(message&&!dialog.current?.open)dialog.current?.showModal();if(!message&&dialog.current?.open)dialog.current.close()},[message])
 function navigate(next:Page){setPage(next);setError('');window.scrollTo({top:0,behavior:'auto'})}
 function change(patch:Partial<State>){setState(s=>({...s,...patch}))}
 function submitSanta(e:FormEvent<HTMLFormElement>){e.preventDefault();const f=new FormData(e.currentTarget);const names=String(f.get('names')).split(/\n/).map(n=>n.trim()).filter(Boolean);const name=String(f.get('group')).trim();const budget=Number(f.get('budget'));try{if(!name||name.length>80||!Number.isInteger(budget)||budget<0||budget>1000000000)throw Error();const pairs=draw(names);change({group:{name,budget,names,pairs}});setCelebration(n=>n+1);setError('')}catch{setError(t('invalid'))}}
 function submitWish(e:FormEvent<HTMLFormElement>){e.preventDefault();const form=e.currentTarget;const value=String(new FormData(form).get('wish')).trim();if(value&&value.length<=200){setState(s=>({...s,wishes:[...s.wishes,value]}));form.reset()}}
 function submitCapsule(e:FormEvent<HTMLFormElement>){e.preventDefault();const form=e.currentTarget;const f=new FormData(form);const date=String(f.get('date')),letter=String(f.get('letter')).trim();if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<=tashkentDay()||!letter||letter.length>4000){setError(t('dateError'));return}setState(s=>({...s,capsules:[...s.capsules,{date,letter}]}));setError('');form.reset()}
 function openAdvent(n:number){if(tashkentDay()<adventDate(n))return;setState(s=>s.opened.includes(n)?s:{...s,opened:[...s.opened,n]});setMessage({title:t('challenge')+' · '+n,body:translations[state.lang].tasks[(n-1)%7]})}
 return <><div className={'wrap '+(page==='home'?'home-wrap':'')}><header><button className="brand brand-button" aria-label="YangiYil" onClick={()=>navigate('home')}><BrandMark/><span className="brand-word">Yangi<span>Yil</span></span></button><button className="settings-button" aria-label={t('settings')} onClick={()=>navigate('settings')}><HolidayIcon name="settings"/> <span>{t('settings')}</span></button></header>
 <main key={page}>
 {page==='home'&&<><section className="hero"><div className="snow" hidden={!preferences.snow} aria-hidden="true">{Array.from({length:14},(_,i)=><i key={i} style={{left:(i*37%100)+'%',animationDelay:-(i%9)+'s'}}/>)}</div><div className="hero-greeting"><Mascot name="santa"/><div className="hero-year"><div className="eyebrow">{seconds?t('until'):t('newyear')}</div><div className="year">2027</div></div><Mascot name="snowman"/></div><div className="timer">{[Math.floor(seconds/86400),Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60].map((n,i)=><div className="digit" key={i}><b>{String(n).padStart(2,'0')}</b><small>{t((['days','hours','mins','secs'] as const)[i])}</small></div>)}</div></section><h2>{t('sections')}</h2><div className="tiles holiday-grid">{holidayCards.map(s=><button className={'tile holiday-tile '+s.color} key={s.id} onClick={()=>navigate(s.id)}><HolidayArt name={s.id}/><span className="holiday-tile-caption"><span><strong>{t(s.id)}</strong><small>{t(s.sub)}</small></span><span className="tile-arrow" aria-hidden="true">›</span></span></button>)}</div><button className="panel game-entry" onClick={()=>navigate('cloud')}><span className="holiday-inline"><HolidayIcon name="cloud"/> {t('cloud')}</span><span aria-hidden="true">›</span></button><InstallPanel lang={state.lang}/></>}
 {page==='santa'&&<><SectionIntro name="santa" title={t('santa')} description={t('drawNote')}/><form className="panel stack" onSubmit={submitSanta}><label>{t('group')}<input name="group" maxLength={80} required defaultValue={state.group?.name}/></label><label>{t('budget')}<input type="number" name="budget" min={0} max={1000000000} step={1} defaultValue={state.group?.budget??0} required/></label><label>{t('names')}<textarea name="names" maxLength={4050} required defaultValue={state.group?.names.join('\n')}/></label><button className="primary">{t('draw')}</button></form>{state.group&&<section className="panel"><h2>{t('results')}</h2>{celebration>0&&<GiftReveal key={celebration}/>}{state.group.pairs.map(([a,b])=><div className="listrow" key={a}><div>{a} <small>{t('give')}</small> <b>{b}</b></div></div>)}</section>}</>}
 {page==='tree'&&<><SectionIntro name="tree" title={t('tree')} description={t('treeIntro')}/><section className="panel"><div className="tree"><svg viewBox="0 0 260 280" role="img" aria-label={t('tree')}><path fill="#92704b" d="M116 223h28v39h-28z"/><defs><linearGradient id="fir" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#61946b"/><stop offset=".5" stopColor="#255f47"/><stop offset="1" stopColor="#10382e"/></linearGradient><radialGradient id="glow"><stop stopColor="#ffe9ac" stopOpacity=".25"/><stop offset="1" stopColor="#ffe9ac" stopOpacity="0"/></radialGradient></defs><ellipse cx="130" cy="140" rx="128" ry="140" fill="url(#glow)"/><ellipse cx="130" cy="263" rx="116" ry="12" fill="#e5f0e8" opacity=".18"/><path fill="url(#fir)" stroke="#b9d1b6" strokeOpacity=".2" d="M130 29 61 116h34L39 181h43L12 240h236l-70-59h43l-56-65h34z"/><path d="M65 113q36 4 65-19 29 23 65 19M43 179q51 4 87-21 36 25 87 21M17 238q70 4 113-26 43 30 113 26" fill="none" stroke="#eaf2e5" strokeOpacity=".58" strokeWidth="4" strokeLinecap="round"/><path d="M74 111q50 27 107 0M48 179q75 30 163 0" fill="none" stroke="#e0c47a" strokeWidth="2" strokeDasharray="4 7"/><path fill="#f9d996" d="m130 7 6 13 15 2-11 10 3 15-13-7-13 7 3-15-11-10 15-2z"/></svg>{state.wishes.slice(-12).map((w,i)=><button className="wish" key={i} style={{left:positions[i][0]+'%',top:positions[i][1]+'%'}} aria-label={w} onClick={()=>setMessage({title:t('wish'),body:w})}>✦</button>)}</div><form className="stack" onSubmit={submitWish}><label>{t('wish')}<input name="wish" maxLength={200} required/></label><button className="primary">{t('add')}</button></form></section><section className="panel"><h2>{t('wishes')}</h2>{state.wishes.length?state.wishes.map((w,i)=><div className="listrow" key={i}><div>{w}</div><button onClick={()=>setState(s=>({...s,wishes:s.wishes.filter((_,j)=>j!==i)}))}>{t('remove')}</button></div>):<p>{t('empty')}</p>}</section></>}
 {page==='advent'&&<><SectionIntro name="advent" title={t('advent')} description={t('calendarIntro')}/><section className="panel calendar festive-calendar">{Array.from({length:31},(_,i)=>i+1).map(n=><button key={n} disabled={day<adventDate(n)} className={(state.opened.includes(n)?'opened ':'')+(day===adventDate(n)?'today':'')} aria-label={day<adventDate(n)?n+' '+t('locked'):String(n)} onClick={()=>openAdvent(n)}><span className="calendar-number">{n}</span><span className={'calendar-state '+(state.opened.includes(n)?'done':'')} aria-hidden="true">{state.opened.includes(n)?'✓':day<adventDate(n)?'·':'✧'}</span></button>)}</section><p>{t('done')}: {state.opened.length}/31</p></>}
 {page==='capsule'&&<><SectionIntro name="capsule" title={t('capsule')} description={t('capsuleNote')}/><form className="panel stack" onSubmit={submitCapsule}><label>{t('letter')}<textarea name="letter" maxLength={4000} required/></label><label>{t('openDate')}<input type="date" name="date" min={tashkentDay(new Date(clock+86400000))} defaultValue={day<'2027-12-31'?'2027-12-31':tashkentDay(new Date(clock+86400000))} required/></label><button className="primary">{t('seal')}</button></form><section className="panel">{state.capsules.length?state.capsules.map((c,i)=><div className="listrow" key={i}><div><HolidayIcon name="capsule" className="inline-art"/> {t('sealed')}<br/><small>{t('openOn')}: {c.date}</small></div><button disabled={day<c.date} onClick={()=>{if(tashkentDay()>=c.date)setMessage({title:t('letter'),body:c.letter})}}>{t('read')}</button></div>):<p>{t('empty')}</p>}</section></>}
 {page==='games'&&<Games lang={state.lang}/>}
 {page==='cloud'&&<Cloud lang={state.lang} incomingInvite={incomingInvite}/>} 
 {page==='awards'&&<Awards lang={state.lang} state={state} standalone/>}
 {page==='settings'&&<Settings lang={state.lang} state={state} preferences={preferences} onChange={setPreferences} onLanguage={lang=>change({lang})} onCloud={()=>navigate('cloud')}/>}
 {preferencesError&&<p role="alert" className="error">{labels[state.lang].storage}</p>}
 {error&&<p className="error" role="alert">{error}</p>}
 {page!=='cloud'&&<p className="notice">{t('local')}</p>}{storageError&&<p role="alert" className="error">{labels[state.lang].storage}</p>}
 </main><footer>YangiYil 2027 · 1.4.3</footer></div>
 <nav aria-label={t('sections')}>{sections.map(id=><button key={id} className={page===id?'active':''} aria-current={page===id?'page':undefined} onClick={()=>navigate(id)}><HolidayIcon name={id}/><span className="nav-label">{t(id)}</span></button>)}</nav>
 <dialog ref={dialog} onClose={()=>setMessage(null)}>{page==='advent'&&<GiftReveal name="advent"/>}<h2>{message?.title}</h2><div id="message">{message?.body}</div><div className="dialog-actions"><button onClick={()=>setMessage(null)}>{labels[state.lang].close}</button></div></dialog></>
}

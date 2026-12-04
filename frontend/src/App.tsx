import {useState,useEffect} from 'react'
import Games from './Games'
import Friends from './Friends'
import {friendLaunch} from './friendQuiz'
import {telegram} from './api'
import type {TelegramSession} from './api'
import Cloud from './Cloud'
import AdminPanel from './AdminPanel'
import Settings, {Awards} from './Settings'
import {HolidayArt,HolidayIcon,BrandMark,Mascot} from './HolidayArt'
import type {CardName} from './HolidayArt'
import {loadPreferences} from './preferences'
import type {Preferences} from './preferences'
import {readInvite} from './invite'
import CloudWishTree from './CloudWishTree'
import CloudSanta from './CloudSanta'
import CloudAdvent from './CloudAdvent'
import CloudCapsule from './CloudCapsule'
import type {AdventSnapshot} from './adventModel'
import {api} from './api'
import type {Wish,Group,Capsule} from './api'
import {translations} from './i18n'
import type {TextKey} from './i18n'
import {loadState,STORAGE_KEY,secondsLeft} from './domain'
import type {State} from './domain'
type Page='friends'|'home'|'santa'|'tree'|'advent'|'capsule'|'games'|'cloud'|'settings'|'awards'|'admin'
const sections=['home','santa','tree','advent','capsule'] as const
const holidayCards:{id:CardName;sub:TextKey;color:string}[]=[
{id:'santa',color:'red',sub:'santaSub'},{id:'tree',color:'green',sub:'treeSub'},{id:'advent',color:'blue',sub:'adventSub'},{id:'capsule',color:'brown',sub:'capsuleSub'},{id:'games',color:'red',sub:'gamesSub'},{id:'awards',color:'blue',sub:'awardsSub'}]
const labels={uz:{storage:'Saqlash imkonsiz. Oʻzgarishlar vaqtinchalik.',language:'Til',close:'Yopish'},ru:{storage:'Хранилище недоступно. Изменения временные.',language:'Язык',close:'Закрыть'},en:{storage:'Storage unavailable. Changes are temporary.',language:'Language',close:'Close'}}
export default function App({session}:{session:TelegramSession}){
 const accountStorage=STORAGE_KEY+':'+session.user_id
 const [state,setState]=useState<State>(()=>loadState(accountStorage))
 const [incomingInvite]=useState(()=>{const start=session.start_param||'';return start.startsWith('santa_')?readInvite('#invite='+start.slice(6)):''})
 const [incomingFriend]=useState(()=>friendLaunch('','',session.start_param))
 const [page,setPage]=useState<Page>(incomingFriend?'friends':incomingInvite?'santa':'home')
 const [preferences,setPreferences]=useState<Preferences>(loadPreferences)
 const [preferencesError,setPreferencesError]=useState(false)
 const [clock,setClock]=useState(Date.now)
 const [cloudSantaCount,setCloudSantaCount]=useState(0)
 const [cloudOpened,setCloudOpened]=useState<number[]>([])
 const [cloudWishCount,setCloudWishCount]=useState(0)
 const [cloudCapsuleCount,setCloudCapsuleCount]=useState(0)
 const [storageError,setStorageError]=useState(false)
 const t=(k:TextKey)=>translations[state.lang][k]
 const seconds=secondsLeft(clock)
 useEffect(()=>{if(page!=='home')return;setClock(Date.now());const id=window.setInterval(()=>setClock(Date.now()),1000);return()=>window.clearInterval(id)},[page])
 useEffect(()=>{try{localStorage.setItem(accountStorage,JSON.stringify(state));setStorageError(false)}catch{setStorageError(true)}},[state])
 useEffect(()=>{document.documentElement.lang=state.lang},[state.lang])
 useEffect(()=>{if(page!=='awards')return;let alive=true;api<Wish[]>('/api/wishes',session.access_token).then(w=>{if(alive)setCloudWishCount(w.length)}).catch(()=>{});api<Group[]>('/api/santa/groups',session.access_token).then(g=>{if(alive)setCloudSantaCount(g.length)}).catch(()=>{});api<AdventSnapshot>('/api/advent',session.access_token).then(v=>{if(alive)setCloudOpened(v.opened)}).catch(()=>{});api<Capsule[]>('/api/capsules',session.access_token).then(v=>{if(alive)setCloudCapsuleCount(v.length)}).catch(()=>{});return()=>{alive=false}},[page,session.access_token])
 useEffect(()=>{document.documentElement.dataset.motion=preferences.snow?'on':'off'},[preferences.snow])
 useEffect(()=>{const back=telegram()?.BackButton;if(!back)return;const home=()=>{setPage('home');window.scrollTo({top:0,behavior:'auto'})};try{if(page==='home')back.hide();else back.show();back.onClick(home)}catch{}return()=>{try{back.offClick(home);back.hide()}catch{}}},[page])
 useEffect(()=>{const media=window.matchMedia('(prefers-color-scheme: light)');const apply=()=>{document.documentElement.dataset.theme=preferences.theme==='system'?(media.matches?'light':'dark'):preferences.theme;document.querySelector('meta[name="theme-color"]')?.setAttribute('content',document.documentElement.dataset.theme==='light'?'#f6f5ed':'#102c28')};apply();media.addEventListener('change',apply);try{localStorage.setItem('yangiyil-preferences',JSON.stringify(preferences));setPreferencesError(false)}catch{setPreferencesError(true)}return()=>media.removeEventListener('change',apply)},[preferences])
 function navigate(next:Page){setPage(next);window.scrollTo({top:0,behavior:'auto'})}
 function change(patch:Partial<State>){setState(s=>({...s,...patch}))}
 return <><div className={'wrap app-shell '+(page==='home'?'home-wrap':'')}><header className="app-header"><button className="brand brand-button" aria-label="YangiYil" onClick={()=>navigate('home')}><BrandMark/><span className="brand-word">Yangi<span>Yil</span></span></button>{page!=='settings'&&<button className="settings-button" aria-label={t('settings')} onClick={()=>navigate('settings')}><HolidayIcon name="settings"/> <span>{t('settings')}</span></button>}</header>
 <main key={page} className={'app-page page-'+page}>
 {page==='home'&&<><section className="hero"><div className="snow" hidden={!preferences.snow} aria-hidden="true">{Array.from({length:14},(_,i)=><i key={i} style={{left:(i*37%100)+'%',animationDelay:-(i%9)+'s'}}/>)}</div><div className="hero-greeting"><Mascot name="santa"/><div className="hero-year"><div className="eyebrow">{seconds?t('until'):t('newyear')}</div><div className="year">2027</div></div><Mascot name="snowman"/></div><div className="timer">{[Math.floor(seconds/86400),Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60].map((n,i)=><div className="digit" key={i}><b>{String(n).padStart(2,'0')}</b><small>{t((['days','hours','mins','secs'] as const)[i])}</small></div>)}</div></section><h2 className="home-section-title">{t('sections')}</h2><button className="panel game-entry friends-entry friends-feature" onClick={()=>navigate('friends')}><Mascot name="snowman"/><span><strong>{t('friends')}</strong><small>{t('friendsSub')}</small></span><span className="feature-arrow" aria-hidden="true">›</span></button><div className="tiles holiday-grid">{holidayCards.map(s=><button className={'tile holiday-tile '+s.color} key={s.id} onClick={()=>navigate(s.id)}><HolidayArt name={s.id}/><span className="holiday-tile-caption"><span><strong>{t(s.id)}</strong><small>{t(s.sub)}</small></span><span className="tile-arrow" aria-hidden="true">›</span></span></button>)}</div></>}
 {page==='santa'&&<CloudSanta key={session.user_id+':'+session.access_token} lang={state.lang} session={session} incomingInvite={incomingInvite} legacy={!!state.group} onCount={setCloudSantaCount}/>}
 {page==='tree'&&<CloudWishTree key={session.user_id+':'+session.access_token} lang={state.lang} token={session.access_token} legacy={state.wishes} onCount={setCloudWishCount} onImported={values=>setState(old=>old.wishes.length===values.length&&old.wishes.every((v,i)=>v===values[i])?{...old,wishes:[]}:old)}/>}
 {page==='advent'&&<CloudAdvent key={session.user_id+':'+session.access_token} lang={state.lang} token={session.access_token} legacy={state.opened} onOpened={setCloudOpened} onImported={days=>setState(old=>({...old,opened:old.opened.filter(day=>!days.includes(day))}))}/>}
 {page==='capsule'&&<CloudCapsule key={session.user_id+':'+session.access_token} lang={state.lang} token={session.access_token} legacy={state.capsules} onCount={setCloudCapsuleCount} onImported={values=>setState(old=>old.capsules.length===values.length&&old.capsules.every((v,i)=>v.date===values[i].date&&v.letter===values[i].letter)?{...old,capsules:[]}:old)}/>}
 {page==='games'&&<Games lang={state.lang}/>}
 {page==='friends'&&<Friends lang={state.lang} invite={incomingFriend} session={session}/>}
 {page==='cloud'&&<Cloud lang={state.lang} session={session} onAdmin={()=>navigate('admin')}/>} 
 {page==='admin'&&<AdminPanel key={session.user_id+':'+session.access_token} lang={state.lang} token={session.access_token} onBack={()=>navigate('cloud')}/>}
 {page==='awards'&&<Awards lang={state.lang} state={{...state,capsules:Array.from({length:cloudCapsuleCount},()=>({date:'',letter:''})),opened:cloudOpened,group:cloudSantaCount?{name:'',budget:0,names:[],pairs:[]}:null,wishes:Array.from({length:cloudWishCount},()=> '')}} standalone/>}
 {page==='settings'&&<Settings lang={state.lang} preferences={preferences} onChange={setPreferences} onLanguage={lang=>change({lang})} onCloud={()=>navigate('cloud')}/>}
 
 {(storageError||preferencesError)&&<p role="alert" className="error">{labels[state.lang].storage}</p>}
 </main><footer className="app-footer">YangiYil 2027</footer></div>
 <nav className="app-nav" aria-label={t('sections')}>{sections.map(id=><button key={id} className={page===id?'active':''} aria-current={page===id?'page':undefined} onClick={()=>navigate(id)}><HolidayIcon name={id}/><span className="nav-label">{t(id)}</span></button>)}</nav>
 </>
}

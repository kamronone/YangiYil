import {useState,useEffect,useRef,lazy,Suspense} from 'react'
import ScreenBoundary from './ScreenBoundary'
import {routeLoaders,warmRoute} from './routeLoaders'
import './styles.css'
import './ui-v3.css'
import './ux-v4.css'
import './ui-v5.css'
import './qorcha-v4.css'
import {ScreenLoading} from './ScreenBoundary'
import {friendLaunch} from './friendLaunch'
import {commandPage} from './commandPage'
import {telegram,openGuestFullscreen} from './api'
import type {TelegramSession} from './api'
import {BrandMark} from './HolidayArt'
import {HomeGuide,MoreMenu,NavIcon,uxCopy,primaryTab,backDestination} from './SimpleHome'
import {loadPreferences} from './preferences'
import type {Preferences} from './preferences'
import {readInvite} from './invite'
import {api} from './api'
import {useDailyActivity} from './dailyActivity'
import {translations} from './i18n'
import type {TextKey} from './i18n'
import {loadState,STORAGE_KEY} from './domain'
import type {State} from './domain'
const SharedTrees=lazy(routeLoaders.shared)
const Predictions=lazy(routeLoaders.predictions)
const Postcards=lazy(routeLoaders.cards)
const Games=lazy(routeLoaders.games)
const Friends=lazy(routeLoaders.friends)
const GuestControls=lazy(routeLoaders.guest)
const Cloud=lazy(routeLoaders.cloud)
const AdminPanel=lazy(routeLoaders.admin)
const CloudWishTree=lazy(routeLoaders.tree)
const CloudSanta=lazy(routeLoaders.santa)
const CloudAdvent=lazy(routeLoaders.advent)
const CloudCapsule=lazy(routeLoaders.capsule)
const Settings=lazy(routeLoaders.settings)
const Awards=lazy(routeLoaders.awards)
type Page='shared'|'predictions'|'cards'|'friends'|'home'|'santa'|'tree'|'advent'|'capsule'|'games'|'cloud'|'settings'|'awards'|'admin'|'more'
const sections=['home','tree','friends','more'] as const
const labels={uz:{storage:'Saqlaş imkonsiz. Oʻzgarişlar vaqtinçalik.',language:'Til',close:'Yopiş'},ru:{storage:'Хранилище недоступно. Изменения временные.',language:'Язык',close:'Закрыть'},en:{storage:'Storage unavailable. Changes are temporary.',language:'Language',close:'Close'}}
export default function App({session}:{session:TelegramSession}){
 const accountStorage=STORAGE_KEY+':'+session.user_id
 const [state,setState]=useState<State>(()=>loadState(accountStorage))
 const [incomingInvite,setIncomingInvite]=useState(()=>{const start=session.start_param||'';return start.startsWith('santa_')?readInvite('#invite='+start.slice(6)):''})
 // A public tree UUID may also arrive in the Telegram launch URL. It grants no account privileges.
 const [incomingFriend,setIncomingFriend]=useState(()=>friendLaunch('',window.location.search,session.start_param))
 const [page,setPage]=useState<Page>(incomingFriend?'friends':incomingInvite?'santa':commandPage(session.start_param))
 useDailyActivity(page,session.access_token,session.start_param)
 const [trail,setTrail]=useState<Page[]>([])
 const [preferences,setPreferences]=useState<Preferences>(loadPreferences)
 const [preferencesError,setPreferencesError]=useState(false)
 const [cloudSantaCount,setCloudSantaCount]=useState(0)
 const [cloudOpened,setCloudOpened]=useState<number[]>([])
 const [cloudWishCount,setCloudWishCount]=useState(0)
 const [cloudCapsuleCount,setCloudCapsuleCount]=useState(0)
 const [storageError,setStorageError]=useState(false)
 const t=(k:TextKey)=>translations[state.lang][k]
 const ux=uxCopy[state.lang]
 const backPage=backDestination(page,trail) as Page
 const [nativeBack,setNativeBack]=useState(false)
 const guestOnly=Boolean(incomingFriend&&page==='friends')
 const fullscreenRequested=useRef(false)
 useEffect(()=>{if(guestOnly){if(!fullscreenRequested.current)fullscreenRequested.current=openGuestFullscreen(telegram())}else if(fullscreenRequested.current){fullscreenRequested.current=false;try{telegram()?.exitFullscreen?.()}catch{}}},[guestOnly])
 function clearInvites(){setIncomingFriend('');setIncomingInvite('')}
 function goBack(){clearInvites();setTrail(old=>old.slice(0,-1));setPage(backPage);window.scrollTo({top:0,behavior:'auto'})}
 useEffect(()=>{try{localStorage.setItem(accountStorage,JSON.stringify(state));setStorageError(false)}catch{setStorageError(true)}},[state])
 useEffect(()=>{document.documentElement.lang=state.lang},[state.lang])
 useEffect(()=>{if(page!=='awards')return;let alive=true;api<{wish_count:number;santa_count:number;capsule_count:number;opened:number[]}>('/api/awards/summary',session.access_token).then(v=>{if(alive){setCloudWishCount(v.wish_count);setCloudSantaCount(v.santa_count);setCloudCapsuleCount(v.capsule_count);setCloudOpened(v.opened)}}).catch(()=>{});return()=>{alive=false}},[page,session.access_token])
 useEffect(()=>{document.documentElement.dataset.motion=preferences.snow?'on':'off'},[preferences.snow])
 useEffect(()=>{const back=telegram()?.BackButton;setNativeBack(false);if(!back||page==='home'||guestOnly){try{back?.hide()}catch{}return}const home=goBack;try{back.onClick(home);back.show();setNativeBack(true)}catch{try{back.offClick(home);back.hide()}catch{}}return()=>{try{back.offClick(home);back.hide()}catch{}}},[page,backPage,trail,guestOnly])
 useEffect(()=>{const media=window.matchMedia('(prefers-color-scheme: light)');const apply=()=>{document.documentElement.dataset.theme=preferences.theme==='system'?(media.matches?'light':'dark'):preferences.theme;document.querySelector('meta[name="theme-color"]')?.setAttribute('content',document.documentElement.dataset.theme==='light'?'#f6f5ed':'#102c28')};apply();media.addEventListener('change',apply);try{localStorage.setItem('yangiyil-preferences',JSON.stringify(preferences));setPreferencesError(false)}catch{setPreferencesError(true)}return()=>media.removeEventListener('change',apply)},[preferences])
 function navigate(next:Page){if(next===page)return;warmRoute(next);clearInvites();setTrail(old=>[...old.slice(-7),page]);setPage(next);window.scrollTo({top:0,behavior:'auto'})}
 function selectTab(next:Page){if(next===page&&!incomingFriend&&!incomingInvite){window.scrollTo({top:0,behavior:'auto'});return}warmRoute(next);clearInvites();setTrail([]);setPage(next);window.scrollTo({top:0,behavior:'auto'})}
 function change(patch:Partial<State>){setState(s=>({...s,...patch}))}
 if(guestOnly)return <div className="wrap app-shell guest-shell"><ScreenBoundary lang={state.lang}><Suspense fallback={null}><GuestControls lang={state.lang} onLanguage={lang=>change({lang})}/></Suspense></ScreenBoundary><main className="app-page page-friends guest-page"><ScreenBoundary lang={state.lang}><Suspense fallback={<ScreenLoading lang={state.lang}/>}><Friends key={incomingFriend} lang={state.lang} invite={incomingFriend} session={session} guestOnly onOwnTree={()=>{setIncomingFriend('');window.scrollTo({top:0,behavior:'auto'})}}/></Suspense></ScreenBoundary></main></div>
 return <><div className={'wrap app-shell '+(page==='home'?'home-wrap':'')}><header className="app-header"><button className="brand brand-button" aria-label="Qorça" onClick={()=>selectTab('home')}><BrandMark/><span className="brand-word">Qor<span>ça</span></span></button>{page==='home'?<span className="app-greeting">2027</span>:!nativeBack&&<button className="ux-back" onClick={goBack} aria-label={t('back')}>‹ <span>{t('back')}</span></button>}</header>
 <main key={page} className={'app-page page-'+page}><ScreenBoundary key={page} lang={state.lang} onBack={page==='home'?undefined:goBack}><Suspense fallback={<ScreenLoading lang={state.lang}/>}>
 {page==='home'&&<HomeGuide lang={state.lang} snow={preferences.snow} onNavigate={navigate}/>}
 {page==='more'&&<MoreMenu lang={state.lang} onNavigate={navigate}/>}
 {page==='santa'&&<CloudSanta key={session.user_id+':'+session.access_token} lang={state.lang} session={session} incomingInvite={incomingInvite} legacy={!!state.group} onCount={setCloudSantaCount}/>}
 {page==='tree'&&<CloudWishTree key={session.user_id+':'+session.access_token} lang={state.lang} token={session.access_token} legacy={state.wishes} onCount={setCloudWishCount} onImported={values=>setState(old=>old.wishes.length===values.length&&old.wishes.every((v,i)=>v===values[i])?{...old,wishes:[]}:old)}/>}
 {page==='advent'&&<CloudAdvent key={session.user_id+':'+session.access_token} lang={state.lang} bot={session.bot_username} token={session.access_token} legacy={state.opened} onOpened={setCloudOpened} onImported={days=>setState(old=>({...old,opened:old.opened.filter(day=>!days.includes(day))}))}/>}
 {page==='capsule'&&<CloudCapsule key={session.user_id+':'+session.access_token} lang={state.lang} token={session.access_token} legacy={state.capsules} onCount={setCloudCapsuleCount} onImported={values=>setState(old=>old.capsules.length===values.length&&old.capsules.every((v,i)=>v.date===values[i].date&&v.letter===values[i].letter)?{...old,capsules:[]}:old)}/>}
 {page==='shared'&&<SharedTrees key={session.user_id} lang={state.lang} token={session.access_token} bot={session.bot_username} launch={session.start_param}/>}
 {page==='predictions'&&<Predictions key={session.user_id} lang={state.lang} bot={session.bot_username} userId={session.user_id}/>}
 {page==='cards'&&<Postcards lang={state.lang} bot={session.bot_username}/>}
 {page==='games'&&<Games lang={state.lang} token={session.access_token}/>}
 {page==='friends'&&<Friends key={incomingFriend||'own'} lang={state.lang} invite={incomingFriend} session={session} onOwnTree={()=>{setIncomingFriend('');window.scrollTo({top:0,behavior:'auto'})}}/>}
 {page==='cloud'&&<Cloud lang={state.lang} session={session} onAdmin={()=>navigate('admin')}/>} 
 {page==='admin'&&<AdminPanel key={session.user_id+':'+session.access_token} lang={state.lang} token={session.access_token} onBack={goBack}/>}
 {page==='awards'&&<Awards lang={state.lang} token={session.access_token} state={{...state,capsules:Array.from({length:cloudCapsuleCount},()=>({date:'',letter:''})),opened:cloudOpened,group:cloudSantaCount?{name:'',budget:0,names:[],pairs:[]}:null,wishes:Array.from({length:cloudWishCount},()=> '')}} standalone/>}
 {page==='settings'&&<Settings lang={state.lang} preferences={preferences} onChange={setPreferences} onLanguage={lang=>change({lang})} onCloud={()=>navigate('cloud')}/>}
 
 </Suspense></ScreenBoundary>{(storageError||preferencesError)&&<p role="alert" className="error">{labels[state.lang].storage}</p>}
 </main></div>
 <nav className="app-nav" aria-label={t('sections')}>{sections.map(id=><button key={id} className={primaryTab(page)===id?'active':''} aria-current={primaryTab(page)===id?'page':undefined} onPointerDown={()=>warmRoute(id)} onClick={()=>selectTab(id)}><NavIcon name={id}/><span className="nav-label">{ux.tabs[id]}</span></button>)}</nav>
 </>
}

import {useEffect,useState,lazy,Suspense} from 'react'
import ActivityPrivacy from './ActivityPrivacy'
import ScreenBoundary,{ScreenLoading} from './ScreenBoundary'
import {initialRouteHints,warmRoute} from './routeLoaders'
const loadApp=()=>import('./App')
const App=lazy(loadApp)
import {api,ApiError,miniAppLink,telegram} from './api'
import type {TelegramProfile,TelegramSession} from './api'
const storage='yangiyil-telegram-session-v1'
let pending:{init:string;promise:Promise<TelegramSession>}|null=null
async function establish(init:string):Promise<TelegramSession>{
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(init))),b=>b.toString(16).padStart(2,'0')).join('')
 let saved:{hash:string;session:TelegramSession}|null=null
 try{saved=JSON.parse(sessionStorage.getItem(storage)||'null')}catch{}
 if(saved?.hash===hash&&saved.session?.access_token&&Date.parse(saved.session.expires_at)>Date.now()){
  try{const profile=await api<TelegramProfile>('/api/auth/me',saved.session.access_token,'GET',undefined,false);return {...saved.session,...profile}}catch(e){if(!(e instanceof ApiError)||e.status!==401)throw e}
 }
 const session=await api<TelegramSession>('/api/auth/telegram',undefined,'POST',{init_data:init})
 try{sessionStorage.setItem(storage,JSON.stringify({hash,session}))}catch{}
 return session
}
function login(init:string){if(pending?.init===init)return pending.promise;const promise=establish(init).catch(e=>{pending=null;throw e});pending={init,promise};return promise}
const messages={
 uz:{outside:'YangiYil faqat Telegram içida işlaydi.',loading:'Telegram orqali kirilmoqda…',error:'Kiriş imkoni boʻlmadi. Mini Appʼni qayta oçing.',retry:'Qayta uriniş',configError:'Bot havolasini yuklab boʻlmadi.',open:'Telegramda oçiş'},
 ru:{outside:'YangiYil работает только в Telegram.',loading:'Входим через Telegram…',error:'Не удалось войти. Откройте Mini App заново.',retry:'Повторить',configError:'Не удалось загрузить ссылку на бота.',open:'Открыть в Telegram'},
 en:{outside:'YangiYil is available only inside Telegram.',loading:'Signing in with Telegram…',error:'Unable to sign in. Reopen the Mini App.',retry:'Retry',configError:'Could not load the bot link.',open:'Open in Telegram'}
}
export default function TelegramGate(){
 const lang=navigator.language.startsWith('ru')?'ru':navigator.language.startsWith('en')?'en':'uz',t=messages[lang]
 const init=telegram()?.initData||''
 const [session,setSession]=useState<TelegramSession|null>(null)
 const [failed,setFailed]=useState(false),[retry,setRetry]=useState(0)
 const [bot,setBot]=useState(''),[configFailed,setConfigFailed]=useState(false)
 useEffect(()=>{if(init)return;let live=true;setConfigFailed(false);api<{bot_username:string}>('/api/auth/config').then(v=>{if(live){setBot(v.bot_username);setConfigFailed(!miniAppLink(v.bot_username))}}).catch(()=>{if(live)setConfigFailed(true)});return()=>{live=false}},[init,retry])
 useEffect(()=>{if(!init)return;let live=true;setFailed(false);void loadApp().catch(()=>{});for(const page of initialRouteHints(init,window.location.search))warmRoute(page);login(init).then(s=>{if(live)setSession(s)}).catch(()=>{if(live)setFailed(true)});return()=>{live=false}},[init,retry])
 useEffect(()=>{function expired(){pending=null;try{sessionStorage.removeItem(storage)}catch{}setSession(null);setFailed(true)}window.addEventListener('yangiyil-session-expired',expired);return()=>window.removeEventListener('yangiyil-session-expired',expired)},[])
 if(session&&init)return <ScreenBoundary key={session.user_id} lang={lang}><Suspense fallback={<ScreenLoading lang={lang}/>}><App key={session.user_id} session={session}/></Suspense></ScreenBoundary>
 const url=miniAppLink(bot)
 return <main className="telegram-gate"><img src="/icon-192.png" width={88} height={88} alt=""/><h1>YangiYil 2027</h1><p role="status">{!init?t.outside:failed?t.error:t.loading}</p>{init&&<ActivityPrivacy lang={lang}/> }{!init&&url&&<a className="friends-share" href={url}>{t.open}</a>}{!init&&configFailed&&<p role="alert">{t.configError}</p>}{((init&&failed)||(!init&&configFailed))&&<button onClick={()=>setRetry(r=>r+1)}>{t.retry}</button>}</main>
}

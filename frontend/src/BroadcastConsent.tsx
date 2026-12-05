import {useEffect,useRef,useState} from 'react'
import {api} from './api'
import type {Lang} from './i18n'
type State={enabled:boolean;opted_out:boolean}
const copy={
 ru:{stop:'Остановить сообщения бота',resume:'Возобновить служебные сообщения',confirmStop:'Отключить служебные рассылки YangiYil?',confirmResume:'Разрешить служебные сообщения YangiYil в Telegram?',error:'Не удалось сохранить настройку.'},
 uz:{stop:'Bot xabarlarini toʻxtatiş',resume:'Xizmat xabarlarini tiklaş',confirmStop:'YangiYil xizmat xabarlari oʻçirilsinmi?',confirmResume:'Telegramda YangiYil xizmat xabarlariga ruxsat berilsinmi?',error:'Sozlama saqlanmadi.'},
 en:{stop:'Stop bot messages',resume:'Resume service messages',confirmStop:'Stop YangiYil service announcements?',confirmResume:'Allow YangiYil service messages in Telegram?',error:'Could not save preference.'}
}
export default function BroadcastConsent({lang,token}:{lang:Lang;token:string}){
 const t=copy[lang],[state,setState]=useState<State|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(false),lock=useRef(false),live=useRef(false)
 useEffect(()=>{live.current=true;setState(null);api<State>('/api/broadcast/preferences',token).then(v=>{if(live.current)setState(v)}).catch(()=>{});return()=>{live.current=false}},[token])
 async function change(value:boolean){if(lock.current||!window.confirm(value?t.confirmResume:t.confirmStop))return;lock.current=true;setBusy(true);setError(false);try{const v=await api<State>('/api/broadcast/preferences',token,'PUT',{enabled:value});if(live.current)setState(v)}catch{if(live.current)setError(true)}finally{lock.current=false;if(live.current)setBusy(false)}}
 if(!state||(!state.enabled&&!state.opted_out))return null
 return <><button type="button" className="text-button" disabled={busy} onClick={()=>void change(!state.enabled)}>{state.enabled?t.stop:t.resume}</button>{error&&<small role="alert" className="error">{t.error}</small>}</>
}

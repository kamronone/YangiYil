import {useState} from 'react'
import type {Lang} from './i18n'
import {api} from './api'
import {supported} from './passkeys'
type Key={id:string;created_at:string;last_used_at:string|null}
const copy={
ru:{title:'Безопасность',add:'Добавить Passkey',refresh:'Показать ключи и сессии',revoke:'Завершить другие сессии',remove:'Удалить ключ',active:'Активных сессий',confirm:'Подтвердить удаление?',other:'Завершить все остальные сессии?'},
uz:{title:'Xavfsizlik',add:'Passkey qoʻshish',refresh:'Kalitlar va sessiyalar',revoke:'Boshqa sessiyalarni tugatish',remove:'Kalitni oʻchirish',active:'Faol sessiyalar',confirm:'Oʻchirishni tasdiqlaysizmi?',other:'Boshqa sessiyalarni tugatilsinmi?'},
en:{title:'Security',add:'Add passkey',refresh:'Show keys and sessions',revoke:'Sign out other sessions',remove:'Remove key',active:'Active sessions',confirm:'Confirm removal?',other:'Sign out all other sessions?'}}
export default function SecurityPanel({lang,token,busy,run,register}:{lang:Lang;token:string;busy:boolean;run:(f:()=>Promise<void>)=>Promise<void>;register:()=>Promise<unknown>}){
 const [keys,setKeys]=useState<Key[]>([]),[count,setCount]=useState<number|null>(null)
 const t=copy[lang]
 async function refresh(){const [k,s]=await Promise.all([api<Key[]>('/api/auth/passkeys',token),api<{active:number}>('/api/auth/sessions',token)]);setKeys(k);setCount(s.active)}
 return <details className="panel"><summary>{t.title}</summary><div className="stack mt-3">{supported()&&<button disabled={busy} onClick={()=>void run(async()=>{await register();await refresh()})}>{t.add}</button>}<button disabled={busy} onClick={()=>void run(refresh)}>{t.refresh}</button>{count!==null&&<p>{t.active}: {count}</p>}{keys.map(k=><div className="listrow" key={k.id}><div>Passkey · {new Date(k.created_at).toLocaleDateString(lang)}</div><button disabled={busy} onClick={()=>{if(window.confirm(t.confirm))void run(async()=>{await api('/api/auth/passkeys/'+k.id,token,'DELETE');await refresh()})}}>{t.remove}</button></div>)}<button disabled={busy} onClick={()=>{if(window.confirm(t.other))void run(async()=>{await api('/api/auth/sessions/revoke-others',token,'POST');await refresh()})}}>{t.revoke}</button></div></details>
}

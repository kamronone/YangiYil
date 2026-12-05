import {useState,useEffect} from 'react'
import {api,telegram} from './api'
import type {Lang} from './i18n'
export default function TreeStory({id,link,token,lang}:{id:string;link:string;token:string;lang:Lang}){
 const t={ru:{prepare:'Подготовить Stories',open:'Открыть редактор Stories',error:'Stories недоступны. Обновите Telegram или отправьте обычную открытку.'},uz:{prepare:'Stories tayyorlaş',open:'Stories muharririni oçiş',error:'Stories mavjud emas. Telegramni yangilang yoki tabriknoma yuboring.'},en:{prepare:'Prepare story',open:'Open story editor',error:'Stories unavailable. Update Telegram or share a regular card.'}}[lang]
 const [url,setUrl]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(false)
 useEffect(()=>{setUrl('');setError(false)},[id,token,lang])
 const tg=telegram()
 if(!tg?.shareToStory||tg.isVersionAtLeast?.('7.8')===false)return null
 async function prepare(){if(busy)return;setBusy(true);setError(false);try{const r=await api<{url:string}>('/api/share/friends/'+id+'/story',token,'POST',{lang});const parsed=new URL(r.url);if(parsed.origin!=='https://yangiyil-preview.vercel.app'||!parsed.pathname.endsWith('/photo'))throw Error('Invalid card');setUrl(r.url)}catch{setError(true)}finally{setBusy(false)}}
 function open(){try{tg?.shareToStory?.(url,{text:link});setUrl('')}catch{setError(true);setUrl('')}}
 return <><button type="button" disabled={busy} onClick={()=>url?open():void prepare()}>{url?t.open:t.prepare}</button>{error&&<small role="alert">{t.error}</small>}</>
}

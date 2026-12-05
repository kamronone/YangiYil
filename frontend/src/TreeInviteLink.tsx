import {useRef,useState,useEffect} from 'react'
import type {Lang} from './i18n'
import {telegram} from './api'
import {friendCardText,friendTelegramShare} from './friendPresentation'
const copy={
 ru:{link:'Ссылка на ёлку',copy:'Копировать ссылку',copied:'Ссылка скопирована',manual:'Выделите и скопируйте ссылку вручную',send:'Отправить ссылку'},
 uz:{link:'Arça havolasi',copy:'Havolani nusxalaş',copied:'Havola nusxalandi',manual:'Havolani qoʻlda nusxalang',send:'Havolani yuboriş'},
 en:{link:'Tree link',copy:'Copy link',copied:'Link copied',manual:'Select and copy the link manually',send:'Share link'}
}
export default function TreeInviteLink({lang,link,owner}:{lang:Lang;link:string;owner:string}){
 const t=copy[lang],input=useRef<HTMLInputElement>(null)
 const [status,setStatus]=useState<'idle'|'copied'|'manual'>('idle')
 useEffect(()=>{setStatus('idle')},[link])
 async function copyLink(){
  try{if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable');await navigator.clipboard.writeText(link);setStatus('copied')}
  catch{input.current?.focus();input.current?.select();input.current?.setSelectionRange(0,link.length);setStatus('manual')}
 }
 const url=friendTelegramShare(link,friendCardText(lang,owner).share)
 return <div className="tree-invite-link">
  <label><span>{t.link}</span><input ref={input} type="url" readOnly value={link} onFocus={e=>e.target.select()}/></label>
  <div className="tree-invite-actions"><button type="button" onClick={()=>void copyLink()}>{status==='copied'?t.copied:t.copy}</button><a href={url} target="_blank" rel="noopener noreferrer" onClick={e=>{const tg=telegram();if(tg?.openTelegramLink){try{tg.openTelegramLink(url);e.preventDefault()}catch{/* Normal link remains available. */}}}}>{t.send}</a></div>
  {status==='manual'&&<small role="status">{t.manual}</small>}{status==='copied'&&<span className="tree-invite-announcement" role="status">{t.copied}</span>}
 </div>
}

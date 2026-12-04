import {useState,useEffect,useRef} from 'react'
import type {Lang} from './i18n'
import {friendCardText,friendTelegramShare} from './friendPresentation'
import {telegram} from './api'
const copy={
 ru:{create:'Создать открытку',save:'Сохранить PNG',share:'Отправить открытку',close:'Закрыть',headline:'Кто знает меня лучше всех?',count:'Друзей прошли тест',fail:'Не удалось создать или отправить открытку.',local:'Тренировочный режим'},
 uz:{create:'Otkritka yaratish',save:'PNG saqlash',share:'Otkritkani yuborish',close:'Yopish',headline:'Meni kim yaxshiroq biladi?',count:'Testdan oʻtgan doʻstlar',fail:'Otkritkani yaratish yoki yuborish imkoni boʻlmadi.',local:'Mashq rejimi'},
 en:{create:'Create invitation card',save:'Save PNG',share:'Share card',close:'Close',headline:'Who knows me best?',count:'Friends took the quiz',fail:'Could not create or share the card.',local:'Practice mode'}
}
function dataUrl(blob:Blob){return new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>typeof reader.result==='string'?resolve(reader.result):reject(Error('PNG failed'));reader.onerror=()=>reject(Error('PNG failed'));reader.readAsDataURL(blob)})}
function image(src:string){return new Promise<HTMLImageElement>((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=src})}
function fitted(ctx:CanvasRenderingContext2D,text:string,y:number,max:number,size:number,color:string){
 ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='700 '+size+'px system-ui,sans-serif'
 while(ctx.measureText(text).width>max&&size>20){size--;ctx.font='700 '+size+'px system-ui,sans-serif'}
 ctx.fillText(text,540,y,max)
}
export default function FriendCard({lang,nickname,count,link,score,owner}:{lang:Lang;nickname:string;count:number;link:string;score?:number;owner?:string}){
 const t=copy[lang],text=friendCardText(lang,owner??nickname,score)
 const resultMode=score!==undefined
 const action={ru:{create:'Создать открытку результата',send:'Отправить ссылку в Telegram'},uz:{create:'Natija tabriknomasini yaratish',send:'Havolani Telegram orqali yuborish'},en:{create:'Create result card',send:'Send link in Telegram'}}[lang]
 const [card,setCard]=useState<{url:string;file:File}|null>(null)
 const [busy,setBusy]=useState(false),[error,setError]=useState('')
 const generation=useRef(0)
 useEffect(()=>{generation.current++;setCard(null);setBusy(false);setError('');return()=>{generation.current++}},[nickname,count,lang,link,score,owner])
 async function create(){
  const id=++generation.current;setBusy(true);setError('')
  try{
   const [tree,brand]=await Promise.all([image('/wish-tree.webp'),image('/icon-192.png')])
   const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1440
   const c=canvas.getContext('2d');if(!c)throw Error('Canvas unavailable')
   const bg=c.createRadialGradient(540,650,80,540,650,850);bg.addColorStop(0,'#315846');bg.addColorStop(1,'#0b211d');c.fillStyle=bg;c.fillRect(0,0,1080,1440)
   c.strokeStyle='#c7a466';c.lineWidth=3;c.strokeRect(28,28,1024,1384)
   for(let i=0;i<76;i++){c.fillStyle='rgba(255,248,221,'+(0.15+(i%5)*0.12)+')';c.beginPath();c.arc(48+(i*137)%984,48+(i*193)%1344,1+i%4,0,Math.PI*2);c.fill()}
   c.drawImage(brand,486,66,108,108)
   fitted(c,'YangiYil 2027',212,940,44,'#f9d996')
   fitted(c,nickname,310,920,68,'#fff8e7')
   fitted(c,text.headline,385,940,42,'#f9d996')
   const scale=Math.min(900/tree.width,820/tree.height);const w=tree.width*scale,h=tree.height*scale;c.drawImage(tree,(1080-w)/2,435+(820-h)/2,w,h)
   fitted(c,resultMode?text.detail:t.count+' · '+count,1310,940,38,'#fff8e7')
   if(!link)fitted(c,t.local,1365,940,24,'#b5cbbf')
   const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(v=>v?resolve(v):reject(Error('PNG failed')),'image/png'))
   const url=await dataUrl(blob)
   if(generation.current!==id)return
   setCard({url,file:new File([blob],resultMode?'yangiyil-result.png':'yangiyil-friends.png',{type:'image/png'})})
  }catch{if(generation.current===id)setError(t.fail)}finally{if(generation.current===id)setBusy(false)}
 }
 async function share(){
  if(!card)return
  try{const data={files:[card.file],text:link?text.share+'\n'+link:t.local};if(navigator.canShare?.(data)&&navigator.share)await navigator.share(data);else setError(t.fail)}
  catch(e){if(!(e instanceof DOMException&&e.name==='AbortError'))setError(t.fail)}
 }
 return <div className="friend-card-tool stack">{!card?<button type="button" disabled={busy} onClick={()=>void create()}>{resultMode?action.create:t.create}</button>:<><img className="friend-card-preview" src={card.url} alt={nickname+' · YangiYil 2027'}/><div className="friend-card-actions"><a className="friends-share" href={card.url} download={card.file.name}>{t.save}</a>{navigator.canShare?.({files:[card.file]})&&<button type="button" onClick={()=>void share()}>{t.share}</button>}{link&&<a className="friend-card-link" href={friendTelegramShare(link,text.share)} target="_blank" rel="noopener noreferrer" onClick={e=>{const tg=telegram();if(tg?.openTelegramLink){e.preventDefault();tg.openTelegramLink(friendTelegramShare(link,text.share))}}}>{action.send}</a>}<button type="button" onClick={()=>setCard(null)}>{t.close}</button></div></>}{error&&<p role="alert" className="error">{error}</p>}</div>
}

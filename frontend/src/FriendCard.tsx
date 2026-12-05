import {useState,useEffect,useRef} from 'react'
import type {Lang} from './i18n'
import {friendCardText,friendTelegramShare,resultCardDecorations} from './friendPresentation'
import {themeTreeSrc} from './themeArt'
import type {TreeTheme} from './friendThemes'
import {quizBaubleCell} from './quizDecorations'
import {telegram} from './api'
import StoryAction from './StoryAction'
const copy={
 ru:{create:'Создать открытку',save:'Сохранить PNG',share:'Отправить открытку',close:'Закрыть',headline:'Кто знает меня лучше всех?',count:'Друзей прошли тест',fail:'Не удалось создать или отправить открытку.',local:'Тренировочный режим'},
 uz:{create:'Otkritka yaratiş',save:'PNG saqlaş',share:'Otkritkani yuboriş',close:'Yopiş',headline:'Meni kim yaxşiroq biladi?',count:'Testdan oʻtgan doʻstlar',fail:'Otkritkani yaratiş yoki yuboriş imkoni boʻlmadi.',local:'Maşq rejimi'},
 en:{create:'Create invitation card',save:'Save PNG',share:'Share card',close:'Close',headline:'Who knows me best?',count:'Friends took the quiz',fail:'Could not create or share the card.',local:'Practice mode'}
}
function dataUrl(blob:Blob){return new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>typeof reader.result==='string'?resolve(reader.result):reject(Error('PNG failed'));reader.onerror=()=>reject(Error('PNG failed'));reader.readAsDataURL(blob)})}
function image(src:string){return new Promise<HTMLImageElement>((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=src})}
function fitted(ctx:CanvasRenderingContext2D,text:string,y:number,max:number,size:number,color:string){
 ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='700 '+size+'px system-ui,sans-serif'
 while(ctx.measureText(text).width>max&&size>20){size--;ctx.font='700 '+size+'px system-ui,sans-serif'}
 ctx.fillText(text,540,y,max)
}
export default function FriendCard({lang,nickname,count,link,score,owner,theme='classic',onShareInvitation,sharingInvitation=false}:{lang:Lang;nickname:string;count:number;link:string;score?:number;owner?:string;theme?:TreeTheme;onShareInvitation?:()=>void;sharingInvitation?:boolean}){
 const t=copy[lang],text=friendCardText(lang,owner??nickname,score)
 const resultMode=score!==undefined
 const nativeLabel={ru:'Отправить открытку в Telegram',uz:'Tabriknomani Telegram orqali yuboriş',en:'Send card in Telegram'}[lang]
 const preparing={ru:'Готовим открытку…',uz:'Tabriknoma tayyorlanmoqda…',en:'Preparing card…'}[lang]
 const action={ru:{create:'Создать открытку результата',send:'Отправить ссылку в Telegram'},uz:{create:'Natija tabriknomasini yaratiş',send:'Havolani Telegram orqali yuboriş'},en:{create:'Create result card',send:'Send link in Telegram'}}[lang]
 const [card,setCard]=useState<{url:string;file:File}|null>(null)
 const [busy,setBusy]=useState(false),[error,setError]=useState('')
 const generation=useRef(0)
 useEffect(()=>{generation.current++;setCard(null);setBusy(false);setError('');return()=>{generation.current++}},[nickname,count,lang,link,score,owner,theme])
 async function create(){
  const id=++generation.current;setBusy(true);setError('')
  try{
   const [tree,brand,baubles]=await Promise.all([image(themeTreeSrc(theme)),image('/icon-192.png'),resultMode?image('/quiz-premium/winter-row-3.webp'):Promise.resolve(null)])
   const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1440
   const c=canvas.getContext('2d');if(!c)throw Error('Canvas unavailable')
   const bg=c.createRadialGradient(540,650,80,540,650,850);bg.addColorStop(0,'#244767');bg.addColorStop(1,'#08172b');c.fillStyle=bg;c.fillRect(0,0,1080,1440)
   c.strokeStyle='#c7a466';c.lineWidth=3;c.beginPath();c.roundRect(28,28,1024,1384,42);c.stroke()
   for(let i=0;i<76;i++){c.fillStyle='rgba(255,248,221,'+(0.15+(i%5)*0.12)+')';c.beginPath();c.arc(48+(i*137)%984,48+(i*193)%1344,1+i%4,0,Math.PI*2);c.fill()}
   c.drawImage(brand,486,66,108,108)
   fitted(c,'YangiYil 2027',212,940,44,'#f9d996')
   fitted(c,nickname,310,920,68,'#fff8e7')
   fitted(c,text.headline,385,940,48,'#f9d996')
   const treeTop=resultMode?510:435,treeHeight=resultMode?730:820;const scale=Math.min(900/tree.width,treeHeight/tree.height);const w=tree.width*scale,h=tree.height*scale;const x=(1080-w)/2,y=treeTop+(treeHeight-h)/2;c.drawImage(tree,x,y,w,h)
   const slots=[[.50,.24],[.41,.36],[.59,.36],[.34,.49],[.50,.49],[.66,.49],[.27,.64],[.42,.64],[.58,.64],[.73,.64]]
   const colors=['#f6c35d','#e56a75','#55bca3','#87c7ff']
   if(resultMode&&baubles){
    const model=resultCardDecorations(score,theme)
    const px=(v:{x:number;y:number})=>x+v.x*w/100,py=(v:{x:number;y:number})=>y+v.y*h/100
    c.save();c.lineCap='round';c.strokeStyle='#ffe3a0';c.lineWidth=4;c.shadowColor='#ffca64';c.shadowBlur=9
    for(const segment of model.segments){
     c.beginPath();c.moveTo(px(segment.from),py(segment.from));c.quadraticCurveTo(px(segment.control),py(segment.control),px(segment.to),py(segment.to));c.stroke()
    }
    c.restore()
    const cell=baubles.width/4,size=w*.125
    model.ornaments.forEach((p,i)=>{c.drawImage(baubles,cell*quizBaubleCell(i,theme),0,cell,baubles.height,px(p)-size/2,py(p),size,size)})
    if(model.star){
     const cx=px(model.apex),cy=py(model.apex)-w*.046,r=w*.071
     c.save();c.shadowColor='#ffcf67';c.shadowBlur=18;c.beginPath()
     for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?r*.43:r;const sx=cx+Math.cos(a)*rr,sy=cy+Math.sin(a)*rr;i===0?c.moveTo(sx,sy):c.lineTo(sx,sy)}
     c.closePath();const gold=c.createLinearGradient(cx-r,cy-r,cx+r,cy+r);gold.addColorStop(0,'#fff8d3');gold.addColorStop(.5,'#efb63c');gold.addColorStop(1,'#ba7917');c.fillStyle=gold;c.fill();c.strokeStyle='#fff0b8';c.lineWidth=2;c.stroke();c.restore()
    }
   }else slots.slice(0,Math.min(10,Math.max(0,count))).forEach(([sx,sy],i)=>{const px=x+sx*w,py=y+sy*h;c.strokeStyle='#f5d58b';c.lineWidth=3;c.beginPath();c.moveTo(px,py-32);c.lineTo(px,py-20);c.stroke();c.fillStyle=colors[i%4];c.beginPath();c.arc(px,py,20,0,Math.PI*2);c.fill();c.stroke();c.fillStyle='#fff7df';c.beginPath();c.arc(px-7,py-7,4,0,Math.PI*2);c.fill()})
   fitted(c,text.detail,1290,940,36,'#fff8e7')
   if(!resultMode)fitted(c,t.count+' · '+count,1350,940,28,'#c8dded')
   if(!link)fitted(c,t.local,1390,940,20,'#b5cbbf')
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
 return <div className="friend-card-tool stack">{resultMode&&link&&<StoryAction lang={lang} theme={theme} score={score} caption={text.headline} link={link}/>} {!card?<button type="button" disabled={busy} onClick={()=>void create()}>{resultMode?action.create:t.create}</button>:<><img className="friend-card-preview" src={card.url} alt={nickname+' · YangiYil 2027'}/><div className="friend-card-actions"><a className="friends-share" href={card.url} download={card.file.name}>{t.save}</a>{onShareInvitation?<button className="primary" type="button" disabled={sharingInvitation} onClick={onShareInvitation}>{sharingInvitation?preparing:nativeLabel}</button>:navigator.canShare?.({files:[card.file]})&&<button type="button" onClick={()=>void share()}>{t.share}</button>}{!onShareInvitation&&link&&<a className="friend-card-link" href={friendTelegramShare(link,text.share)} target="_blank" rel="noopener noreferrer" onClick={e=>{const tg=telegram();if(tg?.openTelegramLink){e.preventDefault();tg.openTelegramLink(friendTelegramShare(link,text.share))}}}>{action.send}</a>}<button type="button" onClick={()=>setCard(null)}>{t.close}</button></div></>}{error&&<p role="alert" className="error">{error}</p>}</div>
}

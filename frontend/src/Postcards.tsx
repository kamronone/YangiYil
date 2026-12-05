import {useEffect,useRef,useState} from 'react'
import type {Lang} from './i18n'
import {telegram} from './api'
import {postcardThemes,postcardText,postcardShareUrl,postcardLink} from './postcardModel'
import './postcards.css'
import StoryAction from './StoryAction'
const copy={
 uz:{title:'Tabriknoma yaratiş',intro:'Dizayn tanlang va yaqinlaringizga bayram tilagini yuboring.',to:'Kimga (ixtiyoriy)',from:'Kimdan (ixtiyoriy)',message:'Tabrik matni',greeting:'Yangi 2027-yil muborak!',preset:'Yangi yil sizga baxt, soğlik va omad olib kelsin!',themes:['Arça','Qiş keçasi','Bayram'],send:'Rasmni yuboriş',save:'PNG saqlaş',text:'Matnni Telegramda yuboriş',fail:'Rasmni yuborib boʻlmadi. PNG saqlab koʻring.',preview:'Tabriknoma namunasi',loading:'Rasm tayyorlanmoqda…'},
 ru:{title:'Создать открытку',intro:'Выберите оформление и отправьте близким новогоднее поздравление.',to:'Кому (необязательно)',from:'От кого (необязательно)',message:'Поздравление',greeting:'С Новым 2027 годом!',preset:'Пусть Новый год принесёт счастье, здоровье и удачу!',themes:['Ёлка','Зимняя ночь','Праздник'],send:'Отправить картинку',save:'Сохранить PNG',text:'Отправить текст в Telegram',fail:'Не удалось отправить картинку. Попробуйте сохранить PNG.',preview:'Предпросмотр открытки',loading:'Готовим картинку…'},
 en:{title:'Create a greeting card',intro:'Choose a design and send a holiday greeting to someone you love.',to:'To (optional)',from:'From (optional)',message:'Greeting',greeting:'Happy New Year 2027!',preset:'May the new year bring you happiness, health and good luck!',themes:['Forest','Winter night','Celebration'],send:'Share image',save:'Save PNG',text:'Send text in Telegram',fail:'Could not share the image. Try saving the PNG.',preview:'Card preview',loading:'Preparing image…'}
}
function wrap(ctx:CanvasRenderingContext2D,text:string,width:number){
 const lines:string[]=[];let line=''
 for(const ch of Array.from(text)){if(line&&ctx.measureText(line+ch).width>width){lines.push(line.trim());line=''}line+=ch}
 if(line.trim())lines.push(line.trim())
 return lines
}
export default function Postcards({lang,bot}:{lang:Lang;bot:string}){
 const t=copy[lang]
 const [theme,setTheme]=useState(0),[to,setTo]=useState(''),[from,setFrom]=useState(''),[message,setMessage]=useState('')
 const [art,setArt]=useState<HTMLImageElement|null>(null),[ready,setReady]=useState(false)
 const [card,setCard]=useState<{url:string;file:File}|null>(null),[error,setError]=useState('')
 const canvas=useRef<HTMLCanvasElement>(null)
 const selected=postcardThemes[theme]??postcardThemes[0]
 const recipient=postcardText(to,40),sender=postcardText(from,40),greeting=postcardText(message,180)||t.preset
 useEffect(()=>{const img=new Image();let active=true;img.onload=()=>{if(active){setArt(img);setReady(true)}};img.onerror=()=>{if(active)setReady(true)};img.src='/wish-tree.webp';return()=>{active=false}},[])
 useEffect(()=>{
  if(!ready||!canvas.current)return
  const c=canvas.current.getContext('2d');if(!c)return
  let active=true;let url='';setCard(null);setError('')
  const bg=c.createLinearGradient(0,0,1080,1440);bg.addColorStop(0,selected.top);bg.addColorStop(1,selected.bottom);c.fillStyle=bg;c.fillRect(0,0,1080,1440)
  c.strokeStyle=selected.accent;c.lineWidth=3;c.strokeRect(36,36,1008,1368)
  for(let i=0;i<100;i++){c.fillStyle='rgba(255,255,255,'+(0.12+i%5*.09)+')';c.beginPath();c.arc(50+i*137%980,50+i*197%1340,2+i%4,0,Math.PI*2);c.fill()}
  c.textAlign='center';c.textBaseline='middle'
  const fit=(value:string,y:number,size:number,color:string)=>{c.fillStyle=color;c.font='700 '+size+'px system-ui,sans-serif';while(c.measureText(value).width>900&&size>20){size--;c.font='700 '+size+'px system-ui,sans-serif'}c.fillText(value,540,y,900)}
  fit('2027',158,112,selected.accent);fit(t.greeting,280,58,'#fff9ee');if(recipient)fit(recipient,365,42,selected.accent)
  if(art){const scale=Math.min(650/art.width,460/art.height),w=art.width*scale,h=art.height*scale;c.drawImage(art,(1080-w)/2,395+(460-h)/2,w,h)}else{fit('✦',565,170,selected.accent);fit('2027',745,96,'#fff9ee')}
  c.fillStyle='#fff9ee';let size=48,lines:string[]=[]
  do{c.font=size+'px system-ui,sans-serif';lines=wrap(c,greeting,880);if(lines.length<=5||size<=26)break;size-=2}while(true)
  const start=1050-(lines.length-1)*size*.65;lines.forEach((line,i)=>c.fillText(line,540,start+i*size*1.3,880))
  if(sender)fit(sender,1280,36,selected.accent)
  fit('YangiYil 2027',1350,29,selected.accent)
  // Paint the preview immediately, but encode only after the user stops typing.
  const timer=window.setTimeout(()=>{if(active)canvas.current?.toBlob(blob=>{if(!active||!blob)return;url=URL.createObjectURL(blob);setCard({url,file:new File([blob],'yangiyil-2027.png',{type:'image/png'})})},'image/png')},250)
  return()=>{active=false;window.clearTimeout(timer);if(url)URL.revokeObjectURL(url)}
 },[ready,art,selected,recipient,sender,greeting,t.greeting])
 const text=[recipient,t.greeting,greeting,sender].filter(Boolean).join('\n')
 const canShare=Boolean(card&&typeof navigator.share==='function'&&typeof navigator.canShare==='function'&&navigator.canShare({files:[card.file]}))
 async function share(){if(!card)return;try{await navigator.share({files:[card.file],text:text+'\n'+postcardLink(bot)})}catch(e){if(!(e instanceof DOMException&&e.name==='AbortError'))setError(t.fail)}}
 return <section className="panel stack yy-postcards"><div className="ux-page-heading"><h1 className="ux-page-title">{t.title}</h1><p>{t.intro}</p></div><div className="yy-postcard-themes">{postcardThemes.map((v,i)=><button type="button" key={v.id} aria-pressed={theme===i} onClick={()=>setTheme(i)}><span style={{background:v.top}}/>{t.themes[i]}</button>)}</div><canvas ref={canvas} width={1080} height={1440} className="yy-postcard-preview" role="img" aria-label={t.preview}/><label>{t.to}<input value={to} maxLength={80} onChange={e=>setTo(e.target.value)}/></label><label>{t.message}<textarea rows={3} maxLength={360} value={message} placeholder={t.preset} onChange={e=>setMessage(e.target.value)}/></label><label>{t.from}<input value={from} maxLength={80} onChange={e=>setFrom(e.target.value)}/></label><StoryAction lang={lang} theme={theme===1?"newyear":theme===2?"gifts":"classic"} caption={text} link={postcardLink(bot)}/>{canShare&&<button type="button" className="primary" onClick={()=>void share()}>{t.send}</button>}{card?<a className="friends-share" href={card.url} download={card.file.name}>{t.save}</a>:<small role="status">{t.loading}</small>}<a className="friends-share" href={postcardShareUrl(bot,text)} target="_blank" rel="noopener noreferrer" onClick={e=>{const tg=telegram();if(tg?.openTelegramLink){e.preventDefault();tg.openTelegramLink(postcardShareUrl(bot,text))}}}>{t.text}</a>{error&&<p role="alert" className="error">{error}</p>}</section>
}

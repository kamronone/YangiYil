import { timingSafeEqual, createHmac } from 'node:crypto'
const bot='YangiYil202Bot'
const commands={
 start:['YangiYil 2027! Doʻstlaringiz bilan bayramni kutib oling.','home'],
 archa:['Tilaklar arçasini bezaş','tree'],
 dostlar:['Doʻstlar arçasi','friends'],
 santa:['Maxfiy Qorbobo','santa'],
 advent:['Kunlik topşiriqlar','advent'],
 kapsula:['Vaqt kapsulasi','capsule'],
 oyinlar:['Yangi yil oʻyinlari','games'],
 tabrik:['Tabriknoma yaratiş','cards'],
 card:['Tabriknoma yaratiş','cards'],
 bashorat:['2027-yil başorati','predictions'],
 help:['Yordam','home']
}
const quickCommands=[["🎄 Tilaklar arçasi","🎄 Ёлка желаний","tree"],["🧩 Doʻstlik testi","🧩 Тест для друзей","friends"],["🎁 Qurʼa taşlaş","🎁 Жеребьёвка","santa"],["📅 Kunlik sovğalar","📅 Ежедневные задания","advent"],["💌 Tabriknoma yaratiş","💌 Создать открытку","cards"]]
export function reply(update){
 const m=update?.message
 if(m?.chat?.type!=='private'||!Number.isSafeInteger(m.chat.id)||typeof m.text!=='string')return {ok:true}
 const [cmd,arg]=m.text.trim().split(/\s+/,2)
 const match=/^\/([a-z0-9_]+)(?:@([a-z0-9_]+))?$/i.exec(cmd)
 if(!match||match[2]&&match[2].toLowerCase()!==bot.toLowerCase()||!Object.hasOwn(commands,match[1]))return {ok:true}
 const [label,page]=commands[match[1]]
 let param=page==='home'?'':'page_'+page
 if(match[1]==='start'&&/^friends_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(arg||''))param=arg
 const url='https://t.me/'+bot+'?startapp'+(param?'='+param:'')
 const text=match[1]==='help'?'YangiYil buyruqlari:\n'+Object.entries(commands).map(([k,v])=>'/'+k+' - '+v[0]).join('\n'):label
 const ru=typeof m.from?.language_code==='string'&&m.from.language_code.split('-')[0]==='ru'
 const rows=[[{text:ru?'🎄 Открыть приложение':'🎄 Ilovani oçiş',url,style:'success'}]]
 if(match[1]==='start'&&!arg){
  const quick=quickCommands.map(([uz,rus,target])=>({text:ru?rus:uz,url:'https://t.me/'+bot+'?startapp=page_'+target}))
  rows.push(quick.slice(0,2),quick.slice(2,4),quick.slice(4))
 }
 return {method:'sendMessage',chat_id:m.chat.id,text,reply_markup:{inline_keyboard:rows}}
}
export async function gameCallback(query,fetcher=fetch){
 const id=query?.id
 if(typeof id!=='string'||!id)return {ok:true}
 const ack={method:'answerCallbackQuery',callback_query_id:id}
 const secret=process.env.YANGIYIL_CHAT_RELAY_SECRET||''
 if(secret.length<32)return {...ack,text:'Game temporarily unavailable',show_alert:true}
 try{
  const stamp=String(Math.floor(Date.now()/1000)),body=JSON.stringify(query)
  const signature=createHmac('sha256',secret).update(stamp+'.'+body).digest('hex')
  const r=await fetcher('https://yangiyil-preview.vercel.app/api/bot/chat-game-callback',{method:'POST',headers:{'content-type':'application/json','x-yy-time':stamp,'x-yy-signature':signature},body,signal:AbortSignal.timeout(7000),redirect:'error'})
  if(r.ok&&(await r.json()).ok===true)return ack
 }catch{}
 return {...ack,text:'Game temporarily unavailable',show_alert:true}
}
export default function handler(req,res){
 res.setHeader('Cache-Control','no-store')
 if(req.method!=='POST')return res.status(405).json({detail:'Method not allowed'})
 const secret=process.env.TELEGRAM_GATEWAY_SECRET||'', header=req.headers['x-telegram-bot-api-secret-token']
 if(!/^[a-f0-9]{64}$/.test(secret)||typeof header!=='string')return res.status(403).json({detail:'Forbidden'})
 const a=Buffer.from(secret),b=Buffer.from(header)
 if(a.length!==b.length||!timingSafeEqual(a,b))return res.status(403).json({detail:'Forbidden'})
 let data=req.body
 try{if(typeof data==='string')data=JSON.parse(data);if(!data||typeof data!=='object'||Array.isArray(data))return res.status(400).json({detail:'Invalid update'});if(Buffer.byteLength(JSON.stringify(data))>65536)return res.status(413).json({detail:'Too large'})}catch{return res.status(400).json({detail:'Invalid update'})}
 if(typeof data.callback_query?.data==='string'&&data.callback_query.data.startsWith('yyg:'))return gameCallback(data.callback_query).then(result=>res.status(200).json(result))
 return res.status(200).json(reply(data))
}

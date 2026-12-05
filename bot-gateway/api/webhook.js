import { timingSafeEqual } from 'node:crypto'
const bot='YangiYil202Bot'
const commands={
 start:['YangiYil 2027! Doʻstlaringiz bilan bayramni kutib oling.','home'],
 archa:['Tilaklar arçasini bezaş','tree'],
 dostlar:['Doʻstlar arçasi','friends'],
 santa:['Maxfiy Qorbobo','santa'],
 advent:['Kunlik topşiriqlar','advent'],
 kapsula:['Vaqt kapsulasi','capsule'],
 oyinlar:['Yangi yil oʻyinlari','games'],
 help:['Yordam','home']
}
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
 return {method:'sendMessage',chat_id:m.chat.id,text,reply_markup:{inline_keyboard:[[{text:'🎄 Ilovani oçiş',url,style:'success'}]]}}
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
 return res.status(200).json(reply(data))
}

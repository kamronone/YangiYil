import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
// Explicit one-off bot profile setup; never invoked by the normal build.
const expected='YangiYil202Bot'
const name='❄️ Qorça 2027'
const uz={short:'🎄 Arça bezang, tilak bildiring va doʻstlaringiz bilan Yangi yilni kutib oling! 🎁',description:'🎄 Qorça 2027\n\nYangi yil sehrini doʻstlaringiz bilan his qiling!\n\n🎄 Şaxsiy arçangizni bezang\n🤝 Doʻstlaringizni taklif qiling\n🎅 Maxfiy Santa oʻynang\n💌 Kelajakka maktub yozing\n🎁 Har kuni yangi topşiriqlarni bajaring\n✨ Tilaklaringizni saqlang\n\n2027-yilni birgalikda kutib olaylik!',start:'Qorçaʼni işga tuşiriş'}
const profiles={'':uz,uz,ru:{short:'🎄 Украшайте ёлку, загадывайте желания и встречайте Новый год с друзьями! 🎁',description:'🎄 Qorça 2027\n\nСоздайте новогоднее настроение вместе с друзьями!\n\n🎄 Украшайте свою ёлку\n🤝 Приглашайте друзей\n🎅 Играйте в Тайного Санту\n💌 Пишите письма в будущее\n🎁 Выполняйте ежедневные задания\n✨ Сохраняйте желания\n\nВстретим 2027 год вместе!',start:'Открыть Qorça'},en:uz}
const commands=[{"command":"start","uz":"Qorçaʼni işga tuşiriş","ru":"Открыть Qorça"},{"command":"archa","uz":"🎄 Tilaklar arçasi","ru":"🎄 Ёлка желаний"},{"command":"dostlar","uz":"🧩 Doʻstlik testi","ru":"🧩 Тест для друзей"},{"command":"santa","uz":"🎁 Qurʼa taşlaş","ru":"🎁 Жеребьёвка"},{"command":"advent","uz":"📅 Kunlik sovğalar","ru":"📅 Ежедневные задания"},{"command":"tabrik","uz":"💌 Tabriknoma yaratiş","ru":"💌 Создать открытку"}]
async function main(){
 if(process.argv[2]!=='--apply'||process.env.VERCEL_ENV!=='preview')throw new Error('Explicit Preview invocation required')
 const avatar=process.argv.includes('--avatar')
 if(avatar&&process.argv.includes('--commands-only'))throw new Error('Choose full profile or commands only')
 const jpeg=avatar?execFileSync('python3',[fileURLToPath(new URL('./qorcha_avatar.py',import.meta.url))],{maxBuffer:1048576,env:{PATH:process.env.PATH??'/usr/bin:/bin'}}):null
 if(jpeg&&(jpeg.length<3||jpeg[0]!==255||jpeg[1]!==216||jpeg[2]!==255))throw new Error('Invalid avatar JPEG')
 const token=process.env.TELEGRAM_BOT_TOKEN
 if(!token||process.env.TELEGRAM_BOT_USERNAME?.replace(/^@/,'').toLowerCase()!==expected.toLowerCase())throw new Error('Bot configuration mismatch')
 async function call(method,payload={}){
  let res,body
  try{res=await fetch('https://api.telegram.org/bot'+token+'/'+method,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),redirect:'error',signal:AbortSignal.timeout(8000)});body=await res.json()}catch{throw new Error(method+' network failure')}
  if(!res.ok||body.ok!==true)throw new Error(method+' failed; HTTP '+res.status)
  return body.result
 }
 const me=await call('getMe')
 if(!me.is_bot||me.username?.toLowerCase()!==expected.toLowerCase())throw new Error('Unexpected bot identity')
 console.log('Verified bot @'+me.username)
 if(process.argv.includes('--commands-only')){
  const info=await call('getWebhookInfo')
  console.log('BOT_WEBHOOK_CONFIGURED '+Boolean(info.url))
  for(const language_code of Object.keys(profiles)){
   const desired=commands.map(c=>({command:c.command,description:language_code==='ru'?c.ru:c.uz}))
   await call('setMyCommands',{language_code,commands:desired})
   const actual=await call('getMyCommands',{language_code})
   if(JSON.stringify(actual.map(c=>({command:c.command,description:c.description})))!==JSON.stringify(desired))throw new Error('Command verification mismatch')
   console.log('COMMANDS_VERIFIED '+(language_code||'default')+' '+actual.length)
  }
  console.log('BOT_COMMANDS_VERIFIED '+commands.length+'/'+commands.length+' in four language settings; menu URL and webhook unchanged')
  return
 }
 for(const [language_code,p] of Object.entries(profiles)){
  const args={language_code}
  const cmd=commands.map(c=>({command:c.command,description:language_code==='ru'?c.ru:c.uz}))
  for(const [set,get,key,value] of [['setMyName','getMyName','name',name],['setMyShortDescription','getMyShortDescription','short_description',p.short],['setMyDescription','getMyDescription','description',p.description],['setMyCommands','getMyCommands','commands',cmd]]){
   await call(set,{...args,[key]:value})
   const result=await call(get,args),actual=key==='commands'?result:result[key]
   if(JSON.stringify(actual)!==JSON.stringify(value))throw new Error(get+' verification mismatch')
   console.log('VERIFIED '+set+' '+(language_code||'default'))
  }
 }
 if(jpeg){
  const form=new FormData()
  form.set('photo',JSON.stringify({type:'static',photo:'attach://avatar'}))
  form.set('avatar',new Blob([jpeg],{type:'image/jpeg'}),'qorcha.jpg')
  let response,body
  try{response=await fetch('https://api.telegram.org/bot'+token+'/setMyProfilePhoto',{method:'POST',body:form,redirect:'error',signal:AbortSignal.timeout(15000)});body=await response.json()}catch{throw new Error('setMyProfilePhoto network failure')}
  if(!response.ok||body.ok!==true||body.result!==true)throw new Error('setMyProfilePhoto failed; HTTP '+response.status)
  // Read back the bot's current photo through getUserProfilePhotos.
  const photos=await call('getUserProfilePhotos',{user_id:me.id,limit:1})
  const sizes=photos.photos?.[0]
  if(!Array.isArray(sizes)||!sizes.some(p=>typeof p.file_unique_id==='string'))throw new Error('Avatar readback unavailable')
  console.log('BOT_AVATAR_PRESENT '+sizes.length)
 }
 console.log('BOT_PROFILE_VERIFIED 16/16; menu URL and webhook unchanged')
}
main().catch(e=>{console.error('BOT_PROFILE_FAILED '+e.message);process.exitCode=1})

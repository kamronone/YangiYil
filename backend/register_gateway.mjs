// Explicit one-off operation using the existing Preview bot token.
const expected='YangiYil202Bot'
const url='https://yangiyil-telegram-gateway.vercel.app/api/webhook'
async function main(){
 if(process.argv[2]!=='--apply'||process.env.VERCEL_ENV!=='preview')throw Error('Explicit Preview invocation required')
 const token=process.env.TELEGRAM_BOT_TOKEN,secret=process.env.TELEGRAM_GATEWAY_SECRET
 if(!token||process.env.TELEGRAM_BOT_USERNAME?.replace(/^@/,'').toLowerCase()!==expected.toLowerCase()||!/^[a-f0-9]{64}$/.test(secret||''))throw Error('Bot configuration incomplete')
 async function tg(method,payload={}){
  let r,b
  try{r=await fetch('https://api.telegram.org/bot'+token+'/'+method,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload),redirect:'error',signal:AbortSignal.timeout(8000)});b=await r.json()}catch{throw Error(method+' network failure')}
  if(!r.ok||b.ok!==true)throw Error(method+' failed HTTP '+r.status)
  return b.result
 }
 const me=await tg('getMe')
 if(!me.is_bot||me.username?.toLowerCase()!==expected.toLowerCase())throw Error('Unexpected bot identity')
 const before=await tg('getWebhookInfo')
 if(before.url&&before.url!==url)throw Error('Different webhook already registered; migration requires approval')
 async function probe(auth){
  let r,b
  try{r=await fetch(url,{method:'POST',headers:{'content-type':'application/json',...(auth?{'X-Telegram-Bot-Api-Secret-Token':secret}:{})},body:'{}',redirect:'error',signal:AbortSignal.timeout(8000)});b=await r.json()}catch{throw Error('Gateway probe failed')}
  if(auth?r.status!==200||b.ok!==true:r.status!==403||b.detail!=='Forbidden')throw Error('Gateway probe unexpected HTTP '+r.status)
  console.log('GATEWAY_PROBE '+(auth?'authenticated':'unsigned')+' '+r.status)
 }
 await probe(false);await probe(true)
 await tg('setWebhook',{url,secret_token:secret,allowed_updates:[...new Set([...(before.allowed_updates||[]),'message','callback_query'])],drop_pending_updates:false,max_connections:10})
 const after=await tg('getWebhookInfo')
 if(after.url!==url||!after.allowed_updates?.includes('message')||!after.allowed_updates?.includes('callback_query'))throw Error('Webhook readback mismatch')
 console.log('WEBHOOK_VERIFIED @'+me.username+' pending='+after.pending_update_count)
 console.log('WEBHOOK_MODE private commands and chat game callbacks')
 const menu=await tg('getChatMenuButton')
 let host=''
 try{if(menu.web_app?.url)host=new URL(menu.web_app.url).hostname}catch{}
 console.log('MENU_UNCHANGED type='+menu.type+(host?' host='+host:''))
}
main().catch(e=>{console.error('WEBHOOK_SETUP_STOPPED '+e.message);process.exitCode=1})

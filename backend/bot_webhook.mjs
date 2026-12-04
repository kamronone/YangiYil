// Explicit registration only, never invoked by normal builds.
const expected='YangiYil202Bot'
async function main(){
 if(process.argv[2]!=='--apply'||process.env.VERCEL_ENV!=='preview')throw Error('Explicit Preview invocation required')
 const token=process.env.TELEGRAM_BOT_TOKEN, secret=process.env.TELEGRAM_WEBHOOK_SECRET
 const host=process.argv[3]||''
 if(!token||process.env.TELEGRAM_BOT_USERNAME?.replace(/^@/,'').toLowerCase()!==expected.toLowerCase()||!/^[A-Za-z0-9_-]{32,256}$/.test(secret||''))throw Error('Bot configuration incomplete')
 if(!/^yangiyil-preview-[a-z0-9]+-kamronones-projects\.vercel\.app$/.test(host))throw Error('Expected exact Preview deployment hostname')
 const url='https://'+host+'/api/bot/webhook'
 async function tg(method,payload={}){
  let response,data
  try{response=await fetch('https://api.telegram.org/bot'+token+'/'+method,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload),redirect:'error',signal:AbortSignal.timeout(8000)});data=await response.json()}catch{throw Error(method+' network failure')}
  if(!response.ok||data.ok!==true)throw Error(method+' failed; HTTP '+response.status)
  return data.result
 }
 const me=await tg('getMe')
 if(!me.is_bot||me.username?.toLowerCase()!==expected.toLowerCase())throw Error('Unexpected bot identity')
 const before=await tg('getWebhookInfo')
 if(before.url&&before.url!==url)throw Error('Existing different webhook; explicit migration required')
 // An empty update never creates messages or writes to the DB.
 async function probe(authenticated){
  let r
  try{r=await fetch(url,{method:'POST',headers:{'content-type':'application/json',...(authenticated?{'X-Telegram-Bot-Api-Secret-Token':secret}:{})},body:'{}',redirect:'manual',signal:AbortSignal.timeout(8000)})}catch{throw Error('Preview webhook unreachable')}
  if(r.headers.get('content-type')?.includes('application/json')){
   let body
   try{body=await r.json()}catch{}
   if(authenticated&&r.status===200&&body?.ok===true)return
   if(!authenticated&&r.status===403&&body?.detail==='Forbidden')return
  }
  throw Error('Webhook probe failed; HTTP '+r.status+'; no Telegram registration performed')
 }
 await probe(false);await probe(true)
 await tg('setWebhook',{url,secret_token:secret,allowed_updates:['message','inline_query'],drop_pending_updates:false,max_connections:10})
 const after=await tg('getWebhookInfo')
 if(after.url!==url)throw Error('Webhook readback mismatch')
 console.log('WEBHOOK_VERIFIED @'+me.username+'; pending updates '+after.pending_update_count)
}
main().catch(e=>{console.error('WEBHOOK_SETUP_STOPPED '+e.message);process.exitCode=1})

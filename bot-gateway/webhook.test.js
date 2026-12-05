import test from 'node:test'
import assert from 'node:assert/strict'
import handler,{reply,gameCallback} from './api/webhook.js'
function m(text,type='private'){return {message:{chat:{id:1,type},text}}}
test('all commands use expected target',()=>{for(const [cmd,page] of Object.entries({archa:'tree',dostlar:'friends',santa:'santa',advent:'advent',kapsula:'capsule',oyinlar:'games',tabrik:'cards',card:'cards',bashorat:'predictions'}))assert.equal(reply(m('/'+cmd)).reply_markup.inline_keyboard[0][0].url,'https://t.me/YangiYil202Bot?startapp=page_'+page)})
test('private commands only',()=>{for(const x of [m('/start','group'),m('/start@OtherBot'),m('/unknown'),m('/__proto__'),{}])assert.deepEqual(reply(x),{ok:true})})
test('invite and help',()=>{assert.match(reply(m('/start friends_12345678-1234-1234-1234-123456789abc')).reply_markup.inline_keyboard[0][0].url,/friends_12345678/);assert.match(reply(m('/help')).text,/\/archa/);assert.equal(reply(m('/start page_admin')).reply_markup.inline_keyboard[0][0].url,'https://t.me/YangiYil202Bot?startapp')})
test('authentication',()=>{process.env.TELEGRAM_GATEWAY_SECRET='a'.repeat(64);function invoke(method,header,body){let status,result;const res={setHeader(){},status(n){status=n;return this},json(v){result=v}};handler({method,headers:{'x-telegram-bot-api-secret-token':header},body},res);return {status,result}}assert.equal(invoke('POST','wrong',{}).status,403);assert.equal(invoke('GET','a'.repeat(64),{}).status,405);assert.deepEqual(invoke('POST','a'.repeat(64),{}),{status:200,result:{ok:true}});assert.equal(invoke('POST','a'.repeat(64),m('/archa')).result.method,'sendMessage');delete process.env.TELEGRAM_GATEWAY_SECRET})

test('game callback forwards signed payload and acknowledges only after edit',async()=>{
 process.env.YANGIYIL_CHAT_RELAY_SECRET='test-only-'.repeat(8)
 try{
  const q={id:'cb',data:'yyg:tree:uz:0:0:add'}
  let calls=0
  const result=await gameCallback(q,async(url,options)=>{
   calls++
   assert.equal(url,'https://yangiyil-preview.vercel.app/api/bot/chat-game-callback')
   assert.equal(options.method,'POST')
   assert.equal(options.body,JSON.stringify(q))
   assert.match(options.headers['x-yy-signature'],/^[a-f0-9]{64}$/)
   return {ok:true,json:async()=>({ok:true})}
  })
  assert.equal(calls,1)
  assert.deepEqual(result,{method:'answerCallbackQuery',callback_query_id:'cb'})
  const failed=await gameCallback(q,async()=>{throw Error('network')})
  assert.equal(failed.show_alert,true)
 }finally{delete process.env.YANGIYIL_CHAT_RELAY_SECRET}
})

test('start quick buttons open five existing sections and preserve invitation flow',()=>{
 const rows=reply(m('/start')).reply_markup.inline_keyboard
 assert.deepEqual(rows.map(row=>row.length),[1,2,2,1])
 assert.deepEqual(rows.slice(1).flat().map(b=>b.url.split('page_')[1]),['tree','friends','santa','advent','cards'])
 assert.equal(reply(m('/start friends_12345678-1234-1234-1234-123456789abc')).reply_markup.inline_keyboard.length,1)
})

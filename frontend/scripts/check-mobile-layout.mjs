// Exercise the actual production build on localhost with synthetic Telegram/API fixtures.
// No external network, live bot tokens, real accounts or production DB are used.
import {createServer} from 'node:http'
import {spawn,execFileSync} from 'node:child_process'
import {readFile,mkdtemp,rm,writeFile,mkdir} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {join,resolve,extname,sep} from 'node:path'
import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'
const dist=resolve(new URL('../dist/',import.meta.url).pathname)
const root=await mkdtemp(join(tmpdir(),'qorcha-layout-'))
const uid='00000000-0000-4000-8000-000000000001'
const tid='00000000-0000-4000-8000-000000000002'
const rid='00000000-0000-4000-8000-000000000003'
const localScript="const q=new URLSearchParams(location.search);localStorage.setItem('yangiyil-v01:"+uid+"',JSON.stringify({lang:q.get('lang')||'uz',wishes:[],opened:[],capsules:[],group:null}));localStorage.setItem('yangiyil-preferences',JSON.stringify({theme:q.get('theme')||'dark',snow:false}));window.Telegram={WebApp:{initData:'synthetic-local-only:'+q.get('case')+':'+q.get('lang')+':'+q.get('theme'),ready(){},expand(){},BackButton:{show(){},hide(){},onClick(){},offClick(){}}}};"
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.wav':'audio/wav'}
let fixtureStart=''
const unexpected=[]
const server=createServer(async(req,res)=>{
 try{
 const path=new URL(req.url,'http://localhost').pathname
 const json=(value,status=200)=>{res.writeHead(status,{'content-type':'application/json'});res.end(JSON.stringify(value))}
 if(path==='/ci-telegram.js'){res.writeHead(200,{'content-type':'text/javascript'});res.end(localScript);return}
 if(path==='/api/auth/telegram')return json({user_id:uid,display_name:'CI fixture',bot_username:'YangiYil202Bot',access_token:'fixture-only',expires_at:'2099-01-01T00:00:00Z',start_param:fixtureStart})
 if(path==='/api/auth/me')return json({user_id:uid,display_name:'CI fixture',bot_username:'YangiYil202Bot',start_param:fixtureStart})
 if(path==='/api/activity/visit'){res.writeHead(204);res.end();return}
 if(path==='/api/wishes'&&req.method==='GET')return json([{id:rid,body:'CI test wish'},{id:tid,body:'Second test wish'}])
 if(path==='/api/advent')return json({today:'2026-12-05',opened:[1,2,3]})
 if(path==='/api/santa/groups'||path==='/api/friends/shared'||path==='/api/friends/shared-ranking')return json([])
 if(path==='/api/friends/me')return json(null)
 if(path==='/api/friends/trees/'+tid)return json({id:tid,nickname:'CI Friend',results:[{id:rid,nickname:'CI fixture',score:10,attempt_scores:[10]}],is_owner:false,my_score:10,my_attempt_scores:[10],my_can_retry:false,theme:'classic',my_rank:1,my_result_id:rid})
 if(path==='/api/friends/trees/'+tid+'/greetings')return json({owner:false,sent:false,items:[]})
 if(path.startsWith('/api/')){unexpected.push(path);return json({detail:'Unconfigured local fixture'},404)}
 const file=resolve(dist,'.'+(path==='/'?'/index.html':path))
 if(!file.startsWith(dist+sep)){res.writeHead(403);res.end();return}
 let data=await readFile(file)
 if(path==='/')data=Buffer.from(data.toString().replace(/https:\/\/telegram\.org\/js\/telegram-web-app\.js/g,'/ci-telegram.js'))
 res.writeHead(200,{'content-type':types[extname(file)]||'application/octet-stream'});res.end(data)
 }catch{res.writeHead(404);res.end()}
})
const delay=ms=>new Promise(r=>setTimeout(r,ms))
let chrome,ws
try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const base='http://127.0.0.1:'+server.address().port
 const binary=process.env.CHROME_BIN||['google-chrome','chromium','chromium-browser'].map(x=>{try{return execFileSync('which',[x],{encoding:'utf8'}).trim()}catch{return ''}}).find(Boolean)
 assert(binary,'Chrome/Chromium is required for mobile layout checks')
 chrome=spawn(binary,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--disable-component-update','--no-first-run','--remote-debugging-port=0','--user-data-dir='+root,'about:blank'],{stdio:'ignore'})
 for(let i=0;i<100&&!existsSync(join(root,'DevToolsActivePort'));i++)await delay(100)
 const port=(await readFile(join(root,'DevToolsActivePort'),'utf8')).split('\n')[0]
 const pages=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()
 const page=pages.find(p=>p.type==='page')
 assert(page,'Chrome page missing')
 ws=new WebSocket(page.webSocketDebuggerUrl)
 await new Promise((res,rej)=>{ws.addEventListener('open',res,{once:true});ws.addEventListener('error',rej,{once:true})})
 let sequence=0
 const pending=new Map()
 const exceptions=[]
 ws.addEventListener('message',e=>{
  const msg=JSON.parse(e.data)
  if(msg.method==='Runtime.exceptionThrown')exceptions.push(msg.params.exceptionDetails.text)
  if(msg.id&&pending.has(msg.id)){const item=pending.get(msg.id);pending.delete(msg.id);clearTimeout(item.timer);msg.error?item.reject(Error(msg.error.message)):item.resolve(msg.result)}
 })
 const cdp=(method,params={})=>new Promise((resolve,reject)=>{
  const id=++sequence,timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout '+method))},15000)
  pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}))
 })
 const evaluate=async expression=>{
  const out=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})
  if(out.exceptionDetails)throw Error(out.exceptionDetails.text)
  return out.result.value
 }
 const waitFor=async expression=>{
  for(let i=0;i<100;i++){try{if(await evaluate(expression))return}catch{}await delay(100)}
  const diagnostic=await evaluate('({url:location.pathname,title:document.title,text:document.body.innerText.slice(0,500)})').catch(()=>null)
  throw Error('Screen did not settle: '+expression+' '+JSON.stringify(diagnostic))
 }
 await cdp('Page.enable');await cdp('Runtime.enable');await cdp('Network.enable')
 // Block external HTTPS requests. All fixture requests are served by localhost.
 await cdp('Network.setBlockedURLs',{urls:['https://*']})
 await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
 const outdir=resolve(process.env.QORCHA_SCREENSHOT_DIR||join(tmpdir(),'qorcha-layout-screenshots'))
 await mkdir(outdir,{recursive:true})
 async function open(width,lang,theme,route,selector){
  fixtureStart=route
  await cdp('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:true})
  await cdp('Page.navigate',{url:base+'/?lang='+lang+'&theme='+theme+'&case='+encodeURIComponent(route)})
  await waitFor('!!document.querySelector('+JSON.stringify(selector)+')')
  await waitFor('Array.from(document.images).every(i=>i.complete)')
  await delay(400)
  const m=await evaluate('({viewport:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,missing:Array.from(document.images).filter(i=>i.complete&&!i.naturalWidth).map(i=>i.getAttribute("src")),title:document.title})')
  assert(m.scroll<=m.viewport+1,'Horizontal overflow: '+JSON.stringify({width,lang,route,...m}))
  assert.deepEqual(m.missing,[],'Broken rendered images')
  assert.equal(m.title,'Qorça 2027')
  const capture=await cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:false})
  await writeFile(join(outdir,[width,lang,theme,route||'home'].join('-')+'.png'),Buffer.from(capture.data,'base64'))
  console.log('QORCHA_LAYOUT_OK '+JSON.stringify({width,lang,theme,route:route||'home',viewport:m.viewport,scroll:m.scroll}))
 }
 for(const [width,lang,theme] of [[320,'uz','dark'],[390,'ru','dark'],[430,'en','light']]){
  await open(width,lang,theme,'','.yy-home-actions')
  const actions=await evaluate('Array.from(document.querySelectorAll(".yy-home-action")).map(e=>{const r=e.getBoundingClientRect();return {w:r.width,h:r.height,left:r.left,top:r.top}})')
  assert.equal(actions.length,4)
  const appearance=await evaluate('Array.from(document.querySelectorAll(".yy-home-action")).map(e=>{const s=getComputedStyle(e);return {bg:s.backgroundImage,align:s.alignItems,text:s.textAlign,ink:getComputedStyle(e.querySelector("strong")).color}})')
  assert(appearance.every(x=>x.bg.includes("rgb(255, 249, 233)")&&x.align==="center"&&x.text==="center"&&x.ink==="rgb(23, 56, 43)"),'Home cards must keep cream surface and readable centered labels in both themes: '+JSON.stringify(appearance))
  assert(actions.every(x=>x.w>=44&&x.h>=44),'Touch targets too small')
  assert(Math.abs(actions[0].top-actions[1].top)<=1&&Math.abs(actions[2].top-actions[3].top)<=1,'Cards must form two rows')
  assert(Math.abs(actions[0].w-actions[1].w)<=1,'Uneven card widths')
  await evaluate('document.querySelector("[data-action=cards]").click()')
  await waitFor('!!document.querySelector(".yy-postcard-preview")')
  await waitFor('!!document.querySelector("a[download]")')
  const canvas=await evaluate('({w:document.querySelector("canvas").width,h:document.querySelector("canvas").height})')
  assert.deepEqual(canvas,{w:1080,h:1440})
 }
 await open(390,'uz','dark','page_tree','.wish-tree-scene .wish')
 await open(390,'uz','dark','page_cards','.yy-postcard-preview')
 await open(390,'uz','dark','page_advent','.festive-calendar .opened')
 assert.equal(await evaluate('document.querySelectorAll(".festive-calendar button").length'),31)
 await open(390,'uz','dark','page_santa','.page-santa .panel')
 await open(390,'uz','dark','page_shared','.yy-shared')
 await open(390,'uz','dark','friends_'+tid,'.qorcha-score-medal')
 assert.equal(await evaluate('document.querySelector(".qorcha-score-medal>strong").textContent'),'10/10')
 assert.deepEqual(exceptions,[],'Unhandled browser exceptions')
 console.log('QORCHA_MOBILE_SMOKE_OK screenshots='+outdir)
 if(unexpected.length)console.log('Additional fixture endpoints: '+[...new Set(unexpected)].join(', '))
}finally{
 if(ws)ws.close()
 if(chrome){chrome.kill();await new Promise(r=>{if(chrome.exitCode!==null)return r();chrome.once('exit',r);setTimeout(r,2000).unref()})}
 server.closeAllConnections();await new Promise(r=>server.close(r))
 // Chromium subprocesses may briefly retain files after the parent exits.
 await rm(root,{recursive:true,force:true,maxRetries:8,retryDelay:200})
}

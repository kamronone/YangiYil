export class ApiError extends Error {
 constructor(public status:number){super('API '+status)}
}
// Share only in-flight identical reads, never completed responses or writes.
// A mutation invalidates matching account reads so a subsequent refresh is fresh.
const pendingReads=new Map<string,{token:string|undefined;promise:Promise<unknown>}>()
export async function api<T>(path:string,token?:string,method='GET',body?:unknown,notifyExpired=true):Promise<T>{
 if(!path.startsWith('/api/'))throw new Error('Invalid API path')
 // Telemetry is independent of domain mutations and must not invalidate screen reads.
 if(path==='/api/activity/visit'&&method==='POST')return request<T>(path,token,method,body,notifyExpired)
 if(method!=='GET'||body!==undefined){
  for(const [key,entry] of pendingReads)if(entry.token===token)pendingReads.delete(key)
  try{return await request<T>(path,token,method,body,notifyExpired)}finally{for(const [key,entry] of pendingReads)if(entry.token===token)pendingReads.delete(key)}
 }
 const key=JSON.stringify([path,token??null,notifyExpired])
 const existing=pendingReads.get(key)
 if(existing)return existing.promise as Promise<T>
 const promise=request<T>(path,token,method,body,notifyExpired)
 const entry={token,promise}
 pendingReads.set(key,entry)
 try{return await promise}finally{if(pendingReads.get(key)===entry)pendingReads.delete(key)}
}
async function request<T>(path:string,token:string|undefined,method:string,body:unknown,notifyExpired:boolean):Promise<T>{
 if(!path.startsWith('/api/'))throw new Error('Invalid API path')
 const controller=new AbortController()
 const timeout=setTimeout(()=>controller.abort(),15000)
 try{
 const response=await fetch(path,{method,signal:controller.signal,cache:'no-store',credentials:'omit',redirect:'error',headers:{Accept:'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(body!==undefined?{'Content-Type':'application/json'}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})})
 if(!response.ok){if(notifyExpired&&token&&response.status===401)window.dispatchEvent(new Event('yangiyil-session-expired'));throw new ApiError(response.status)}
 if(response.status===204)return undefined as T
 if(!response.headers.get('content-type')?.includes('application/json'))throw new ApiError(503)
 return await response.json() as T
 }finally{clearTimeout(timeout)}
}
export type Wish={id:string;body:string}
export type Capsule={id:string;open_on:string;can_open:boolean}
export type Group={id:string;name:string;budget:number;drawn_at:string|null;is_owner:boolean;member_count:number;wishlist?:string}
export type Session={access_token:string;expires_at:string}
export type TelegramWebApp={initData:string;initDataUnsafe?:{start_param?:string;user?:{is_premium?:boolean}};ready:()=>void;expand?:()=>void;requestFullscreen?:()=>void;exitFullscreen?:()=>void;isFullscreen?:boolean;BackButton?:{show:()=>void;hide:()=>void;onClick:(fn:()=>void)=>void;offClick:(fn:()=>void)=>void};openTelegramLink?:(url:string)=>void;shareMessage?:(id:string,callback?:(sent:boolean)=>void)=>void;shareToStory?:(url:string,params?:{text?:string;widget_link?:{url:string;name?:string}})=>void;setEmojiStatus?:(id:string,params?:{duration?:number},callback?:(set:boolean)=>void)=>void;onEvent?:(event:string,handler:(data?:{error?:string})=>void)=>void;offEvent?:(event:string,handler:(data?:{error?:string})=>void)=>void;isVersionAtLeast?:(version:string)=>boolean;switchInlineQuery?:(query:string,choose_chat_types?:string[])=>void}
export function telegram():TelegramWebApp|undefined{
 return (window as Window&{Telegram?:{WebApp?:TelegramWebApp}}).Telegram?.WebApp
}

export function openGuestFullscreen(tg:TelegramWebApp|undefined):boolean{
 if(!tg?.initData)return false
 try{tg.expand?.()}catch{}
 if(tg.isFullscreen)return false
 try{
  if(tg.requestFullscreen&&tg.isVersionAtLeast?.('8.0')!==false){tg.requestFullscreen();return true}
 }catch{}
 return false
}

export type TelegramProfile={user_id:string;display_name:string;bot_username:string}
export type TelegramSession=Session&TelegramProfile&{start_param?:string}
export function miniAppLink(bot:string,start=''):string{
 if(!/^[A-Za-z0-9_]{2,29}bot$/i.test(bot)||bot.length>32)return ''
 if(start&&!/^[A-Za-z0-9_-]{1,512}$/.test(start))return ''
 return 'https://t.me/'+bot+'?startapp'+(start?'='+start:'')
}

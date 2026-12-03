export class ApiError extends Error {
 constructor(public status:number){super('API '+status)}
}
export async function api<T>(path:string,token?:string,method='GET',body?:unknown):Promise<T>{
 if(!path.startsWith('/api/'))throw new Error('Invalid API path')
 const controller=new AbortController()
 const timeout=setTimeout(()=>controller.abort(),15000)
 try{
 const response=await fetch(path,{method,signal:controller.signal,cache:'no-store',credentials:'omit',redirect:'error',headers:{Accept:'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(body!==undefined?{'Content-Type':'application/json'}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})})
 if(!response.ok)throw new ApiError(response.status)
 if(response.status===204)return undefined as T
 if(!response.headers.get('content-type')?.includes('application/json'))throw new ApiError(503)
 return await response.json() as T
 }finally{clearTimeout(timeout)}
}
export type Wish={id:string;body:string}
export type Capsule={id:string;open_on:string;can_open:boolean}
export type Group={id:string;name:string;budget:number;drawn_at:string|null;is_owner:boolean;member_count:number}
export type Session={access_token:string;expires_at:string}
export type TelegramWebApp={initData:string;initDataUnsafe?:{start_param?:string};ready:()=>void;expand?:()=>void;openTelegramLink?:(url:string)=>void;switchInlineQuery?:(query:string,choose_chat_types?:string[])=>void}
export function telegram():TelegramWebApp|undefined{
 return (window as Window&{Telegram?:{WebApp?:TelegramWebApp}}).Telegram?.WebApp
}

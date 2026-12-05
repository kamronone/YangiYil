import {useEffect,useRef} from 'react'
import {api} from './api'
export const trackedSections=['home','tree','friends','cards','santa','advent','capsule','games','predictions','shared','awards','more','settings','cloud'] as const
export function launchSource(start?:string){
 if(!start)return 'direct'
 if(/^friends_[0-9a-f-]{36}$/i.test(start))return 'friend_invite'
 if(/^shared_[0-9a-f-]{36}$/i.test(start))return 'shared_invite'
 if(/^santa_[A-Za-z0-9_-]{32,128}$/.test(start))return 'santa_invite'
 if(start.startsWith('page_')&&trackedSections.some(v=>'page_'+v===start))return 'section_link'
 return 'other'
}
export function useDailyActivity(page:string,token:string,start?:string){
 const seen=useRef(new Set<string>()),launch=useRef(false),account=useRef(token)
 useEffect(()=>{
  if(account.current!==token){account.current=token;seen.current.clear();launch.current=false}
  if(!trackedSections.some(v=>v===page))return
  let alive=true
  const record=()=>{
   if(!alive||document.visibilityState!=='visible'||!navigator.onLine)return
   const day=Math.floor((Date.now()+5*3600000)/86400000)
   const key=day+':'+page
   if(seen.current.has(key))return
   seen.current.add(key)
   if(seen.current.size>100){seen.current.clear();seen.current.add(key)}
   const first=!launch.current
   if(first)launch.current=true
   void api('/api/activity/visit',token,'POST',{section:page,...(first?{source:launchSource(start)}:{})},false).catch(()=>{if(account.current===token){seen.current.delete(key);if(first)launch.current=false}})
  }
  // Do not compete with the initial authenticated screen load.
  const initial=window.setTimeout(record,1200);const timer=window.setInterval(record,60000)
  document.addEventListener('visibilitychange',record);window.addEventListener('online',record)
  return()=>{alive=false;window.clearTimeout(initial);window.clearInterval(timer);document.removeEventListener('visibilitychange',record);window.removeEventListener('online',record)}
 },[page,token,start])
}

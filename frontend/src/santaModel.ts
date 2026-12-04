import type {Group} from './api'
export function canDraw(group:Group){return group.is_owner&&!group.drawn_at&&group.member_count>=2&&group.member_count<=50}
export function canInvite(group:Group){return group.is_owner&&!group.drawn_at&&group.member_count<50}
export function santaInviteCode(value:string){
 const raw=value.trim()
 if(/^[A-Za-z0-9_-]{32,128}$/.test(raw))return raw
 try{
  const url=new URL(raw)
  if(url.origin!=='https://t.me'||url.username||url.password||!/^\/[A-Za-z0-9_]{2,29}bot$/i.test(url.pathname))return ''
  const param=url.searchParams.get('startapp')??''
  return /^santa_[A-Za-z0-9_-]{32,128}$/.test(param)?param.slice(6):''
 }catch{return ''}
}

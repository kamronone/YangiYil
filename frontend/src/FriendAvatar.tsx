import {useState} from 'react'
import {avatarInitials} from './friendPresentation'
export default function FriendAvatar({nickname,url,index=0}:{nickname:string;url?:string|null;index?:number}){
 const [failed,setFailed]=useState('')
 const src=typeof url==='string'&&/^https:\/\/t\.me\/i\/userpic\/[0-9]{1,4}\/[A-Za-z0-9_-]+\.(jpg|jpeg|svg|png|webp)$/i.test(url)?url:''
 return <span className={'friends-avatar friends-avatar-'+(index%4)} aria-hidden="true">{src&&src!==failed?<img src={src} alt="" width={32} height={32} loading="lazy" referrerPolicy="no-referrer" onError={()=>setFailed(src)}/>:avatarInitials(nickname)}</span>
}

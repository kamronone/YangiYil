import type {TreeTheme} from './friendThemes'
export type FriendResult={id:string;nickname:string;score:number;avatar_url?:string|null;gift_choice?:number|null;attempt_scores?:number[]}
export type FriendTree={id:string;nickname:string;results:FriendResult[];is_owner:boolean;my_score:number|null;my_attempt_scores?:number[];my_can_retry?:boolean;my_retry_in_progress?:boolean;theme?:TreeTheme;gift_options?:string[];my_gift_choice?:number|null;legacy_result?:boolean;my_rank?:number|null;my_result_id?:string|null;avatars_enabled?:boolean;can_share_avatar?:boolean;my_avatar_shared?:boolean}
export function friendPollDelay(failures:number,random:number,status?:number){
 const base=failures===0?45000:Math.min(300000,60000*2**Math.min(3,Math.max(0,failures-1)))
 return Math.max(status===429?60000:0,base)+Math.floor(Math.max(0,Math.min(1,random))*15000)
}
export function addedFriends(previous:readonly FriendResult[],next:readonly FriendResult[]){
 const known=new Set(previous.map(r=>r.id))
 return next.filter(r=>!known.has(r.id)).length
}
export function sameFriendTree(a:FriendTree,b:FriendTree){
 return a.id===b.id&&a.nickname===b.nickname&&a.is_owner===b.is_owner&&a.my_score===b.my_score&&JSON.stringify(a.my_attempt_scores)===JSON.stringify(b.my_attempt_scores)&&a.my_can_retry===b.my_can_retry&&a.my_retry_in_progress===b.my_retry_in_progress&&a.theme===b.theme&&a.my_gift_choice===b.my_gift_choice&&JSON.stringify(a.gift_options)===JSON.stringify(b.gift_options)&&a.legacy_result===b.legacy_result&&a.my_rank===b.my_rank&&a.my_result_id===b.my_result_id&&a.avatars_enabled===b.avatars_enabled&&a.can_share_avatar===b.can_share_avatar&&a.my_avatar_shared===b.my_avatar_shared&&a.results.length===b.results.length&&a.results.every((r,i)=>r.id===b.results[i].id&&r.nickname===b.results[i].nickname&&r.score===b.results[i].score&&JSON.stringify(r.attempt_scores)===JSON.stringify(b.results[i].attempt_scores)&&r.gift_choice===b.results[i].gift_choice&&r.avatar_url===b.results[i].avatar_url)
}

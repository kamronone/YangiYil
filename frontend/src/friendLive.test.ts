import {describe,it,expect} from 'vitest'
import {addedFriends,friendPollDelay,sameFriendTree} from './friendLive'
import type {FriendTree} from './friendLive'
const a={id:'1',nickname:'Ali',score:7},b={id:'2',nickname:'Malika',score:10}
const tree:FriendTree={id:'tree',nickname:'Owner',is_owner:true,my_score:null,results:[a]}
describe('friend live refresh',()=>{
 it('jitter spreads normal requests over 45–60 seconds',()=>{expect(friendPollDelay(0,0)).toBe(45000);expect(friendPollDelay(0,1)).toBe(60000)})
 it('backs off on errors and respects the rate limit',()=>{expect(friendPollDelay(1,0,429)).toBeGreaterThanOrEqual(60000);expect(friendPollDelay(2,0)).toBeGreaterThan(friendPollDelay(1,0));expect(friendPollDelay(20,1)).toBeLessThanOrEqual(315000)})
 it('only counts new IDs, not score or rank changes',()=>{expect(addedFriends([a],[b,a])).toBe(1);expect(addedFriends([a,b],[b,{...a,score:8}])).toBe(0);expect(addedFriends([a,b],[a])).toBe(0)})
 it('preserves unchanged snapshots and detects all displayed changes',()=>{expect(sameFriendTree(tree,{...tree,results:[{...a}]})).toBe(true);expect(sameFriendTree(tree,{...tree,results:[b,a]})).toBe(false);expect(sameFriendTree(tree,{...tree,my_score:0})).toBe(false);expect(sameFriendTree(tree,{...tree,results:[{...a,nickname:'New'}]})).toBe(false)})
})

it('detects avatar changes and consent revocation',()=>{expect(sameFriendTree(tree,{...tree,results:[{...a,avatar_url:'https://t.me/i/userpic/320/a.jpeg'}]})).toBe(false);expect(sameFriendTree({...tree,my_avatar_shared:true},{...tree,my_avatar_shared:false})).toBe(false)})

it('detects changes in the participant rank and identity',()=>{expect(sameFriendTree({...tree,my_rank:2},{...tree,my_rank:1})).toBe(false);expect(sameFriendTree({...tree,my_result_id:'1'},{...tree,my_result_id:'2'})).toBe(false)})

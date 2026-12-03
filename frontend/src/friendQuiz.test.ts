import {describe,it,expect} from 'vitest'
import {questions,quizScore,friendInvite,rankPosition,friendLaunch,friendShareLink,answerArtwork} from './friendQuiz'
describe('friend quiz',()=>{
 it('keeps ten questions with four choices in each language',()=>{for(const q of Object.values(questions)){expect(q).toHaveLength(10);expect(q.every(x=>x.length===5)).toBe(true)}})
 it('scores matches',()=>expect(quizScore(Array(10).fill(0),[0,0,0,0,0,1,1,1,1,1])).toBe(5))
 it('places a higher score higher on the tree',()=>expect(rankPosition(10,0).y).toBeLessThan(rankPosition(0,0).y))
 it('only accepts a valid invite fragment',()=>{expect(friendInvite('#friends=bad')).toBe('');expect(friendInvite('#friends=12345678-1234-1234-1234-123456789abc')).toBe('12345678-1234-1234-1234-123456789abc')})
})

it('supports Telegram launch and preserves ordinary web links',()=>{const id='12345678-1234-1234-1234-123456789abc';expect(friendLaunch('','?tgWebAppStartParam=friends_'+id)).toBe(id);expect(friendLaunch('','','friends_'+id)).toBe(id);expect(friendLaunch('','','friends_bad')).toBe('');expect(friendShareLink(id,'https://example.org','YangiYilTestBot')).toBe('https://t.me/YangiYilTestBot?startapp=friends_'+id);expect(friendShareLink(id,'https://example.org','bad/path')).toBe('https://example.org/#friends='+id)})

it('maps twelve illustrations and the four time options without repeating cells',()=>{const a=Array.from({length:3},(_,q)=>Array.from({length:4},(_,i)=>answerArtwork(q,i)?.position)).flat();expect(new Set(a).size).toBe(12);expect(answerArtwork(2,3)).toEqual({kind:'set-a',position:'100% 100%'});expect(answerArtwork(6,3)).toEqual({kind:'time',position:'100% 100%'});expect(answerArtwork(10,0)).toBeNull();expect(answerArtwork(0,4)).toBeNull()})

it('maps all 28 illustrated choices to distinct sprite cells',()=>{const all=Array.from({length:7},(_,q)=>Array.from({length:4},(_,i)=>answerArtwork(q,i))).flat();expect(all.every(Boolean)).toBe(true);expect(new Set(all.map(a=>a?.kind+':'+a?.position)).size).toBe(28);expect(answerArtwork(3,0)).toEqual({kind:'set-b',position:'0% 0%'});expect(answerArtwork(5,3)).toEqual({kind:'set-b',position:'100% 100%'})})

it('maps all forty answer choices to distinct illustration cells',()=>{const all=Array.from({length:10},(_,q)=>Array.from({length:4},(_,i)=>answerArtwork(q,i))).flat();expect(all.every(Boolean)).toBe(true);expect(new Set(all.map(a=>a?.kind+':'+a?.position)).size).toBe(40);expect(answerArtwork(7,0)).toEqual({kind:'set-c',position:'0% 0%'});expect(answerArtwork(9,3)).toEqual({kind:'set-c',position:'100% 100%'});expect(answerArtwork(-1,0)).toBeNull();expect(answerArtwork(9,-1)).toBeNull()})

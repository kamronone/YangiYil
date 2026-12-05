import {describe,it,expect} from 'vitest'
import {questions,quizScore,friendInvite,rankPosition,friendLaunch,friendShareLink,answerArtwork,friendOrnaments} from './friendQuiz'
describe('friend quiz',()=>{
 it('keeps ten questions with four choices in each language',()=>{for(const q of Object.values(questions)){expect(q).toHaveLength(10);expect(q.every(x=>x.length===5)).toBe(true)}})
 it('scores matches',()=>expect(quizScore(Array(10).fill(0),[0,0,0,0,0,1,1,1,1,1])).toBe(5))
 it('places a higher score higher on the tree',()=>expect(rankPosition(10,0).y).toBeLessThan(rankPosition(0,0).y))
 it('only accepts a valid invite fragment',()=>{expect(friendInvite('#friends=bad')).toBe('');expect(friendInvite('#friends=12345678-1234-1234-1234-123456789abc')).toBe('12345678-1234-1234-1234-123456789abc')})
})

it('supports Telegram launch without website fallback',()=>{const id='12345678-1234-1234-1234-123456789abc';expect(friendLaunch('','?tgWebAppStartParam=friends_'+id)).toBe(id);expect(friendLaunch('','','friends_'+id)).toBe(id);expect(friendLaunch('','','friends_bad')).toBe('');expect(friendShareLink(id,'YangiYilTestBot')).toBe('https://t.me/YangiYilTestBot?startapp=friends_'+id);expect(friendShareLink(id,'bad/path')).toBe('')})

it('maps twelve illustrations and the four time options without repeating cells',()=>{const a=Array.from({length:3},(_,q)=>Array.from({length:4},(_,i)=>answerArtwork(q,i)?.position)).flat();expect(new Set(a).size).toBe(12);expect(answerArtwork(2,3)).toEqual({kind:'set-a',position:'100% 100%'});expect(answerArtwork(6,3)).toEqual({kind:'time',position:'100% 100%'});expect(answerArtwork(10,0)).toBeNull();expect(answerArtwork(0,4)).toBeNull()})

it('maps all 28 illustrated choices to distinct sprite cells',()=>{const all=Array.from({length:7},(_,q)=>Array.from({length:4},(_,i)=>answerArtwork(q,i))).flat();expect(all.every(Boolean)).toBe(true);expect(new Set(all.map(a=>a?.kind+':'+a?.position)).size).toBe(28);expect(answerArtwork(3,0)).toEqual({kind:'set-b',position:'0% 0%'});expect(answerArtwork(5,3)).toEqual({kind:'set-b',position:'100% 100%'})})

it('maps all forty answer choices to distinct illustration cells',()=>{const all=Array.from({length:10},(_,q)=>Array.from({length:4},(_,i)=>answerArtwork(q,i))).flat();expect(all.every(Boolean)).toBe(true);expect(new Set(all.map(a=>a?.kind+':'+a?.position)).size).toBe(40);expect(answerArtwork(7,0)).toEqual({kind:'set-c',position:'0% 0%'});expect(answerArtwork(9,3)).toEqual({kind:'set-c',position:'100% 100%'});expect(answerArtwork(-1,0)).toBeNull();expect(answerArtwork(9,-1)).toBeNull()})

describe('friend tree ornaments',()=>{
 const results=Array.from({length:100},(_,i)=>({id:String(i),score:10}))
 it('renders zero ornaments for empty trees',()=>expect(friendOrnaments([]).items).toEqual([]))
 it('uses distinct slots even for identical scores',()=>{const {items}=friendOrnaments(results);expect(items).toHaveLength(10);expect(new Set(items.map(v=>v.x+':'+v.y)).size).toBe(10);expect(items.every(v=>v.y>=rankPosition(10,0).y)).toBe(true);expect(new Set(items.map(v=>v.kind)).size).toBe(4)})
 it('shows every participant exactly once across ten pages',()=>{const all=Array.from({length:10},(_,page)=>friendOrnaments(results,page).items).flat();expect(all.map(v=>v.result.id)).toEqual(results.map(v=>v.id));expect(all.map(v=>v.rank)).toEqual(Array.from({length:100},(_,i)=>i+1))})
 it('clamps pages when results disappear and handles partial pages',()=>{expect(friendOrnaments(results.slice(0,13),99).items.map(v=>v.rank)).toEqual([11,12,13]);expect(friendOrnaments(results,-1).page).toBe(0);expect(friendOrnaments(results,NaN).page).toBe(0)})
})

import {guestQuestions,friendView,scoreSummary} from './friendQuiz'
it('routes unplayed invitations directly to the guest welcome, including zero-score completion',()=>{expect(friendView(null)).toBe('intro');expect(friendView({is_owner:false,my_score:null})).toBe('guest');expect(friendView({is_owner:false,my_score:0})).toBe('board');expect(friendView({is_owner:true,my_score:null})).toBe('board')})
it('keeps guest questions aligned with all owner answer indices',()=>{for(const lang of ['ru','uz','en'] as const)expect(guestQuestions[lang]).toHaveLength(questions[lang].length)})
it('reports all correct, incorrect and percent values including zero',()=>{expect(scoreSummary(0)).toEqual({correct:0,incorrect:10,percent:0});expect(scoreSummary(7)).toEqual({correct:7,incorrect:3,percent:70});expect(scoreSummary(10)).toEqual({correct:10,incorrect:0,percent:100});expect(()=>scoreSummary(11)).toThrow()})

import {branchLevel,branchTitle} from './friendQuiz'
it('keeps branch level independent from first place and preserves zero',()=>{expect(branchLevel(4)).toBe(4);expect(branchLevel(0)).toBe(0);expect(branchTitle(4)).toBe('middle');expect(branchTitle(10)).toBe('star');expect(branchTitle(8)).toBe('high');expect(branchTitle(2)).toBe('base')})
it('places stronger scores higher even on later pages',()=>{const r=[{id:'best',score:10},{id:'middle',score:4},{id:'last',score:0}];const {items}=friendOrnaments(r);expect(items[0].y).toBeLessThan(items[1].y);expect(items[1].y).toBeLessThan(items[2].y);expect(items[0].rank).toBe(1)})

import {guestOrnamentPosition} from './friendQuiz'
it('uses eleven distinct descending branch anchors and clamps the score',()=>{const slots=Array.from({length:11},(_,i)=>guestOrnamentPosition(i));expect(new Set(slots.map(v=>v.x+':'+v.y)).size).toBe(11);expect(slots.slice(1).every((v,i)=>v.y<slots[i].y)).toBe(true);expect(guestOrnamentPosition(-1)).toEqual(slots[0]);expect(guestOrnamentPosition(99)).toEqual(slots[10])})

import {replaceReviewedAnswer} from './friendQuiz'
it('edits any reviewed answer without discarding later answers or mutating the original',()=>{
 const original=[0,1,2,3,0,1,2,3,0,1];const next=replaceReviewedAnswer(original,2,0)
 expect(next).toEqual([0,1,0,3,0,1,2,3,0,1]);expect(original[2]).toBe(2)
 expect(replaceReviewedAnswer(next,9,3)[9]).toBe(3)
 expect(replaceReviewedAnswer(next,-1,2)).toBe(next);expect(replaceReviewedAnswer(next,10,2)).toBe(next)
 expect(replaceReviewedAnswer(next,0,4)).toBe(next);expect(replaceReviewedAnswer(next,0,NaN)).toBe(next)
})

import {quizAttemptSummary} from './friendQuiz'
it('preserves a lower second score and disables a third attempt',()=>{
 expect(quizAttemptSummary(8,[8,3],true)).toEqual({attempts:[8,3],best:8,canRetry:false})
})
it('handles a zero, a perfect score and the server retry flag',()=>{
 expect(quizAttemptSummary(0,[0],true)).toEqual({attempts:[0],best:0,canRetry:true})
 expect(quizAttemptSummary(10,[10],true).canRetry).toBe(false)
 expect(quizAttemptSummary(6,[6],false).canRetry).toBe(false)
 expect(quizAttemptSummary(10,[4,10],true).best).toBe(10)
 expect(quizAttemptSummary(7,[],true).attempts).toEqual([7])
})

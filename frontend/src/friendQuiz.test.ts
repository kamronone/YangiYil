import {describe,it,expect} from 'vitest'
import {questions,quizScore,friendInvite,rankPosition} from './friendQuiz'
describe('friend quiz',()=>{
 it('keeps ten questions with four choices in each language',()=>{for(const q of Object.values(questions)){expect(q).toHaveLength(10);expect(q.every(x=>x.length===5)).toBe(true)}})
 it('scores matches',()=>expect(quizScore(Array(10).fill(0),[0,0,0,0,0,1,1,1,1,1])).toBe(5))
 it('places a higher score higher on the tree',()=>expect(rankPosition(10,0).y).toBeLessThan(rankPosition(0,0).y))
 it('only accepts a valid invite fragment',()=>{expect(friendInvite('#friends=bad')).toBe('');expect(friendInvite('#friends=12345678-1234-1234-1234-123456789abc')).toBe('12345678-1234-1234-1234-123456789abc')})
})

import {describe,it,expect} from 'vitest'
import {previousAnswer,santaStage} from './journeyModel'
import type {Group} from './api'
const group:Group={id:'g',name:'New Year',budget:0,drawn_at:null,is_owner:true,member_count:1}
describe('guided journeys',()=>{
 it('restores the previous answer without mutating answers',()=>{const answers=[2,0,3];expect(previousAnswer(answers)).toEqual({answers:[2,0],choice:3});expect(answers).toEqual([2,0,3]);expect(previousAnswer([])).toBeNull()})
 it('lets the last answer be edited from review',()=>{const answers=Array.from({length:10},(_,i)=>i%4);const previous=previousAnswer(answers)!;expect(previous.answers).toHaveLength(9);expect(previous.choice).toBe(1)})
 it('shows draw only when the organizer can draw',()=>{expect(santaStage(group)).toBe(0);expect(santaStage({...group,member_count:2})).toBe(1);expect(santaStage({...group,member_count:2,is_owner:false})).toBe(0);expect(santaStage({...group,drawn_at:'2026-12-04',is_owner:false})).toBe(2)})
})

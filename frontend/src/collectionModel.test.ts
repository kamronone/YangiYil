import {describe,it,expect} from 'vitest'
import {collectionProgress,collectionRules} from './collectionModel'
const zero={wishes:0,days:0,quizzes:0,best:0,santa:0,capsules:0}
describe('ornament collection',()=>{
 it('starts locked and has unique shapes',()=>{expect(collectionProgress(zero).every(v=>!v.unlocked)).toBe(true);expect(new Set(collectionRules.map(r=>r.id)).size).toBe(8)})
 it('uses actual thresholds rather than random rewards',()=>{const items=collectionProgress({...zero,wishes:5,best:9,days:13});expect(items.filter(v=>v.unlocked).map(v=>v.id)).toEqual(['bauble','candy','bell']);expect(items.find(v=>v.id==='star')?.progress).toBe(9)})
 it('unlocks all eight with qualifying progress',()=>expect(collectionProgress({wishes:5,days:31,quizzes:1,best:10,santa:1,capsules:1}).every(v=>v.unlocked)).toBe(true))
 it('does not treat invalid values as rewards',()=>expect(collectionProgress({...zero,best:NaN,wishes:-1}).every(v=>!v.unlocked)).toBe(true))
})

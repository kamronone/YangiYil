import {describe,it,expect} from 'vitest'
import {adventTasks,taskForDay} from './adventTasks'
describe('December tasks',()=>{
 for(const lang of ['ru','uz','en'] as const){
  it('has 31 distinct nonempty tasks in '+lang,()=>{expect(adventTasks[lang]).toHaveLength(31);expect(new Set(adventTasks[lang]).size).toBe(31);expect(adventTasks[lang].every(t=>t.trim().length>0)).toBe(true);expect(Array.from({length:31},(_,i)=>taskForDay(lang,i+1))).toEqual([...adventTasks[lang]])})
  it('rejects invalid day numbers in '+lang,()=>{for(const day of [0,32,-1,1.5,NaN])expect(taskForDay(lang,day)).toBeNull()})
 }
 it('preserves the original Russian and English first seven tasks',()=>{expect(taskForDay('ru',1)).toBe('Поздравьте близкого человека.');expect(taskForDay('en',7)).toBe('Thank someone who helped you.')})
})

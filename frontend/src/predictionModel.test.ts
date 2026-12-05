import {describe,it,expect} from 'vitest'
import {predictionDay,predictionIndex,predictionText,wishes} from './predictionModel'
describe('daily holiday wish',()=>{
 it('changes at midnight in Tashkent',()=>{const boundary=Date.parse('2026-12-05T19:00:00Z');expect(predictionDay(boundary)-predictionDay(boundary-1)).toBe(1)})
 it('is stable for an account and day, and differs on successive days',()=>{const d=predictionDay();expect(predictionIndex('account-1',d)).toBe(predictionIndex('account-1',d));expect(predictionIndex('account-1',d+1)).not.toBe(predictionIndex('account-1',d));expect(new Set(Array.from({length:12},(_,i)=>predictionIndex('account-1',d+i))).size).toBe(12)})
 it('has matching localized variants',()=>{expect(wishes.uz.length).toBe(wishes.en.length);expect(wishes.ru.length).toBe(wishes.en.length);for(const lang of ['uz','ru','en'] as const)expect(predictionText(lang,'account-1',0)).toBeTruthy()})
})

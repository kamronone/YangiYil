import {describe,it,expect} from 'vitest'
import {draw,tashkentDay,secondsLeft,adventDate} from './domain'
describe('holiday domain',()=>{
 it('draws a unique recipient for everyone without self matches',()=>{const names=['A','B','C','D'];for(let i=0;i<25;i++){const pairs=draw(names);expect(new Set(pairs.map(p=>p[0])).size).toBe(4);expect(new Set(pairs.map(p=>p[1])).size).toBe(4);expect(pairs.every(([a,b])=>a!==b)).toBe(true)}})
 it('rejects duplicates and invalid sizes',()=>{expect(()=>draw(['A','a'])).toThrow();expect(()=>draw(['A'])).toThrow();expect(()=>draw(['A',' '])).toThrow()})
 it('uses Tashkent midnight',()=>{expect(tashkentDay(new Date('2026-12-31T18:59:59Z'))).toBe('2026-12-31');expect(tashkentDay(new Date('2026-12-31T19:00:00Z'))).toBe('2027-01-01');expect(secondsLeft(Date.parse('2026-12-31T18:59:59Z'))).toBe(1);expect(secondsLeft(Date.parse('2026-12-31T19:00:00Z'))).toBe(0)})
 it('formats December dates',()=>expect(adventDate(3)).toBe('2026-12-03'))
})

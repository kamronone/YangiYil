import {describe,it,expect} from 'vitest'
import {legacyCapsuleItems,tomorrow} from './capsuleModel'
describe('cloud capsules',()=>{
 it('computes tomorrow using a server date across month and year boundaries',()=>{expect(tomorrow('2026-12-31')).toBe('2027-01-01');expect(tomorrow('2028-02-28')).toBe('2028-02-29')})
 it('preserves distinct duplicate letters and stable order',()=>{const a={date:'2027-01-01',letter:'test'};expect(legacyCapsuleItems([a,a]).map(v=>v.occurrence)).toEqual([0,1])})
 it('rejects invalid dates or empty letters instead of silently dropping them',()=>{expect(()=>legacyCapsuleItems([{date:'2026-02-30',letter:'x'}])).toThrow();expect(()=>legacyCapsuleItems([{date:'2027-01-01',letter:' '}])).toThrow()})
})

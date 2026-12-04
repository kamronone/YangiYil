import {describe,it,expect} from 'vitest'
import {availableDays,importableDays,normalizeAdvent} from './adventModel'
describe('server calendar',()=>{
 it('locks all days before December and allows only elapsed days',()=>{expect(availableDays('2026-11-30')).toEqual([]);expect(availableDays('2026-12-04')).toEqual([1,2,3,4]);expect(availableDays('2027-01-01')).toHaveLength(31)})
 it('imports unique valid days and preserves locked days for later',()=>{expect(importableDays([4,1,4,5,0,32,2.5],'2026-12-04')).toEqual([1,4])})
 it('normalizes a server response without using the device clock',()=>{expect(normalizeAdvent({today:'2026-12-02',opened:[3,2,1,2]}).opened).toEqual([1,2])})
})

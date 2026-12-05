import {describe,it,expect} from 'vitest'
import {availableDays,importableDays,normalizeAdvent,adventProgress} from './adventModel'
describe('server calendar',()=>{
 it('locks all days before December and allows only elapsed days',()=>{expect(availableDays('2026-11-30')).toEqual([]);expect(availableDays('2026-12-04')).toEqual([1,2,3,4]);expect(availableDays('2027-01-01')).toHaveLength(31)})
 it('imports unique valid days and preserves locked days for later',()=>{expect(importableDays([4,1,4,5,0,32,2.5],'2026-12-04')).toEqual([1,4])})
 it('normalizes a server response without using the device clock',()=>{expect(normalizeAdvent({today:'2026-12-02',opened:[3,2,1,2]}).opened).toEqual([1,2])})
})

describe('daily gift progress',()=>{
 it('keeps the streak through yesterday when today is unopened',()=>{
  expect(adventProgress({today:'2026-12-05',opened:[2,3,4]})).toEqual({opened:3,streak:3,available:5,waiting:2,nextDay:6,complete:false})
 })
 it('counts through today and ignores future and duplicate days',()=>{
  expect(adventProgress({today:'2026-12-05',opened:[3,4,5,5,6]})).toEqual({opened:3,streak:3,available:5,waiting:2,nextDay:6,complete:false})
 })
 it('resets after a gap, handles November and ends on December 31',()=>{
  expect(adventProgress({today:'2026-12-05',opened:[1,2]}).streak).toBe(0)
  expect(adventProgress({today:'2026-11-30',opened:[1]})).toEqual({opened:0,streak:0,available:0,waiting:0,nextDay:1,complete:false})
  expect(adventProgress({today:'2027-01-01',opened:Array.from({length:31},(_,i)=>i+1)})).toEqual({opened:31,streak:31,available:31,waiting:0,nextDay:null,complete:true})
 })
})

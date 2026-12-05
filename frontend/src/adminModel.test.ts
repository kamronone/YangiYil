import {describe,it,expect} from 'vitest'
import {queueTotal,chartHeight,chartTotal,metricRatio} from './adminModel'
describe('admin metrics',()=>{
 it('sums known queue states without counting unknown states',()=>expect(queueTotal({pending:2,sent:5,failed:1,unknown:100})).toBe(8))
 it('handles empty and zero series without division by zero',()=>{expect(chartTotal([])).toBe(0);expect(chartHeight(0,0)).toBe(0);expect(chartHeight(3,6)).toBe(50);expect(chartHeight(6,6)).toBe(100)})
 it('sums the displayed registration days',()=>expect(chartTotal([{total:5},{total:3}])).toBe(8))
})

it('distinguishes empty samples from zero and clamps ratios',()=>{expect(metricRatio(0,0)).toBeNull();expect(metricRatio(0,5)).toBe(0);expect(metricRatio(1,3)).toBe(33.3);expect(metricRatio(1,1)).toBe(100);expect(metricRatio(5,2)).toBe(100);expect(metricRatio(NaN,5)).toBeNull()})

import {adminLoadState} from './adminModel'
it('keeps a successful overview when the chart is temporarily unavailable',()=>{
 const o={status:'fulfilled',value:{users:12}} as const
 const r={status:'rejected',reason:503} as const
 expect(adminLoadState(o,r,e=>Number(e))).toEqual({overview:{users:12},registrations:null,error:''})
})
it('clears all admin data if either request loses authorization',()=>{
 const ok={status:'fulfilled',value:{users:12}} as const
 for(const status of [401,403]){
  const denied={status:'rejected',reason:status} as const
  expect(adminLoadState(ok,denied,e=>Number(e))).toEqual({overview:null,registrations:null,error:'denied'})
  expect(adminLoadState(denied,ok,e=>Number(e))).toEqual({overview:null,registrations:null,error:'denied'})
 }
})
it('does not show chart-only data when overview fails',()=>{
 expect(adminLoadState({status:'rejected',reason:503},{status:'fulfilled',value:[]},e=>Number(e))).toEqual({overview:null,registrations:null,error:'error'})
})

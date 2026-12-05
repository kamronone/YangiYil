import {describe,it,expect} from 'vitest'
import {queueTotal,chartHeight,chartTotal,metricRatio} from './adminModel'
describe('admin metrics',()=>{
 it('sums known queue states without counting unknown states',()=>expect(queueTotal({pending:2,sent:5,failed:1,unknown:100})).toBe(8))
 it('handles empty and zero series without division by zero',()=>{expect(chartTotal([])).toBe(0);expect(chartHeight(0,0)).toBe(0);expect(chartHeight(3,6)).toBe(50);expect(chartHeight(6,6)).toBe(100)})
 it('sums the displayed registration days',()=>expect(chartTotal([{total:5},{total:3}])).toBe(8))
})

it('distinguishes empty samples from zero and clamps ratios',()=>{expect(metricRatio(0,0)).toBeNull();expect(metricRatio(0,5)).toBe(0);expect(metricRatio(1,3)).toBe(33.3);expect(metricRatio(1,1)).toBe(100);expect(metricRatio(5,2)).toBe(100);expect(metricRatio(NaN,5)).toBeNull()})

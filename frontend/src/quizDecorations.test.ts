import {describe,it,expect} from 'vitest'
import {quizDecorations,garlandPoint,treeApex,quizBaubleCell} from './quizDecorations'
describe('progressive festive tree',()=>{
 it('keeps every previous ornament and garland segment when another answer is correct',()=>{
  for(const theme of ['classic','newyear'] as const)for(let score=0;score<10;score++){
   const a=quizDecorations(score,theme),b=quizDecorations(score+1,theme)
   expect(b.ornaments.slice(0,a.ornaments.length)).toEqual(a.ornaments)
   expect(b.segments.slice(0,a.segments.length)).toEqual(a.segments)
   expect(b.segments).toHaveLength(score+1)
  }
 })
 it('has no decorations at zero and a centered topper only at ten',()=>{
  for(const theme of ['classic','newyear'] as const){
   expect(quizDecorations(0,theme).ornaments).toEqual([])
   for(let s=0;s<10;s++)expect(quizDecorations(s,theme).star).toBe(false)
   const perfect=quizDecorations(10,theme)
   expect(perfect.ornaments).toHaveLength(9)
   expect(perfect.star).toBe(true)
   expect(perfect.apex.x).toBe(50)
   expect(perfect.segments[9].to).toEqual(treeApex(theme))
  }
 })
 it('attaches each ornament to the garland and keeps the path continuous',()=>{
  const m=quizDecorations(10,'classic')
  m.segments.forEach((s,i)=>{
   expect(garlandPoint(s,0)).toEqual(s.from)
   expect(garlandPoint(s,1)).toEqual(s.to)
   if(i<9)expect(s.to).toEqual(m.ornaments[i])
   if(i>0)expect(s.from).toEqual(m.segments[i-1].to)
  })
 })
})

it('uses only individual raster baubles and preserves the palette for earned toys',()=>{
 for(const theme of ['classic','newyear','gifts'] as const){
  const cells=Array.from({length:9},(_,i)=>quizBaubleCell(i,theme))
  expect(new Set(cells).size).toBe(3)
  expect(cells.every(v=>Number.isInteger(v)&&v>=0&&v<=2)).toBe(true)
  expect(quizBaubleCell(-1,theme)).toBe(cells[0])
  expect(quizBaubleCell(NaN,theme)).toBe(cells[0])
 }
})

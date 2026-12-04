import {describe,it,expect} from 'vitest'
import {visibleWishes,treePositions} from './wishTree'
describe('wish tree ornaments',()=>{
 it('renders no ornaments for an empty list',()=>expect(visibleWishes([])).toEqual([]))
 it('preserves duplicate wishes and their indexes',()=>expect(visibleWishes(['a','a']).map(w=>w.index)).toEqual([0,1]))
 it('shows the latest twelve without dropping stored wishes',()=>{const all=Array.from({length:15},(_,i)=>String(i));const visible=visibleWishes(all);expect(visible.map(w=>w.text)).toEqual(all.slice(3));expect(visible[0].index).toBe(3);expect(all).toHaveLength(15);expect(visible).toHaveLength(treePositions.length)})
})
it('keeps older wishes accessible without a separate list',()=>{const all=Array.from({length:25},(_,i)=>String(i));expect([0,1,2].flatMap(p=>visibleWishes(all,p)).map(w=>w.index).sort((a,b)=>a-b)).toEqual(all.map((_,i)=>i));expect(visibleWishes(all,3)).toEqual([])})

it('adds exactly one decoration for each wish and removes it on deletion',()=>{let wishes:string[]=[];for(let i=0;i<12;i++){wishes=[...wishes,'wish '+i];expect(visibleWishes(wishes)).toHaveLength(i+1)}expect(visibleWishes(wishes.slice(1))).toHaveLength(11);expect(visibleWishes([])).toHaveLength(0)})
it('keeps all twelve decoration slots distinct and on the tree',()=>{const v=visibleWishes(Array(12).fill('wish'));expect(new Set(v.map(w=>w.x+','+w.y)).size).toBe(12);expect(new Set(v.map(w=>w.kind)).size).toBe(3);expect(v.every(w=>w.x>=25&&w.x<=75&&w.y>=20&&w.y<=85)).toBe(true)})

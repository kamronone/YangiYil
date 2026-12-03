import {describe,it,expect} from 'vitest'
import {visibleWishes,treePositions} from './wishTree'
describe('wish tree ornaments',()=>{
 it('renders no ornaments for an empty list',()=>expect(visibleWishes([])).toEqual([]))
 it('preserves duplicate wishes and their indexes',()=>expect(visibleWishes(['a','a']).map(w=>w.index)).toEqual([0,1]))
 it('shows the latest twelve without dropping stored wishes',()=>{const all=Array.from({length:15},(_,i)=>String(i));const visible=visibleWishes(all);expect(visible.map(w=>w.text)).toEqual(all.slice(3));expect(visible[0].index).toBe(3);expect(all).toHaveLength(15);expect(visible).toHaveLength(treePositions.length)})
})
it('keeps older wishes accessible without a separate list',()=>{const all=Array.from({length:25},(_,i)=>String(i));expect([0,1,2].flatMap(p=>visibleWishes(all,p)).map(w=>w.index).sort((a,b)=>a-b)).toEqual(all.map((_,i)=>i));expect(visibleWishes(all,3)).toEqual([])})

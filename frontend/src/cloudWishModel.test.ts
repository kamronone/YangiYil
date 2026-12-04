import {describe,it,expect} from 'vitest'
import {cloudWishPage,legacyWishItems,mergeWish} from './cloudWishModel'
describe('cloud wish tree',()=>{
 it('preserves duplicate legacy wishes with stable occurrence keys',()=>expect(legacyWishItems(['a',' b ','a'])).toEqual([{body:'a',occurrence:0},{body:'b',occurrence:0},{body:'a',occurrence:1}]))
 it('rejects invalid entries without silently dropping data',()=>{expect(()=>legacyWishItems(['a',' '])).toThrow();expect(()=>legacyWishItems(['x'.repeat(201)])).toThrow()})
 it('uses server ids and keeps all wishes across pages',()=>{const w=Array.from({length:25},(_,i)=>({id:String(i),body:'same'}));expect(cloudWishPage(w,0).items).toHaveLength(12);expect(new Set([0,1,2].flatMap(p=>cloudWishPage(w,p).items.map(v=>v.wish.id))).size).toBe(25);expect(cloudWishPage([],0).items).toEqual([])})
 it('does not duplicate a retried create response',()=>{const w={id:'1',body:'a'};expect(mergeWish([w],w)).toEqual([w])})
})

import type {Wish} from './api'
import {visibleWishes,treePositions} from './wishTree'
export function legacyWishItems(values:readonly string[]){
 const counts=new Map<string,number>()
 return values.map(value=>{
  const body=value.trim()
  if(!body||Array.from(body).length>200)throw Error('Invalid wish')
  const occurrence=counts.get(body)??0
  counts.set(body,occurrence+1)
  return {body,occurrence}
 })
}
export function cloudWishPage(wishes:readonly Wish[],page:number){
 const oldest=[...wishes].reverse()
 const pageCount=Math.max(1,Math.ceil(oldest.length/treePositions.length))
 const index=Math.max(0,Math.min(pageCount-1,page))
 return {page:index,pageCount,items:visibleWishes(oldest.map(w=>w.body),index).map(v=>({...v,wish:oldest[v.index]}))}
}
export function mergeWish(wishes:readonly Wish[],wish:Wish){
 return [wish,...wishes.filter(w=>w.id!==wish.id)]
}

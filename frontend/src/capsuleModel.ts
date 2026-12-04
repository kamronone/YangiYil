import type {Capsule} from './api'
import type {Capsule as LocalCapsule} from './domain'
export type CapsuleSnapshot={today:string;items:Capsule[];encryption_ready:boolean}
export function tomorrow(today:string){
 const date=new Date(today+'T00:00:00Z')
 date.setUTCDate(date.getUTCDate()+1)
 return date.toISOString().slice(0,10)
}
export function legacyCapsuleItems(values:readonly LocalCapsule[]){
 const counts=new Map<string,number>()
 return values.map(value=>{
  const letter=value.letter.trim(),open_on=value.date
  if(!letter||Array.from(letter).length>4000||!/^\d{4}-\d{2}-\d{2}$/.test(open_on)||!Number.isFinite(Date.parse(open_on))||new Date(open_on).toISOString().slice(0,10)!==open_on)throw Error('Invalid capsule')
  const key=JSON.stringify([open_on,letter]),occurrence=counts.get(key)??0
  counts.set(key,occurrence+1)
  return {letter,open_on,occurrence}
 })
}

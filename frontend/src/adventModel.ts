import {adventDate} from './domain'
export type AdventSnapshot={today:string;opened:number[]}
export function availableDays(today:string){
 return Array.from({length:31},(_,i)=>i+1).filter(day=>adventDate(day)<=today)
}
export function importableDays(days:readonly number[],today:string){
 const available=new Set(availableDays(today))
 return [...new Set(days)].filter(day=>available.has(day)).sort((a,b)=>a-b)
}
export function normalizeAdvent(snapshot:AdventSnapshot):AdventSnapshot{
 return {...snapshot,opened:importableDays(snapshot.opened,snapshot.today)}
}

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

export function adventProgress(snapshot:AdventSnapshot){
 const available=availableDays(snapshot.today)
 const opened=new Set(importableDays(snapshot.opened,snapshot.today))
 const last=available.at(-1)??0
 // Count consecutive opened days through today, or yesterday if today's gift is still waiting.
 // This is an opening streak, not proof of completing the real-world tasks on those dates.
 let end=last
 if(end&&!opened.has(end))end--
 let streak=0
 for(let day=end;day>0&&opened.has(day);day--)streak++
 return {opened:opened.size,streak,available:available.length,waiting:available.filter(day=>!opened.has(day)).length,nextDay:last<31?last+1:null,complete:opened.size===31}
}

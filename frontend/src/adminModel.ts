export const queueKeys=['pending','sending','sent','failed','uncertain','skipped'] as const
export function queueTotal(counts:Record<string,number>){return queueKeys.reduce((total,key)=>total+(counts[key]??0),0)}
export function chartHeight(value:number,peak:number){return Math.min(100,Math.max(0,value)/Math.max(1,peak)*100)}
export function chartTotal(days:readonly {total:number}[]){return days.reduce((sum,day)=>sum+day.total,0)}

// Empty samples are not zero-percent performance.
export function metricRatio(numerator:number,denominator:number):number|null{if(!Number.isFinite(numerator)||!Number.isFinite(denominator)||denominator<=0)return null;return Math.round(Math.max(0,Math.min(1000,numerator/denominator*1000)))/10}

// A failed chart must not erase a valid overview, but authorization errors
// in either request always clear all displayed admin data.
export function adminLoadState<O,R>(overview:PromiseSettledResult<O>,registrations:PromiseSettledResult<R>,statusOf:(error:unknown)=>number|undefined){
 const denied=[overview,registrations].some(v=>v.status==='rejected'&&[401,403].includes(statusOf(v.reason)??0))
 if(denied)return {overview:null,registrations:null,error:'denied' as const}
 if(overview.status==='rejected')return {overview:null,registrations:null,error:'error' as const}
 return {overview:overview.value,registrations:registrations.status==='fulfilled'?registrations.value:null,error:'' as const}
}

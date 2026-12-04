export type Group = {name:string;budget:number;names:string[];pairs:[string,string][]}
export type Capsule = {date:string;letter:string}
export type State = {lang:'uz'|'ru'|'en';group:Group|null;wishes:string[];opened:number[];capsules:Capsule[]}
export const STORAGE_KEY='yangiyil-v01'
export const initial:State={lang:'uz',group:null,wishes:[],opened:[],capsules:[]}
export function tashkentDay(now=new Date()):string {
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tashkent',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now)
 const part=(key:string)=>parts.find(p=>p.type===key)?.value
 return [part('year'),part('month'),part('day')].join('-')
}
export function secondsLeft(now=Date.now()):number {
 return Math.max(0,Math.ceil((Date.parse('2027-01-01T00:00:00+05:00')-now)/1000))
}
export function adventDate(n:number):string {return '2026-12-'+String(n).padStart(2,'0')}
export function draw(names:string[]):[string,string][] {
 const a=names.map(n=>n.trim())
 if(a.length<2||a.length>50||a.some(n=>!n||n.length>80)||new Set(a.map(n=>n.toLocaleLowerCase())).size!==a.length)throw new Error('invalid names')
 for(let i=a.length-1;i>0;i--){let n:number;const limit=2**32-(2**32%(i+1));do{n=crypto.getRandomValues(new Uint32Array(1))[0]}while(n>=limit);const j=n%(i+1);[a[i],a[j]]=[a[j],a[i]]}
 return a.map((n,i)=>[n,a[(i+1)%a.length]])
}
export function loadState(storageKey=STORAGE_KEY):State {
 try {
 const v=JSON.parse(localStorage.getItem(storageKey)||'null')
 if(!v||typeof v!=='object')return initial
 const strings=(a:unknown):a is string[]=>Array.isArray(a)&&a.every(x=>typeof x==='string')
 const g=v.group
 const group=g&&typeof g.name==='string'&&typeof g.budget==='number'&&strings(g.names)&&Array.isArray(g.pairs)&&g.pairs.every((p:unknown)=>strings(p)&&p.length===2)?g:null
 return {lang:['uz','ru','en'].includes(v.lang)?v.lang:'uz',group,wishes:strings(v.wishes)?v.wishes:[],opened:Array.isArray(v.opened)?Array.from(new Set<number>(v.opened.filter((n:unknown)=>typeof n==='number'&&Number.isInteger(n)&&n>=1&&n<=31))):[],capsules:Array.isArray(v.capsules)?v.capsules.filter((c:Capsule)=>c&&typeof c.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(c.date)&&typeof c.letter==='string'):[]}
 }catch{return initial}
}

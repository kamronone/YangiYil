import type {State} from './domain'
export type Theme='dark'|'light'|'system'
export type Preferences={theme:Theme;snow:boolean}
export const defaults:Preferences={theme:'dark',snow:true}
export function parsePreferences(raw:string|null):Preferences {
 try{const v=JSON.parse(raw??'null');if(!v||typeof v!=='object')return defaults;return {theme:['dark','light','system'].includes(v.theme)?v.theme:'dark',snow:typeof v.snow==='boolean'?v.snow:true}}catch{return defaults}
}
export function loadPreferences():Preferences{try{return parsePreferences(localStorage.getItem('yangiyil-preferences'))}catch{return defaults}}
export function achievements(s:State):boolean[]{return [!!s.group,s.wishes.length>=1,s.wishes.length>=5,s.opened.length>=1,s.opened.length>=7,s.capsules.length>=1]}

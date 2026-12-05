import type {Lang} from './i18n'
import type {TreeTheme} from './friendThemes'
const origin='https://yangiyil-preview.vercel.app'
export function storyMedia(lang:Lang,theme:TreeTheme,score?:number){
 if(!['uz','ru','en'].includes(lang)||!['classic','newyear','gifts'].includes(theme))throw Error('Invalid story variant')
 if(score!==undefined&&(!Number.isInteger(score)||score<0||score>10))throw Error('Invalid score')
 return origin+'/api/share/story-art/'+lang+'/'+theme+(score===undefined?'':'?score='+score)
}
export function storyParams(caption:string,link:string,premium:boolean){
 const url=new URL(link)
 if(url.origin!=='https://t.me'||url.username||url.password)throw Error('Invalid story link')
 const tail=Array.from(link)
 if(tail.length>200)throw Error('Story link too long')
 const available=Math.max(0,200-tail.length-1)
 const text=Array.from(caption).slice(0,available).join('')
 return {text:(text?text+'\n':'')+link,...(premium?{widget_link:{url:link,name:'YangiYil 2027'}}:{})}
}

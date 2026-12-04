import type {TreeTheme} from './friendThemes'
const images:Record<TreeTheme,string>={classic:'/wish-tree-empty.webp',newyear:'/api/share/theme-art/newyear?v=2',gifts:'/api/share/theme-art/gifts?v=2'}
const ornaments:Record<TreeTheme,readonly string[]>={classic:['bauble','heart','star'],newyear:['snowflake','bell','candy','pinecone'],gifts:['gift','bow','gift-tag']}
export function themeTreeSrc(theme:TreeTheme='classic'){return images[theme]??images.classic}
export function themeOrnamentSrc(id:string,theme:TreeTheme='classic'){
 const set=ornaments[theme]??ornaments.classic
 let hash=2166136261
 for(let i=0;i<id.length;i++)hash=Math.imul(hash^id.charCodeAt(i),16777619)
 return '/ornaments/'+set[(hash>>>0)%set.length]+'.svg'
}
export function guestThemeOrnament(theme:TreeTheme='classic'){return '/ornaments/'+(theme==='newyear'?'snowflake':theme==='gifts'?'gift':'bauble')+'.svg'}
const giftSlots=[[50,24],[41,35],[59,35],[36,48],[50,48],[64,48],[29,62],[43,62],[57,62],[71,62]] as const
export function giftOrnamentPosition(index:number){const [x,y]=giftSlots[((Math.floor(index)%10)+10)%10]??giftSlots[0];return {x,y}}

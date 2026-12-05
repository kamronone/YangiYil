import type {TreeTheme} from './friendThemes'
export type TreePoint={x:number;y:number}
export type GarlandSegment={from:TreePoint;control:TreePoint;to:TreePoint}
const points:readonly TreePoint[]=[
 {x:30,y:80},{x:65,y:73},{x:35,y:66},{x:62,y:59},{x:40,y:52},
 {x:59,y:45},{x:43,y:38},{x:55,y:31},{x:48,y:23}
]
export function treeApex(theme:TreeTheme):TreePoint{return {x:50,y:theme==='newyear'?2.3:5.5}}
export function quizDecorations(score:number,theme:TreeTheme){
 const n=Math.max(0,Math.min(10,Math.floor(Number.isFinite(score)?score:0)))
 const ornaments=points.slice(0,Math.min(n,9))
 const apex=treeApex(theme)
 const segments:GarlandSegment[]=ornaments.map((to,i)=>{
  const from=i===0?{x:23,y:83}:ornaments[i-1]
  return {from,to,control:{x:(from.x+to.x)/2,y:Math.max(from.y,to.y)+2.4}}
 })
 if(n===10){
  const from=ornaments[ornaments.length-1]
  segments.push({from,to:apex,control:{x:54,y:14}})
 }
 return {ornaments,segments,star:n===10,apex}
}
export function garlandPoint(s:GarlandSegment,t:number):TreePoint{
 const a=1-t
 return {x:a*a*s.from.x+2*a*t*s.control.x+t*t*s.to.x,y:a*a*s.from.y+2*a*t*s.control.y+t*t*s.to.y}
}

/** The first three cells of the published winter ornament atlas are individual baubles. */
const baubleColors:Record<TreeTheme,readonly number[]>={classic:[2,0,1,0,2,1,2,0,1],newyear:[1,2,0,1,0,2,1,2,0],gifts:[0,2,1]}
export function quizBaubleCell(index:number,theme:TreeTheme){
 const palette=baubleColors[theme]
 const safe=Number.isFinite(index)?Math.max(0,Math.floor(index)):0
 return palette[safe%palette.length]
}

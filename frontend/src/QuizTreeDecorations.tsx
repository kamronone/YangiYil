import {useEffect,useRef} from 'react'
import type {TreeTheme} from './friendThemes'
import {quizDecorations,garlandPoint} from './quizDecorations'
const ornamentSets:Record<TreeTheme,readonly string[]>={
 classic:['bauble','heart','bell','bauble','pinecone','heart','bell','bauble','snowflake'],
 newyear:['snowflake','bell','candy','pinecone','snowflake','bell','candy','pinecone','snowflake'],
 gifts:['gift','bow','gift-tag']
}
export function GoldTreeStar(){return <span className="tree-gold-star" aria-hidden="true"><i/><b/></span>}
export default function QuizTreeDecorations({score,theme}:{score:number;theme:TreeTheme}){
 const ref=useRef<HTMLCanvasElement>(null)
 const model=quizDecorations(score,theme)
 useEffect(()=>{
  const canvas=ref.current,c=canvas?.getContext('2d')
  if(!canvas||!c)return
  const w=canvas.width,h=canvas.height
  const p=(v:{x:number;y:number})=>[v.x*w/100,v.y*h/100] as const
  c.clearRect(0,0,w,h)
  c.lineCap='round';c.lineJoin='round'
  for(const s of model.segments){
   c.beginPath();c.moveTo(...p(s.from));c.quadraticCurveTo(...p(s.control),...p(s.to))
   c.shadowColor='#ffbf50';c.shadowBlur=12;c.strokeStyle='#a97320';c.lineWidth=5;c.stroke()
   c.shadowBlur=3;c.strokeStyle='#ffe09a';c.lineWidth=2.2;c.stroke()
   const count=Math.max(4,Math.ceil(Math.hypot(s.to.x-s.from.x,s.to.y-s.from.y)/4))
   for(let i=0;i<=count;i++){
    const [x,y]=p(garlandPoint(s,i/count))
    c.shadowColor='#ffcb59';c.shadowBlur=16;c.fillStyle='#ffdb83'
    c.beginPath();c.arc(x,y,4.1,0,Math.PI*2);c.fill()
    c.shadowBlur=0;c.fillStyle='#fff6d0';c.beginPath();c.arc(x,y,2.2,0,Math.PI*2);c.fill()
   }
  }
 },[score,theme])
 const set=ornamentSets[theme]
 return <div className="quiz-tree-decorations" aria-hidden="true">
 <canvas ref={ref} width={840} height={776} className="quiz-tree-garland"/>
 {model.ornaments.map((v,i)=><span key={i} className="quiz-hanging-ornament" style={{left:v.x+'%',top:v.y+'%'}}><img src={'/ornaments/'+set[i%set.length]+'.svg'} alt="" draggable={false}/></span>)}
 {model.star&&<span className="quiz-apex-star" style={{left:model.apex.x+'%',top:model.apex.y+'%'}}><GoldTreeStar/></span>}
 </div>
}

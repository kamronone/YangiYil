import type {Group} from './api'
import {canDraw} from './santaModel'
export function previousAnswer(answers:readonly number[]){
 if(!answers.length)return null
 return {answers:answers.slice(0,-1),choice:answers[answers.length-1]}
}
export function santaStage(group:Group):0|1|2{
 return group.drawn_at?2:canDraw(group)?1:0
}

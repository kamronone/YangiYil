import type {OrnamentShape} from './ornamentArt'
export type CollectionStats={wishes:number;days:number;quizzes:number;best:number;santa:number;capsules:number}
export type Rarity='common'|'rare'|'epic'|'legendary'
type Rule={id:OrnamentShape;rarity:Rarity;metric:keyof CollectionStats;target:number}
export const collectionRules:readonly Rule[]=[
 {id:'bauble',rarity:'common',metric:'wishes',target:1},
 {id:'candy',rarity:'common',metric:'days',target:1},
 {id:'heart',rarity:'rare',metric:'quizzes',target:1},
 {id:'bell',rarity:'rare',metric:'wishes',target:5},
 {id:'gift',rarity:'epic',metric:'santa',target:1},
 {id:'pinecone',rarity:'epic',metric:'capsules',target:1},
 {id:'snowflake',rarity:'epic',metric:'days',target:14},
 {id:'star',rarity:'legendary',metric:'best',target:10}
]
export function collectionProgress(stats:CollectionStats){
 return collectionRules.map(rule=>{const value=stats[rule.metric];const progress=Number.isFinite(value)?Math.max(0,Math.min(rule.target,Math.floor(value))):0;return {...rule,progress,unlocked:progress===rule.target}})
}

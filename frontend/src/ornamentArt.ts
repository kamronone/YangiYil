export const ornamentShapes=['bauble','star','gift','bell','snowflake','candy','heart','pinecone'] as const
export type OrnamentShape=typeof ornamentShapes[number]
export function ornamentShape(id:string):OrnamentShape{
 let hash=2166136261
 for(let i=0;i<id.length;i++)hash=Math.imul(hash^id.charCodeAt(i),16777619)
 return ornamentShapes[(hash>>>0)%ornamentShapes.length]
}
export function ornamentSrc(id:string){return '/ornaments/'+ornamentShape(id)+'.svg'}

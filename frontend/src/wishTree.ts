export const treePositions=[[48,25],[39,36],[60,37],[34,49],[67,50],[48,47],[26,64],[73,64],[37,72],[62,73],[49,60],[48,78]] as const
export function visibleWishes(wishes:readonly string[],page=0){
 const end=Math.max(0,wishes.length-Math.max(0,Math.floor(page))*treePositions.length)
 const start=Math.max(0,end-treePositions.length)
 return wishes.slice(start,end).map((text,i)=>({text,index:start+i,x:treePositions[i][0],y:treePositions[i][1]}))
}

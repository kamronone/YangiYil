// Positions are percentages of the undecorated tree's fixed 420:388 scene.
export const treePositions=[[48,25],[41,36],[59,37],[35,49],[65,50],[50,47],[29,64],[70,64],[38,74],[62,74],[50,62],[50,80]] as const
export const ornamentKinds=['red','gold','green','gold','red','green','red','gold','green','red','gold','green'] as const
export function visibleWishes(wishes:readonly string[],page=0){
 const end=Math.max(0,wishes.length-Math.max(0,Math.floor(page))*treePositions.length)
 const start=Math.max(0,end-treePositions.length)
 return wishes.slice(start,end).map((text,i)=>({text,index:start+i,x:treePositions[i][0],y:treePositions[i][1],kind:ornamentKinds[i]}))
}

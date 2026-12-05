export function sharedTreeLaunch(start?:string){
 const match=/^shared_([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(start??'')
 return match?.[1].toLowerCase()??''
}
export const sharedSlots=[[50,20],[40,33],[60,33],[31,47],[50,47],[69,47],[24,62],[41,62],[59,62],[76,62],[33,76],[66,76]] as const
export const ornamentKinds=['bauble','star','heart'] as const
export type OrnamentKind=typeof ornamentKinds[number]

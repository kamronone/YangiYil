import {commandPage} from './commandPage'
import {friendLaunch} from './friendLaunch'
import {readInvite} from './invite'
// Only fixed code chunks are warmed. Launch hints confer no authorization.
export const routeLoaders={
 shared:()=>import('./SharedTrees'),
 predictions:()=>import('./Predictions'),
 cards:()=>import('./Postcards'),
 games:()=>import('./Games'),
 friends:()=>import('./Friends'),
 guest:()=>import('./GuestControls'),
 cloud:()=>import('./Cloud'),
 admin:()=>import('./AdminPanel'),
 tree:()=>import('./CloudWishTree'),
 santa:()=>import('./CloudSanta'),
 advent:()=>import('./CloudAdvent'),
 capsule:()=>import('./CloudCapsule'),
 settings:()=>import('./Settings'),
 awards:()=>import('./Settings').then(m=>({default:m.Awards}))
}
export function initialRouteHints(init:string,search:string):string[]{
 const start=new URLSearchParams(init).get('start_param')||''
 if(friendLaunch('',search,start))return ['friends','guest']
 if(start.startsWith('santa_')&&readInvite('#invite='+start.slice(6)))return ['santa']
 const page=commandPage(start)
 return page==='home'?[]:[page]
}
export function warmRoute(page:string){
 if(!Object.prototype.hasOwnProperty.call(routeLoaders,page))return
 void routeLoaders[page as keyof typeof routeLoaders]().catch(()=>{})
}

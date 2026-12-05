import {sharedTreeLaunch} from './sharedTreeModel'
const pages=['tree','friends','santa','advent','capsule','games','cards','predictions','shared'] as const
type Section=typeof pages[number]
export function commandPage(start?:string):Section|'home'{
 if(sharedTreeLaunch(start))return 'shared'
 const page=start?.startsWith('page_')?start.slice(5):''
 return pages.includes(page as Section)?page as Section:'home'
}

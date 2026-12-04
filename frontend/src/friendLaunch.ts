export function friendInvite(hash:string){const m=/^#friends=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(hash);return m?.[1]??''}
export function friendLaunch(hash:string,search:string,start?:string){
 const direct=friendInvite(hash)
 if(direct)return direct
 const param=start||new URLSearchParams(search).get('tgWebAppStartParam')||''
 return param.startsWith('friends_')?friendInvite('#friends='+param.slice(8)):''
}

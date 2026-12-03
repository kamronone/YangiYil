const valid=/^[A-Za-z0-9_-]{32,128}$/
export function readInvite(hash:string):string {
 const value=new URLSearchParams(hash.replace(/^#/,'')).get('invite')??''
 return valid.test(value)?value:''
}
export function inviteLink(origin:string,token:string):string{
 if(!valid.test(token))throw new Error('Invalid invite')
 const url=new URL('/',origin)
 if(url.protocol!=='https:'&&url.hostname!=='localhost'&&url.hostname!=='127.0.0.1')throw new Error('HTTPS required')
 url.hash='invite='+encodeURIComponent(token)
 return url.toString()
}

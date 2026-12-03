import {api} from './api'
import type {Session} from './api'
type Options={challenge_id:string;options:Record<string,unknown>}
export function decode64(value:string):ArrayBuffer{
 const raw=atob(value.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(value.length/4)*4,'='))
 const buffer=new ArrayBuffer(raw.length);const bytes=new Uint8Array(buffer)
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
 return buffer
}
export function encode64(value:ArrayBuffer):string{
 return btoa(String.fromCharCode(...new Uint8Array(value))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
}
export function supported():boolean{return window.isSecureContext&&typeof PublicKeyCredential!=='undefined'&&!!navigator.credentials}
type Descriptor=Omit<PublicKeyCredentialDescriptor,'id'>&{id:string}
type CreateJSON=Omit<PublicKeyCredentialCreationOptions,'challenge'|'user'|'excludeCredentials'>&{challenge:string;user:Omit<PublicKeyCredentialUserEntity,'id'>&{id:string};excludeCredentials?:Descriptor[]}
type GetJSON=Omit<PublicKeyCredentialRequestOptions,'challenge'|'allowCredentials'>&{challenge:string;allowCredentials?:Descriptor[]}
export async function registerPasskey(token:string){
 const data=await api<Options>('/api/auth/passkeys/register/options',token,'POST')
 const o=data.options as unknown as CreateJSON
 const credential=await navigator.credentials.create({publicKey:{...o,challenge:decode64(o.challenge),user:{...o.user,id:decode64(o.user.id)},excludeCredentials:o.excludeCredentials?.map(d=>({...d,id:decode64(d.id)}))}})
 if(!(credential instanceof PublicKeyCredential)||!(credential.response instanceof AuthenticatorAttestationResponse))throw Error('Invalid credential')
 const r=credential.response
 return api('/api/auth/passkeys/register/verify',token,'POST',{challenge_id:data.challenge_id,credential:{id:credential.id,rawId:encode64(credential.rawId),type:credential.type,response:{clientDataJSON:encode64(r.clientDataJSON),attestationObject:encode64(r.attestationObject),transports:r.getTransports?.()??[]},clientExtensionResults:credential.getClientExtensionResults()}})
}
export async function loginPasskey(){
 const data=await api<Options>('/api/auth/passkeys/login/options',undefined,'POST')
 const o=data.options as unknown as GetJSON
 const credential=await navigator.credentials.get({publicKey:{...o,challenge:decode64(o.challenge),allowCredentials:o.allowCredentials?.map(d=>({...d,id:decode64(d.id)}))}})
 if(!(credential instanceof PublicKeyCredential)||!(credential.response instanceof AuthenticatorAssertionResponse))throw Error('Invalid credential')
 const r=credential.response
 return api<Session>('/api/auth/passkeys/login/verify',undefined,'POST',{challenge_id:data.challenge_id,credential:{id:credential.id,rawId:encode64(credential.rawId),type:credential.type,response:{clientDataJSON:encode64(r.clientDataJSON),authenticatorData:encode64(r.authenticatorData),signature:encode64(r.signature),userHandle:r.userHandle?encode64(r.userHandle):null},clientExtensionResults:credential.getClientExtensionResults()}})
}

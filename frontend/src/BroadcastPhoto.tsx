import {useState} from 'react'
import {api} from './api'

export async function prepareBroadcastPhoto(file:File):Promise<string>{
 if(file.size>15*1024*1024||file.size===0)throw new Error('Photo size')
 const src=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>typeof reader.result==='string'?resolve(reader.result):reject(new Error('Photo read'));reader.onerror=()=>reject(new Error('Photo read'));reader.readAsDataURL(file)})
 const image=await new Promise<HTMLImageElement>((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(new Error('Unsupported photo'));im.src=src})
 if(!image.naturalWidth||!image.naturalHeight||Math.max(image.naturalWidth,image.naturalHeight)/Math.min(image.naturalWidth,image.naturalHeight)>20)throw new Error('Photo dimensions')
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
 if(!ctx)throw new Error('Canvas unavailable')
 for(const size of [1200,1000,800,640]){
  const scale=Math.min(1,size/Math.max(image.naturalWidth,image.naturalHeight))
  canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale))
  ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height)
  for(const quality of [.86,.74,.62,.48,.35]){
   const url=canvas.toDataURL('image/jpeg',quality)
   const encoded=url.slice('data:image/jpeg;base64,'.length)
   if(url.startsWith('data:image/jpeg;base64,')&&encoded.length<=240000)return encoded
  }
 }
 throw new Error('Photo too large')
}

export function SavedBroadcastPhoto({id,token,label,errorLabel}:{id:string;token:string;label:string;errorLabel:string}){
 const [image,setImage]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(false)
 async function load(){if(busy)return;setBusy(true);setError(false);try{const r=await api<{jpeg:string}>('/api/admin/broadcasts/'+id+'/photo',token);setImage(r.jpeg)}catch{setError(true)}finally{setBusy(false)}}
 return image?<img className="dashboard-broadcast-photo" src={'data:image/jpeg;base64,'+image} alt={label}/>:<><button type="button" disabled={busy} onClick={()=>void load()}>{label}</button>{error&&<small role="alert" className="error">{errorLabel}</small>}</>
}

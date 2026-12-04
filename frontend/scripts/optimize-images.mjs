import {readFile,writeFile,readdir,rename} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {deflateSync,inflateSync,constants} from 'node:zlib'

const signature=Buffer.from([137,80,78,71,13,10,26,10])
const maxRaw=32*1024*1024
function crc32(bytes){
 let crc=0xffffffff
 for(const byte of bytes){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
 return (crc^0xffffffff)>>>0
}
export function chunk(type,data){
 const name=Buffer.from(type,'ascii')
 const result=Buffer.alloc(data.length+12)
 result.writeUInt32BE(data.length,0);name.copy(result,4);data.copy(result,8)
 result.writeUInt32BE(crc32(result.subarray(4,8+data.length)),8+data.length)
 return result
}
export function optimizePng(source){
 if(!source.subarray(0,8).equals(signature))throw Error('Invalid PNG signature')
 const chunks=[];let offset=8
 while(offset+12<=source.length){
  const length=source.readUInt32BE(offset),end=offset+12+length
  if(end>source.length)throw Error('Truncated PNG')
  const type=source.toString('ascii',offset+4,offset+8),data=source.subarray(offset+8,end-4)
  if(crc32(source.subarray(offset+4,end-4))!==source.readUInt32BE(end-4))throw Error('PNG CRC mismatch')
  chunks.push({type,data,raw:source.subarray(offset,end)})
  offset=end
  if(type==='IEND')break
 }
 if(offset!==source.length||chunks[0]?.type!=='IHDR'||chunks.at(-1)?.type!=='IEND')throw Error('Invalid PNG structure')
 // Animated PNGs and very large inputs remain untouched.
 if(chunks.some(c=>['acTL','fcTL','fdAT'].includes(c.type)))return source
 const first=chunks.findIndex(c=>c.type==='IDAT'),last=chunks.findLastIndex(c=>c.type==='IDAT')
 if(first<0||chunks.slice(first,last+1).some(c=>c.type!=='IDAT'))throw Error('Invalid IDAT sequence')
 const data=Buffer.concat(chunks.slice(first,last+1).map(c=>c.data))
 let raw
 try{raw=inflateSync(data,{maxOutputLength:maxRaw})}catch(e){if(e.code==='ERR_BUFFER_TOO_LARGE')return source;throw e}
 let best=data
 for(const strategy of [constants.Z_DEFAULT_STRATEGY,constants.Z_FILTERED,constants.Z_RLE]){
  const candidate=deflateSync(raw,{level:9,strategy})
  if(candidate.length<best.length)best=candidate
 }
 if(!inflateSync(best,{maxOutputLength:maxRaw}).equals(raw))throw Error('Lossless verification failed')
 const next=Buffer.concat([signature,...chunks.slice(0,first).map(c=>c.raw),chunk('IDAT',best),...chunks.slice(last+1).map(c=>c.raw)])
 return next.length<source.length?next:source
}
async function walk(dir){
 const entries=await readdir(dir,{withFileTypes:true})
 const files=[]
 for(const e of entries){const path=join(dir,e.name);if(e.isDirectory())files.push(...await walk(path));else if(e.isFile()&&/\.(png|webp|jpg|jpeg|svg)$/i.test(e.name))files.push(path)}
 return files.sort()
}
async function main(){
 const [dir,flag]=process.argv.slice(2)
 if(!dir||(flag&&flag!=='--audit'))throw Error('Usage: node scripts/optimize-images.mjs dist | public --audit')
 const audit=flag==='--audit',root=resolve(dir)
 // Prevent accidental modification of source artwork; only generated dist may be rewritten.
 if(!audit&&root!==resolve('dist'))throw Error('Optimization writes are restricted to frontend/dist')
 let before=0,after=0,changed=0
 for(const path of await walk(root)){
  const source=await readFile(path)
  const result=!audit&&path.toLowerCase().endsWith('.png')?optimizePng(source):source
  before+=source.length;after+=result.length
  if(result.length<source.length){const temp=path+'.optimized-tmp';await writeFile(temp,result);await rename(temp,path);changed++}
  console.log(path.slice(root.length+1)+': '+source.length+' -> '+result.length+' bytes')
 }
 console.log(JSON.stringify({mode:audit?'audit':'lossless-png',before,after,saved:before-after,changed}))
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error(e.message);process.exitCode=1})

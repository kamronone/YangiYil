import test from 'node:test'
import assert from 'node:assert/strict'
import {deflateSync} from 'node:zlib'
import {chunk,optimizePng} from './optimize-images.mjs'
const signature=Buffer.from([137,80,78,71,13,10,26,10])
function png(animated=false){
 const header=Buffer.alloc(13);header.writeUInt32BE(32,0);header.writeUInt32BE(32,4);header[8]=8;header[9]=6
 const pixels=Buffer.alloc(32*(32*4+1),0)
 return Buffer.concat([signature,chunk('IHDR',header),...(animated?[chunk('acTL',Buffer.from([0,0,0,1,0,0,0,0]))]:[]),chunk('tEXt',Buffer.from('Note\0Preserve')),chunk('IDAT',deflateSync(pixels,{level:0})),chunk('IEND',Buffer.alloc(0))])
}
test('compresses transparent PNG without changing metadata or enlarging it',()=>{
 const original=png(),next=optimizePng(original)
 assert.ok(next.length<original.length)
 assert.ok(next.includes(Buffer.from('Note\0Preserve')))
 assert.deepEqual(optimizePng(next),next)
})
test('leaves animated PNG untouched',()=>{const original=png(true);assert.deepEqual(optimizePng(original),original)})
test('rejects corrupted PNG',()=>{const original=png();original[30]^=1;assert.throws(()=>optimizePng(original),/CRC/)})

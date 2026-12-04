import {describe,it,expect} from 'vitest'
import {ornamentShapes,ornamentShape,ornamentSrc} from './ornamentArt'
describe('ornament artwork',()=>{
 it('has eight unique shapes',()=>expect(new Set(ornamentShapes).size).toBe(8))
 it('assigns a stable shape by record ID rather than list position',()=>{const id='12345678-1234-1234-1234-123456789abc';expect(ornamentShape(id)).toBe(ornamentShape(id));expect(ornamentSrc(id)).toBe('/ornaments/'+ornamentShape(id)+'.svg')})
 it('uses all eight shapes over a representative sequence',()=>{expect(new Set(Array.from({length:100},(_,i)=>ornamentShape('test-'+i))).size).toBe(8)})
 it('never interprets arbitrary IDs as a path',()=>expect(ornamentSrc('../../unknown')).toMatch(/^\/ornaments\/[a-z]+\.svg$/))
})

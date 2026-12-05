import {describe,it,expect} from 'vitest'
import {postcardText,postcardLink,postcardShareUrl} from './postcardModel'
describe('greeting cards',()=>{
 it('normalizes whitespace and limits Unicode codepoints',()=>{expect(postcardText('  A\n B  🎄 ',4)).toBe('A B ');expect(postcardText('🎄🎁',1)).toBe('🎄')})
 it('shares a safe editor deep link',()=>{expect(postcardLink('https://evil.example')).toBe('https://t.me/YangiYil202Bot?startapp=page_cards');const url=new URL(postcardShareUrl('YangiYil202Bot','Happy & safe!'));expect(url.searchParams.get('text')).toBe('Happy & safe!');expect(url.searchParams.get('url')).toBe(postcardLink('YangiYil202Bot'))})
})

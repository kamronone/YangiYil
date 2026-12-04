import {describe,it,expect} from 'vitest'
import {miniAppLink} from './api'
describe('Telegram-only launch links',()=>{
 it('accepts real bot username syntax',()=>{expect(miniAppLink('AbBot')).toBe('https://t.me/AbBot?startapp');expect(miniAppLink('YangiYilTestBot','santa_123')).toBe('https://t.me/YangiYilTestBot?startapp=santa_123')})
 it('rejects external links and invalid start parameters',()=>{for(const name of ['','bad/path','https://evil.test','abc','@YangiYilTestBot'])expect(miniAppLink(name)).toBe('');expect(miniAppLink('AbBot','x&y')).toBe('')})
})

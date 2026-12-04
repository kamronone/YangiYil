import {describe,it,expect} from 'vitest'
import {miniAppLink,openGuestFullscreen} from './api'
describe('Telegram-only launch links',()=>{
 it('accepts real bot username syntax',()=>{expect(miniAppLink('AbBot')).toBe('https://t.me/AbBot?startapp');expect(miniAppLink('YangiYilTestBot','santa_123')).toBe('https://t.me/YangiYilTestBot?startapp=santa_123')})
 it('rejects external links and invalid start parameters',()=>{for(const name of ['','bad/path','https://evil.test','abc','@YangiYilTestBot'])expect(miniAppLink(name)).toBe('');expect(miniAppLink('AbBot','x&y')).toBe('')})
})

describe('Guest fullscreen',()=>{
 it('requests fullscreen on supported Telegram clients',()=>{
  const calls:string[]=[]
  expect(openGuestFullscreen({initData:'signed',ready:()=>{},expand:()=>calls.push('expand'),requestFullscreen:()=>calls.push('fullscreen'),isVersionAtLeast:()=>true})).toBe(true)
  expect(calls).toEqual(['expand','fullscreen'])
 })
 it('falls back to expanded mode on older clients',()=>{
  const calls:string[]=[]
  expect(openGuestFullscreen({initData:'signed',ready:()=>{},expand:()=>calls.push('expand'),requestFullscreen:()=>calls.push('fullscreen'),isVersionAtLeast:()=>false})).toBe(false)
  expect(calls).toEqual(['expand'])
 })
 it('does not request fullscreen twice or outside Telegram',()=>{
  const calls:string[]=[]
  expect(openGuestFullscreen({initData:'signed',ready:()=>{},isFullscreen:true,requestFullscreen:()=>calls.push('fullscreen')})).toBe(false)
  expect(openGuestFullscreen(undefined)).toBe(false)
  expect(openGuestFullscreen({initData:'',ready:()=>{},requestFullscreen:()=>calls.push('fullscreen')})).toBe(false)
  expect(calls).toEqual([])
 })
 it('keeps the app usable when fullscreen is refused',()=>{
  expect(openGuestFullscreen({initData:'signed',ready:()=>{},requestFullscreen:()=>{throw Error('unsupported')}})).toBe(false)
 })
})

import {bellMelody,noteFrequency} from './guestAudio'
describe('Guest holiday music',()=>{
 it('uses valid MIDI pitches and positive beat lengths',()=>{expect(bellMelody.length).toBeGreaterThan(40);expect(bellMelody.every(([pitch,beats])=>(pitch===0||pitch>=60&&pitch<=72)&&beats>0)).toBe(true)})
 it('tunes notes with standard A440',()=>{expect(noteFrequency(69)).toBe(440);expect(noteFrequency(81)).toBe(880)})
})

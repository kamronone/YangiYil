import {describe,it,expect} from 'vitest'
import {canDraw,canInvite,santaInviteCode} from './santaModel'
import type {Group} from './api'
const group:Group={id:'g',name:'New year',budget:100000,drawn_at:null,is_owner:true,member_count:2}
describe('cloud santa',()=>{
 it('allows only an owner to draw before completion with 2–50 members',()=>{expect(canDraw(group)).toBe(true);expect(canDraw({...group,is_owner:false})).toBe(false);expect(canDraw({...group,drawn_at:'2026-12-04'})).toBe(false);expect(canDraw({...group,member_count:1})).toBe(false);expect(canDraw({...group,member_count:51})).toBe(false)})
 it('hides invitation actions for full, completed or non-owner groups',()=>{expect(canInvite(group)).toBe(true);expect(canInvite({...group,member_count:50})).toBe(false);expect(canInvite({...group,is_owner:false})).toBe(false);expect(canInvite({...group,drawn_at:'2026-12-04'})).toBe(false)})
 it('accepts a raw code or Telegram Mini App link only',()=>{const code='a'.repeat(43);expect(santaInviteCode(code)).toBe(code);expect(santaInviteCode('https://t.me/YangiYilTestBot?startapp=santa_'+code)).toBe(code);expect(santaInviteCode('https://evil.example/YangiYilTestBot?startapp=santa_'+code)).toBe('');expect(santaInviteCode('https://t.me/YangiYilTestBot?startapp=friends_'+code)).toBe('')})
})

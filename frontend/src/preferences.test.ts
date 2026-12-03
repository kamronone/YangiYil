import {describe,it,expect} from 'vitest'
import {parsePreferences,achievements} from './preferences'
import {initial} from './domain'
import {inviteLink,readInvite} from './invite'
describe('settings and invites',()=>{
 it('validates saved preferences',()=>{expect(parsePreferences('{"theme":"light","snow":false}')).toEqual({theme:'light',snow:false});expect(parsePreferences('{"theme":"invalid","snow":"no"}')).toEqual({theme:'dark',snow:true});expect(parsePreferences('broken')).toEqual({theme:'dark',snow:true})})
 it('calculates local achievement milestones',()=>{expect(achievements(initial)).toEqual([false,false,false,false,false,false]);expect(achievements({...initial,wishes:['a','b','c','d','e'],opened:[1,2,3,4,5,6,7]})).toEqual([false,true,true,true,true,false])})
 it('keeps invitation tokens in the fragment',()=>{const token='A'.repeat(43);const link=new URL(inviteLink('https://example.com',token));expect(link.search).toBe('');expect(readInvite(link.hash)).toBe(token);expect(readInvite('#invite=bad')).toBe('')})
})

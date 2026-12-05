import {describe,it,expect} from 'vitest'
import {commandPage} from './commandPage'
describe('command navigation',()=>{
 it('opens allowed sections',()=>{for(const page of ['tree','friends','santa','advent','capsule','games','cards','predictions','shared'])expect(commandPage('page_'+page)).toBe(page)})
 it('never opens privileged or arbitrary screens',()=>{for(const value of [undefined,'page_admin','page_cloud','page_settings','page_https://example.org','friends_invalid'])expect(commandPage(value)).toBe('home')})
})

it('accepts only valid shared tree UUID launches',()=>{expect(commandPage('shared_00000000-0000-4000-8000-000000000001')).toBe('shared');expect(commandPage('shared_bad')).toBe('home')})

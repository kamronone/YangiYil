import {describe,it,expect} from 'vitest'
import {commandPage} from './commandPage'
describe('command navigation',()=>{
 it('opens allowed sections',()=>{for(const page of ['tree','friends','santa','advent','capsule','games','cards','predictions'])expect(commandPage('page_'+page)).toBe(page)})
 it('never opens privileged or arbitrary screens',()=>{for(const value of [undefined,'page_admin','page_cloud','page_settings','page_https://example.org','friends_invalid'])expect(commandPage(value)).toBe('home')})
})

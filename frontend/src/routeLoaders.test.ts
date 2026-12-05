import {describe,it,expect} from 'vitest'
import {initialRouteHints} from './routeLoaders'
describe('startup route hints',()=>{
 it('warms no feature on home',()=>expect(initialRouteHints('','')).toEqual([]))
 it('warms only the chosen command route',()=>expect(initialRouteHints('start_param=page_games','')).toEqual(['games']))
 it('warms shared tree invitations',()=>expect(initialRouteHints('start_param=shared_00000000-0000-4000-8000-000000000001','')).toEqual(['shared']))
 it('warms the prediction route',()=>expect(initialRouteHints('start_param=page_predictions','')).toEqual(['predictions']))
 it('warms the greeting card route',()=>expect(initialRouteHints('start_param=page_cards','')).toEqual(['cards']))
 it('warms valid friend invitation and guest controls',()=>expect(initialRouteHints('start_param=friends_00000000-0000-4000-8000-000000000001','')).toEqual(['friends','guest']))
 it('ignores invalid paths and privileged route hints',()=>{for(const hint of ['page_admin','page_cloud','page___proto__','friends_bad','https://example.com'])expect(initialRouteHints('start_param='+encodeURIComponent(hint),'')).toEqual([])})
})

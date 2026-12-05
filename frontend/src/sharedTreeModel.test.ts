import {describe,it,expect} from 'vitest'
import {sharedTreeLaunch,sharedSlots} from './sharedTreeModel'
describe('shared tree links',()=>{it('accepts only a UUID capability',()=>{expect(sharedTreeLaunch('shared_00000000-0000-4000-8000-000000000001')).toBe('00000000-0000-4000-8000-000000000001');for(const s of ['shared_../admin','shared_bad','page_admin','shared_00000000-0000-4000-8000-000000000001?x=1'])expect(sharedTreeLaunch(s)).toBe('')});it('provides distinct visible positions',()=>expect(new Set(sharedSlots.map(s=>s.join(','))).size).toBe(sharedSlots.length))})

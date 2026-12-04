import {it,expect} from 'vitest'
import {themeTreeSrc,themeOrnamentSrc,guestThemeOrnament,giftOrnamentPosition} from './themeArt'
import {themes} from './friendThemes'
it('uses distinct trees and disjoint ornament sets for each theme',()=>{
 expect(new Set(themes.map(themeTreeSrc)).size).toBe(3)
 const sets=themes.map(t=>new Set(Array.from({length:100},(_,i)=>themeOrnamentSrc('friend-'+i,t))))
 expect(sets.map(s=>s.size)).toEqual([3,4,3])
 for(let i=0;i<sets.length;i++)for(let j=i+1;j<sets.length;j++)expect([...sets[i]].some(v=>sets[j].has(v))).toBe(false)
 expect(new Set(themes.map(guestThemeOrnament)).size).toBe(3)
})
it('gives gifts ten unique slots independent of score',()=>{const slots=Array.from({length:10},(_,i)=>giftOrnamentPosition(i));expect(new Set(slots.map(v=>v.x+':'+v.y)).size).toBe(10);expect(giftOrnamentPosition(10)).toEqual(slots[0])})

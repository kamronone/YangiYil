import {describe,it,expect} from 'vitest'
import {storyMedia,storyParams} from './storyModel'
const link='https://t.me/YangiYil202Bot?startapp=page_cards'
describe('story sharing',()=>{
 it('uses public HTTPS art and only finite variants',()=>{expect(storyMedia('uz','classic',10)).toBe('https://yangiyil-preview.vercel.app/api/share/story-art/uz/classic?score=10');expect(()=>storyMedia('ru','gifts',11)).toThrow();expect(storyMedia('en','newyear')).not.toContain('?')})
 it('preserves link and fits the free caption limit',()=>{const p=storyParams('🎄'.repeat(250),link,false);expect(Array.from(p.text).length).toBeLessThanOrEqual(200);expect(p.text.endsWith(link)).toBe(true);expect(p).not.toHaveProperty('widget_link')})
 it('adds a link sticker only for premium',()=>{expect(storyParams('Hi',link,true).widget_link?.url).toBe(link);expect(()=>storyParams('Hi','https://example.org',true)).toThrow()})
})

import {it,expect} from 'vitest'
import {themeQuestions,themeGuestQuestion,normalizeGifts,validGifts} from './friendThemes'
it('keeps ten aligned four-choice questions in both quiz themes and all languages',()=>{for(const theme of ['classic','newyear'] as const)for(const lang of ['ru','uz','en'] as const){const q=themeQuestions(theme,lang);expect(q).toHaveLength(10);expect(q.every(v=>v.length===5)).toBe(true);expect(q.every((_,i)=>!!themeGuestQuestion(theme,lang,i))).toBe(true)}})
it('validates two to four distinct gifts',()=>{expect(normalizeGifts([' Book ','','Tea',' '])).toEqual(['Book','Tea']);expect(validGifts(['Book','Tea'])).toBe(true);expect(validGifts(['Book','book'])).toBe(false);expect(validGifts(['Book'])).toBe(false);expect(validGifts(['a','b','c','d','e'])).toBe(false)})

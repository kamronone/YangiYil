import {it,expect} from 'vitest'
import {themeQuestions,themeGuestQuestion,themeAnswerArtwork,normalizeGifts,validGifts} from './friendThemes'
it('keeps ten aligned four-choice questions in both quiz themes and all languages',()=>{for(const theme of ['classic','newyear'] as const)for(const lang of ['ru','uz','en'] as const){const q=themeQuestions(theme,lang);expect(q).toHaveLength(10);expect(q.every(v=>v.length===5)).toBe(true);expect(q.every((_,i)=>!!themeGuestQuestion(theme,lang,i))).toBe(true)}})
it('validates two to four distinct gifts',()=>{expect(normalizeGifts([' Book ','','Tea',' '])).toEqual(['Book','Tea']);expect(validGifts(['Book','Tea'])).toBe(true);expect(validGifts(['Book','book'])).toBe(false);expect(validGifts(['Book'])).toBe(false);expect(validGifts(['a','b','c','d','e'])).toBe(false)})

it('shows distinct illustrations for all four answers in every winter and classic question',()=>{
 for(const theme of ['classic','newyear'] as const)for(let q=0;q<10;q++){
  const arts=Array.from({length:4},(_,i)=>themeAnswerArtwork(theme,q,i))
  expect(arts.every(Boolean)).toBe(true)
  expect(new Set(arts.map(a=>a?.kind+':'+a?.position)).size).toBe(4)
 }
 expect(themeAnswerArtwork('newyear',7,0)?.kind).toBe('premium-wish')
 expect(themeAnswerArtwork('newyear',7,1)?.kind).toBe('premium-hug')
 expect(themeAnswerArtwork('newyear',10,0)).toBeNull()
 expect(themeAnswerArtwork('newyear',0,4)).toBeNull()
 expect(themeAnswerArtwork('gifts',0,0)).toBeNull()
})

it('maps all eight premium raster illustrations to their correct answer indices',()=>{
 for(const [q,names] of [[0,['olivier','plov','mandarins','cake']],[7,['wish','hug','call','fireworks']]] as const)names.forEach((n,i)=>expect(themeAnswerArtwork('newyear',q,i)).toEqual({kind:'premium-'+n,position:'50% 50%'}))
})

it('maps the sixteen winter atlas choices to their own cells',()=>{
 for(let q=1;q<=4;q++)for(let i=0;i<4;i++)expect(themeAnswerArtwork('newyear',q,i)).toEqual({kind:'premium-row-'+q,position:(i/3*100)+'% 50%'})
})

it('reuses the classic music raster for the festive pop music answer',()=>{
 expect(themeAnswerArtwork('newyear',6,1)).toEqual(themeAnswerArtwork('classic',8,0))
})
it('maps all seven final raster cells to their correct answer indices',()=>{
 const pairs=[[5,1],[5,2],[5,3],[6,0],[6,2],[6,3],[8,0]]
 pairs.forEach(([q,i],cell)=>expect(themeAnswerArtwork('newyear',q,i)).toEqual({kind:'premium-final',position:(cell%4/3*100)+'% '+(Math.floor(cell/4)*100)+'%'}))
})
it('uses raster artwork for every winter answer and preserves travel and health semantics',()=>{
 for(let q=0;q<10;q++)for(let i=0;i<4;i++){
  const art=themeAnswerArtwork('newyear',q,i)
  expect(art).not.toBeNull()
  expect(art?.kind).toMatch(/^(premium-|set-)/)
 }
 expect(themeAnswerArtwork('newyear',9,0)).toEqual(themeAnswerArtwork('classic',9,0))
 expect(themeAnswerArtwork('newyear',9,2)).toEqual(themeAnswerArtwork('classic',9,2))
})

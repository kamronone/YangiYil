import {describe,it,expect} from 'vitest'
import {newDeck,symbols,isMatch} from './games'
describe('memory game',()=>{
 it('creates exactly two of every symbol',()=>{const deck=newDeck();expect(deck).toHaveLength(16);for(const symbol of symbols)expect(deck.filter(s=>s===symbol)).toHaveLength(2)})
 it('rejects identical and invalid indexes',()=>{const deck=['a','a','b'];expect(isMatch(deck,0,1)).toBe(true);expect(isMatch(deck,0,0)).toBe(false);expect(isMatch(deck,0,2)).toBe(false);expect(isMatch(deck,-1,5)).toBe(false)})
})

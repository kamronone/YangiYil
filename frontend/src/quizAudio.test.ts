import {describe,it,expect} from 'vitest'
import {quizSoundForAnswer,setQuizSoundEnabled,unlockQuizSound,playQuizSound} from './quizAudio'
describe('optional quiz audio',()=>{
 it('plays victory only for the final perfect answer',()=>{
  expect(quizSoundForAnswer(true,true,10)).toBe('victory')
  expect(quizSoundForAnswer(true,false,9)).toBe('correct')
  expect(quizSoundForAnswer(true,true,8)).toBe('correct')
  expect(quizSoundForAnswer(false,true,9)).toBe('wrong')
  expect(quizSoundForAnswer(undefined,false,0)).toBeNull()
 })
 it('is harmless without opt-in or browser audio support',()=>{
  setQuizSoundEnabled(false)
  expect(()=>unlockQuizSound()).not.toThrow()
  expect(()=>playQuizSound('victory')).not.toThrow()
  setQuizSoundEnabled(true)
  expect(()=>unlockQuizSound()).not.toThrow()
  expect(()=>playQuizSound('correct')).not.toThrow()
  setQuizSoundEnabled(false)
 })
})

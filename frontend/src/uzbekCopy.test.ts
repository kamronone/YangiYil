import {describe,it,expect} from 'vitest'
import {translations} from './i18n'
import {questions} from './friendQuiz'
import {adventTasks} from './adventTasks'
const oldLetters=/sh|ch|g[ʻʼ‘’']/i
describe('project Uzbek copy',()=>{
 it('uses agreed letters in the main dictionary',()=>{for(const value of Object.values(translations.uz)){for(const phrase of typeof value==='string'?[value]:value)expect(phrase).not.toMatch(oldLetters)}})
 it('uses the same orthography in all quiz choices',()=>{for(const question of questions.uz)for(const phrase of question)expect(phrase).not.toMatch(oldLetters)})
 it('uses the same orthography in every Advent task',()=>{expect(adventTasks.uz).toHaveLength(31);for(const phrase of adventTasks.uz)expect(phrase).not.toMatch(oldLetters)})
})

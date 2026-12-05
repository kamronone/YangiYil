import type {TreeTheme} from './friendThemes'
import {quizDecorations} from './quizDecorations'
import type {Lang} from './i18n'
const labels={
 ru:{result:'Мой результат',invite:'Кто знает меня лучше всех?',challenge:'Пройди тест и укрась ёлку!',matched:'Совпадений',friend:'Ёлка друга'},
 uz:{result:'Mening natijam',invite:'Meni kim yaxşiroq biladi?',challenge:'Testdan oʻting va arçani bezang!',matched:'Mos javoblar',friend:'Doʻst arçasi'},
 en:{result:'My result',invite:'Who knows me best?',challenge:'Take the quiz and decorate the tree!',matched:'Matching answers',friend:'Friend’s tree'}
}
export function avatarInitials(name:string){
 const words=name.trim().split(/\s+/u).filter(Boolean)
 if(!words.length)return '?'
 return words.slice(0,2).map(word=>Array.from(word)[0]??'').join('').toUpperCase()
}
export function friendCardText(lang:Lang,owner:string,score?:number){
 const t=labels[lang]
 return score===undefined?{headline:t.invite,detail:t.challenge,share:owner+' · '+t.invite+'\n'+t.challenge}:{headline:t.result+' · '+score+'/10',detail:t.friend+' · '+owner,share:t.result+' · '+score+'/10\n'+t.friend+' · '+owner+'\n'+t.challenge}
}
export function friendTelegramShare(link:string,text:string){
 return 'https://t.me/share/url?url='+encodeURIComponent(link)+'&text='+encodeURIComponent(text)
}

// Result artwork reflects the participant's score, never the number of friends.
export function resultCardDecorations(score:number|undefined,theme:TreeTheme){return quizDecorations(score??0,theme)}

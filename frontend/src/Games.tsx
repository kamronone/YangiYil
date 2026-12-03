import {useEffect,useState} from 'react'
import type {Lang} from './i18n'
import {newDeck,isMatch,symbols} from './games'
import {HolidayIcon,SectionIntro,Mascot} from './HolidayArt'
const gameIcons=['santa','tree','advent','awards','cloud','home','capsule','games'] as const
const copy={
ru:{title:'Новогодние игры',memory:'Найди пару',quiz:'Зимняя викторина',moves:'Ходы',restart:'Заново',won:'Все пары найдены!',card:'Карточка',next:'Далее',score:'Результат',questions:[['Сколько месяцев в году?','12','10','13'],['Какого числа начинается новый год?','1 января','31 декабря','1 февраля'],['Сколько дней в декабре?','31','30','28'],['Как называется замёрзшая вода?','Лёд','Пар','Туман']]},
uz:{title:'Yangi yil oʻyinlari',memory:'Juftini toping',quiz:'Qishki viktorina',moves:'Yurishlar',restart:'Qayta boshlash',won:'Barcha juftliklar topildi!',card:'Kartochka',next:'Keyingi',score:'Natija',questions:[['Bir yilda nechta oy bor?','12','10','13'],['Yangi yil qachon boshlanadi?','1 yanvar','31 dekabr','1 fevral'],['Dekabrda nechta kun bor?','31','30','28'],['Muzlagan suv nima deyiladi?','Muz','Bugʻ','Tuman']]},
en:{title:'Holiday games',memory:'Find the pair',quiz:'Winter quiz',moves:'Moves',restart:'Restart',won:'All pairs found!',card:'Card',next:'Next',score:'Score',questions:[['How many months are in a year?','12','10','13'],['When does the new year begin?','January 1','December 31','February 1'],['How many days are in December?','31','30','28'],['What is frozen water called?','Ice','Steam','Fog']]}}
export default function Games({lang}:{lang:Lang}){
 const t=copy[lang]
 const [deck,setDeck]=useState(newDeck)
 const [open,setOpen]=useState<number[]>([])
 const [matched,setMatched]=useState<number[]>([])
 const [moves,setMoves]=useState(0)
 const [question,setQuestion]=useState(0)
 const [answer,setAnswer]=useState<number|null>(null)
 const [score,setScore]=useState(0)
 useEffect(()=>{if(open.length!==2)return;const id=window.setTimeout(()=>{if(isMatch(deck,open[0],open[1]))setMatched(m=>[...m,...open]);setOpen([])},650);return()=>window.clearTimeout(id)},[open,deck])
 function flip(i:number){if(open.length>=2||open.includes(i)||matched.includes(i))return;if(open.length===1)setMoves(n=>n+1);setOpen(a=>[...a,i])}
 function reset(){setDeck(newDeck());setOpen([]);setMatched([]);setMoves(0)}
 function resetQuiz(){setQuestion(0);setAnswer(null);setScore(0)}
 const q=t.questions[question]
 return <><SectionIntro name="games" title={t.title}/><section className="panel"><h2>{t.memory}</h2><div className="game-actions"><p>{t.moves}: <strong>{moves}</strong> · {matched.length/2}/8</p><button onClick={reset}>{t.restart}</button></div><div className="game-board">{deck.map((symbol,i)=>{const done=matched.includes(i),visible=done||open.includes(i);return <button key={i} disabled={done||open.length===2||open.includes(i)} className={done?'matched':visible?'revealed':''} aria-label={t.card+' '+(i+1)+(visible?' '+symbol:'')} onClick={()=>flip(i)}>{visible?<HolidayIcon name={gameIcons[symbols.findIndex(s=>s===symbol)]}/>:<span className="memory-back" aria-hidden="true">✧</span>}</button>})}</div>{matched.length===deck.length&&<div className="game-win" role="status"><Mascot name="snowman"/><p>{t.won}</p></div>}</section><section className="panel"><h2>{t.quiz}</h2>{q?<><p>{question+1}/{t.questions.length} · {q[0]}</p><div className="quiz-options">{[0,1,2].map((_,i)=>{const j=(i+question)%3;return <button key={j} disabled={answer!==null} className={answer!==null?(j===0?'correct':answer===j?'incorrect':''):''} onClick={()=>{setAnswer(j);if(j===0)setScore(s=>s+1)}}>{q[j+1]}</button>})}</div><button className="primary mt-3" disabled={answer===null} onClick={()=>{setQuestion(n=>n+1);setAnswer(null)}}>{t.next}</button></>:<div className="game-actions"><p role="status">{t.score}: {score}/{t.questions.length}</p><button onClick={resetQuiz}>{t.restart}</button></div>}</section></>
}

import {useEffect,useState,useRef,lazy,Suspense} from 'react'
import ScreenBoundary,{ScreenLoading} from './ScreenBoundary'
const ChatWidgets=lazy(()=>import('./ChatWidgets'))
import type {Lang} from './i18n'
import {newDeck,isMatch,symbols} from './games'
import {HolidayIcon,SectionIntro,Mascot} from './HolidayArt'
const gameIcons=['santa','tree','advent','awards','cloud','home','capsule','games'] as const
const copy={
ru:{title:'Новогодние игры',memory:'Найди пару',quiz:'Зимняя викторина',moves:'Ходы',restart:'Заново',won:'Все пары найдены!',card:'Карточка',next:'Далее',score:'Результат',questions:[['Сколько месяцев в году?','12','10','13'],['Какого числа начинается новый год?','1 января','31 декабря','1 февраля'],['Сколько дней в декабре?','31','30','28'],['Как называется замёрзшая вода?','Лёд','Пар','Туман']]},
uz:{title:'Yangi yil oʻyinlari',memory:'Juftini toping',quiz:'Qişki viktorina',moves:'Yurişlar',restart:'Qayta boşlaş',won:'Barça juftliklar topildi!',card:'Kartoçka',next:'Keyingi',score:'Natija',questions:[['Bir yilda neçta oy bor?','12','10','13'],['Yangi yil qaçon boşlanadi?','1 yanvar','31 dekabr','1 fevral'],['Dekabrda neçta kun bor?','31','30','28'],['Muzlagan suv nima deyiladi?','Muz','Buğ','Tuman']]},
en:{title:'Holiday games',memory:'Find the pair',quiz:'Winter quiz',moves:'Moves',restart:'Restart',won:'All pairs found!',card:'Card',next:'Next',score:'Score',questions:[['How many months are in a year?','12','10','13'],['When does the new year begin?','January 1','December 31','February 1'],['How many days are in December?','31','30','28'],['What is frozen water called?','Ice','Steam','Fog']]}}
function DeferredChatWidgets({lang,token}:{lang:Lang;token:string}){
 const ref=useRef<HTMLDivElement>(null)
 const [visible,setVisible]=useState(false)
 useEffect(()=>{
  if(visible)return
  if(!ref.current||typeof IntersectionObserver==='undefined'){setVisible(true);return}
  const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){setVisible(true);observer.disconnect()}},{rootMargin:'160px'})
  observer.observe(ref.current)
  return()=>observer.disconnect()
 },[visible])
 return <div ref={ref} style={{marginTop:12}}>{visible?<ScreenBoundary lang={lang}><Suspense fallback={<ScreenLoading lang={lang}/>}><ChatWidgets lang={lang} token={token}/></Suspense></ScreenBoundary>:<div className="panel" style={{minHeight:72}}><button type="button" onClick={()=>setVisible(true)}>{({ru:'Праздничные игры в Telegram',uz:'Telegramʼdagi bayram oʻyinlari',en:'Holiday games in Telegram'})[lang]}</button></div>}</div>
}
export default function Games({lang,token}:{lang:Lang;token:string}){
 const t=copy[lang]
 const ux={ru:{memory:'Открывайте карточки и находите одинаковые картинки.',quiz:'Ответьте на 4 зимних вопроса.',choose:'Выберите игру',pairs:'Пар найдено',correct:'Правильно!',wrong:'Попробуйте следующий вопрос',finish:'Посмотреть результат',again:'Играть снова',progress:'Вопрос'},uz:{memory:'Kartoçkalarni oçing va bir xil rasmlarni toping.',quiz:'4 ta qişki savolga javob bering.',choose:'Oʻyinni tanlang',pairs:'Topilgan juftliklar',correct:'Toʻğri!',wrong:'Keyingi savolni sinab koʻring',finish:'Natijani koʻriş',again:'Yana oʻynaş',progress:'Savol'},en:{memory:'Flip cards and find matching pictures.',quiz:'Answer 4 winter questions.',choose:'Choose a game',pairs:'Pairs found',correct:'Correct!',wrong:'Try the next question',finish:'See result',again:'Play again',progress:'Question'}}[lang]
 const [game,setGame]=useState<'memory'|'quiz'|null>(null)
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
 return <><SectionIntro name="games" title={t.title} description={ux.choose}/><div className="ux-game-picker">{(['memory','quiz'] as const).map(id=><button key={id} aria-pressed={game===id} onClick={()=>setGame(id)}><HolidayIcon name={id==='memory'?'games':'awards'}/><span><strong>{t[id]}</strong><small>{ux[id]}</small></span><span aria-hidden="true">›</span></button>)}</div>{game==='memory'&&<section className="panel ux-game-panel"><h2>{t.memory}</h2><div className="ux-game-stats"><div><small>{t.moves}</small><strong>{moves}</strong></div><div><small>{ux.pairs}</small><strong>{matched.length/2}/8</strong></div></div><div className="game-board">{deck.map((symbol,i)=>{const done=matched.includes(i),visible=done||open.includes(i);return <button key={i} disabled={done||open.length===2||open.includes(i)} className={done?'matched':visible?'revealed':''} aria-label={t.card+' '+(i+1)+(visible?' '+symbol:'')} onClick={()=>flip(i)}>{visible?<HolidayIcon name={gameIcons[symbols.findIndex(s=>s===symbol)]}/>:<span className="memory-back" aria-hidden="true">✧</span>}</button>})}</div>{matched.length===deck.length&&<div className="game-win" role="status"><Mascot name="snowman"/><p>{t.won}</p></div>}<button className="ux-game-reset" onClick={reset}>{matched.length===deck.length?ux.again:t.restart}</button></section>}{game==='quiz'&&<section className="panel ux-game-panel"><h2>{t.quiz}</h2>{q?<><div className="friends-progress"><strong>{ux.progress} {question+1}/{t.questions.length}</strong><span>{Math.round(question/t.questions.length*100)}%</span></div><div className="friends-progress-track">{t.questions.map((_,i)=><span key={i} className={i<question?'filled':i===question?'current':''}/>)}</div><h2 className="ux-game-question">{q[0]}</h2><div className="quiz-options">{[0,1,2].map((_,i)=>{const j=(i+question)%3;return <button key={j} disabled={answer!==null} className={answer!==null?(j===0?'correct':answer===j?'incorrect':''):''} onClick={()=>{setAnswer(j);if(j===0)setScore(s=>s+1)}}>{q[j+1]}</button>})}</div>{answer!==null&&<p className="ux-game-feedback" role="status">{answer===0?'✓ '+ux.correct:ux.wrong}</p>}<button className="primary ux-game-reset" disabled={answer===null} onClick={()=>{setQuestion(n=>n+1);setAnswer(null)}}>{question===t.questions.length-1?ux.finish:t.next}</button></>:<><div className="ux-score" role="status"><strong>{score}<small>/{t.questions.length}</small></strong><span>{t.score}</span></div><button className="primary ux-game-reset" onClick={resetQuiz}>{ux.again}</button></>}</section>}<DeferredChatWidgets lang={lang} token={token}/></>
}

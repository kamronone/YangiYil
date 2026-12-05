import {useEffect,useRef,useState} from 'react'
import type {Lang} from './i18n'
import type {FriendTree} from './friendLive'
import {api,ApiError} from './api'
import {themeTreeSrc} from './themeArt'
import {themeQuestions,themeGuestQuestion,themeAnswerArtwork} from './friendThemes'
import QuizTreeDecorations from './QuizTreeDecorations'
import {unlockQuizSound,playQuizSound,quizSoundForAnswer} from './quizAudio'
type Progress={answered:number;correct:number;feedback:boolean[];complete:boolean}
const copy={
 ru:{invited:'приглашает на свою ёлку!',intro:'Угадайте 10 ответов друга и поднимитесь к звезде.',start:'Начать игру',name:'Ваше имя',question:'Вопрос',right:'Верно!',wrong:'Не угадали!',score:'Верно',next:'Далее',finish:'Посмотреть результат',error:'Не удалось сохранить ответ. Повторите.',retry:'Повторить',privacy:'Имя и итоговый балл видны участникам по ссылке.'},
 uz:{invited:'sizni arçasiga taklif qildi!',intro:'10 ta javobni toping va yulduzga koʻtariling.',start:'Oʻyinni boşlaş',name:'Ismingiz',question:'Savol',right:'Toʻğri!',wrong:'Topolmadingiz!',score:'Toʻğri',next:'Keyingi',finish:'Natijani koʻriş',error:'Javob saqlanmadi. Qayta urining.',retry:'Qayta uriniş',privacy:'Ismingiz va yakuniy natijangiz havolasi borlarga koʻrinadi.'},
 en:{invited:'invites you to their tree!',intro:'Guess 10 answers and climb toward the star.',start:'Start game',name:'Your name',question:'Question',right:'Correct!',wrong:'Not quite!',score:'Correct',next:'Next',finish:'See result',error:'Could not save your answer. Try again.',retry:'Retry',privacy:'Your name and final score are visible to people with the link.'}
}
export default function FriendClimb({lang,tree,token,nickname,onComplete,autoStart=false,replayLegacy=false,retry=false}:{lang:Lang;tree:FriendTree;token:string;nickname:string;onComplete:()=>Promise<void>;autoStart?:boolean;replayLegacy?:boolean;retry?:boolean}){
 const t=copy[lang],theme=tree.theme??'classic',q=themeQuestions(theme,lang),base='/api/friends/trees/'+tree.id+(retry?'/retry/':'/game/')
 const [name,setName]=useState(nickname)
 const [progress,setProgress]=useState<Progress|null>(null)
 const [shown,setShown]=useState(0),[picked,setPicked]=useState<number|null>(null)
 const [busy,setBusy]=useState(false),[error,setError]=useState(false)
 const [conflict,setConflict]=useState(false)
 const recovery={ru:{sync:'Восстановить игру',conflict:'Прогресс изменился. Восстановите игру, чтобы продолжить с сохранённого вопроса.'},uz:{sync:'Oʻyinni tiklaş',conflict:'Oʻyin jarayoni oʻzgardi. Saqlangan savoldan davom etiş uçun oʻyinni tiklang.'},en:{sync:'Resume game',conflict:'Your progress has changed. Resume the game from the saved question.'}}[lang]
 const retryChoice=useRef<number|null>(null)
 const lock=useRef(false),alive=useRef(true),timer=useRef<number|undefined>(undefined)
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;window.clearTimeout(timer.current)}},[])
 async function run(fn:()=>Promise<void>){if(lock.current)return;lock.current=true;setBusy(true);setError(false);try{await fn()}catch(e){if(alive.current){setError(true);if(e instanceof ApiError&&e.status===409)setConflict(true)}}finally{lock.current=false;if(alive.current)setBusy(false)}}
 async function start(){await run(async()=>{const p=await api<Progress>(base+'start',token,'POST',retry?{}:{nickname:name.trim(),replay_legacy:replayLegacy});if(!alive.current)return;retryChoice.current=null;setConflict(false);setPicked(null);setProgress(p);setShown(p.answered);if(p.complete)await onComplete()})}
 function next(p:Progress){setShown(p.answered);setPicked(null);if(p.complete)void run(onComplete)}
 async function answer(choice:number){if(!progress||progress.complete||progress.answered!==shown||lock.current||picked!==null||conflict)return;if(retryChoice.current!==null&&retryChoice.current!==choice)return;retryChoice.current=choice;setPicked(choice);unlockQuizSound();await run(async()=>{try{const p=await api<Progress>(base+'answer',token,'POST',{question:shown,choice});if(!alive.current)return;retryChoice.current=null;setProgress(p);const sound=quizSoundForAnswer(p.feedback[shown],p.complete,p.correct);playQuizSound(sound);timer.current=window.setTimeout(()=>{if(alive.current)next(p)},sound==='victory'?1250:850)}catch(e){if(alive.current)setPicked(null);throw e}})}
 useEffect(()=>{if(autoStart&&name.trim())void start()},[autoStart])
 const score=progress?.correct??0,feedback=progress?.feedback[shown],current=q[shown]
 const playing=!!progress
 return <div className="climb-game themed-tree" data-tree-theme={theme}>
  <div className="climb-scene"><div className="climb-stars" aria-hidden="true"/><div className="climb-heading"><div><span className="climb-kicker">YangiYil · 2027</span><h1 className="climb-owner">{tree.nickname}</h1></div>{playing&&<div className="climb-score" role="status"><small>{t.score}</small><strong>{score}<span>/10</span></strong></div>}</div><div className={'climb-tree'+(score===10?' is-perfect':'')}><img className="climb-tree-art" decoding="async" fetchPriority="high" src={themeTreeSrc(theme)} alt="" width={420} height={388}/>{playing&&<QuizTreeDecorations score={score} theme={theme}/>}{feedback!==undefined&&<div className={'climb-feedback '+(feedback?'correct':'wrong')} role="status">{feedback?'✓ '+t.right:'× '+t.wrong}</div>}</div></div>
  <section className="climb-sheet">
   {!progress&&autoStart&&busy?<p role="status">{t.question} 1/10…</p>:!progress?<><h1>{tree.nickname} {t.invited}</h1><p>{t.intro}</p>{replayLegacy&&<small>{{ru:'Вы проходили старый тест. Прежний результат изменится только после десяти новых ответов.',uz:'Eski test natijasi faqat 10 ta yangi javobdan keyin oʻzgaradi.',en:'Your old score changes only after all ten new answers.'}[lang]}</small>}<label>{t.name}<input value={name} onChange={e=>setName(e.target.value)} maxLength={40}/></label><button className="primary" disabled={busy||!name.trim()} onClick={()=>void start()}>{t.start} ›</button><small>{t.privacy}</small></>:current?<><div className="climb-question-number">{t.question} {shown+1}/10</div><div className="climb-progress">{q.map((_,i)=><span key={i} className={i<progress.feedback.length?(progress.feedback[i]?'correct':'wrong'):i===shown?'current':''}/>)}</div><h1>{tree.nickname}: {themeGuestQuestion(theme,lang,shown)}</h1><div className="climb-choices">{current.slice(1).map((label,i)=>{const art=themeAnswerArtwork(theme,shown,i);return <button key={i} disabled={busy||conflict||picked!==null||(retryChoice.current!==null&&retryChoice.current!==i)} className={picked===i?(feedback===undefined?'pending':feedback?'correct':'wrong'):''} onClick={()=>void answer(i)}>{art&&<span className={'friends-answer-art friends-answer-'+art.kind} aria-hidden="true" style={{backgroundPosition:art.position}}/>}{!art&&<span className="friends-option-number" aria-hidden="true">{String.fromCharCode(65+i)}</span>}<strong>{label}</strong><span className="climb-choice-mark" aria-hidden="true">{picked===i&&feedback!==undefined?(feedback?'✓':'×'):String.fromCharCode(65+i)}</span></button>})}</div></>:<button className="primary" disabled={busy} onClick={()=>void run(onComplete)}>{t.finish}</button>}
   {error&&<p className="error" role="alert">{conflict?recovery.conflict:t.error}</p>}{error&&conflict&&progress&&!progress.complete?<button className="primary" disabled={busy} onClick={()=>void start()}>{recovery.sync}</button>:error&&!conflict&&retryChoice.current!==null&&<button className="primary" disabled={busy} onClick={()=>void answer(retryChoice.current!)}>{t.retry}</button>}
  </section>
 </div>
}

import {useEffect,useState,useRef} from 'react'
import type {Lang} from './i18n'
import {previousAnswer} from './journeyModel'
import {api,ApiError,telegram,miniAppLink} from './api'
import type {TelegramSession} from './api'
import {friendOrnaments,friendView,scoreSummary,replaceReviewedAnswer} from './friendQuiz'
import {Mascot} from './HolidayArt'
import FriendCard from './FriendCard'
import AnonymousGreetings from './AnonymousGreetings'
import TreeStory from './TreeStory'
import FriendClimb from './FriendClimb'
import GiftTree from './GiftTree'
import {themes,themeCopy,themeQuestions,themeGuestQuestion,normalizeGifts,validGifts,themeAnswerArtwork} from './friendThemes'
import type {TreeTheme} from './friendThemes'
import FriendFinish from './FriendFinish'
import QuizTreeDecorations,{GoldTreeStar} from './QuizTreeDecorations'
import {treeApex} from './quizDecorations'
import FriendAvatar from './FriendAvatar'
import {themeTreeSrc,themeOrnamentSrc} from './themeArt'
import {addedFriends,friendPollDelay,sameFriendTree} from './friendLive'
import type {FriendResult as Result,FriendTree as Tree} from './friendLive'
const copy={
ru:{title:'Ёлка друзей',intro:'Кто знает тебя лучше всех?',name:'Имя или псевдоним',start:'Создать свою ёлку',play:'Начать тест',q:'Вопрос',next:'Далее',publish:'Опубликовать ёлку',practice:'Попробовать на этом устройстве',local:'Локальная игра — без ссылки и общего рейтинга.',privacy:'Имя и результат увидят все, у кого есть ссылка. Не указывайте личные данные.',share:'Поделиться в Telegram',link:'Ссылка на ёлку',copied:'Ссылка скопирована',copy:'Копировать',ranking:'Рейтинг друзей',empty:'Пока никто не прошёл тест.',failed:'Сервис недоступен. Ответы сохранены в этом окне, можно повторить или попробовать локально.',full:'Ёлка заполнена.',missing:'Ёлка не найдена или удалена.',remove:'Удалить свою ёлку',confirm:'Удалить ёлку и все её результаты?',owner:'Моя ёлка',refresh:'Обновить',result:'Совпадений',restart:'Ещё раз',saved:'Ключ владельца хранится в этом браузере.',unavailable:'Не удалось сохранить ключ владельца. Не закрывайте страницу, пока не удалите ёлку или не скопируете ссылку.',done:'Готово'},
uz:{title:'Doʻstlar arçasi',intro:'Sizni kim yaxşiroq biladi?',name:'Ism yoki taxallus',start:'Arça yaratiş',play:'Testni boşlaş',q:'Savol',next:'Keyingi',publish:'Arçani ulaşiş',practice:'Şu qurilmada sinaş',local:'Mahalliy oʻyin — havola va umumiy reyting yoʻq.',privacy:'Havolasi borlar ism va natijani koʻradi. Şaxsiy maʼlumot kiritmang.',share:'Telegram orqali ulaşiş',link:'Arça havolasi',copied:'Havola nusxalandi',copy:'Nusxalaş',ranking:'Doʻstlar reytingi',empty:'Hali heç kim testni oʻtmadi.',failed:'Xizmat işlamayapti. Javoblar şu oynada saqlanadi, qayta urining yoki mahalliy sinang.',full:'Arça toʻldi.',missing:'Arça topilmadi yoki oʻçirilgan.',remove:'Arçani oʻçiriş',confirm:'Arça va barça natijalar oʻçirilsinmi?',owner:'Mening arçam',refresh:'Yangilaş',result:'Mos javoblar',restart:'Yana bir marta',saved:'Egasi kaliti şu brauzerda saqlanadi.',unavailable:'Kalit saqlanmadi. Arçani oʻçirmagunça oynani yopmang.',done:'Tayyor'},
en:{title:'Friends tree',intro:'Who knows you best?',name:'Name or nickname',start:'Create your tree',play:'Start quiz',q:'Question',next:'Next',publish:'Publish tree',practice:'Try on this device',local:'Local game — no shared link or leaderboard.',privacy:'Anyone with the link can see your nickname and score. Avoid personal information.',share:'Share on Telegram',link:'Tree link',copied:'Link copied',copy:'Copy',ranking:'Friends leaderboard',empty:'No one has taken the quiz yet.',failed:'Service unavailable. Your answers remain in this screen; retry or try locally.',full:'Tree is full.',missing:'Tree not found or deleted.',remove:'Delete your tree',confirm:'Delete your tree and all results?',owner:'My tree',refresh:'Refresh',result:'Matching answers',restart:'Try again',saved:'Owner key is stored in this browser.',unavailable:'Owner key could not be saved. Keep this page open until you delete the tree.',done:'Done'}}
export default function Friends({lang,invite,session,onOwnTree,guestOnly=false}:{lang:Lang;invite:string;session:TelegramSession;onOwnTree:()=>void;guestOnly?:boolean}){
 const t=copy[lang],token=session.access_token
 const [theme,setTheme]=useState<TreeTheme>('classic'),[giftOptions,setGiftOptions]=useState(['','','',''])
 const tc=themeCopy[lang]
 const ux={ru:{step1:'Ответьте на 10 вопросов о себе',step2:'Отправьте ссылку друзьям',step3:'Друзья ответят, а на ёлке появятся игрушки',invite:'Пригласить друзей',empty:'Пригласите первого друга, чтобы украсить ёлку.',details:'Ссылка и другие действия',invitee:'Ответьте на 10 вопросов так, как ответил бы ваш друг.'},uz:{step1:'Oʻzingiz haqingizda 10 ta savolga javob bering',step2:'Havolani doʻstlarga yuboring',step3:'Doʻstlar javob beradi va arçada bezaklar paydo boʻladi',invite:'Doʻstlarni taklif qiliş',empty:'Arçani bezaş uçun birinçi doʻstingizni taklif qiling.',details:'Havola va qoʻşimça amallar',invitee:'Doʻstingiz kabi 10 ta savolga javob bering.'},en:{step1:'Answer 10 questions about yourself',step2:'Send the link to friends',step3:'Their answers add ornaments to your tree',invite:'Invite friends',empty:'Invite your first friend to decorate the tree.',details:'Link and other actions',invitee:'Answer 10 questions as your friend would.'}}[lang]
 const flow={ru:{back:'Предыдущий вопрос',finish:'Создать ёлку',result:'Узнать результат',reviewOwner:'Ваша ёлка почти готова!',reviewGuest:'Все ответы готовы!',edit:'Изменить последний ответ',reviewHint:'Создайте ёлку и отправьте ссылку друзьям.',guestHint:'Посмотрите, сколько ответов совпало с ответами друга.',selected:'Выбрано',myTree:'Моя ёлка',guestTree:'Ёлка друга',manage:'Управление ёлкой',card:'Поделиться результатом',loading:'Загрузка ёлки…'},uz:{back:'Oldingi savol',finish:'Arça yaratiş',result:'Natijani koʻriş',reviewOwner:'Arçangiz deyarli tayyor!',reviewGuest:'Barça javoblar tayyor!',edit:'Oxirgi javobni oʻzgartiriş',reviewHint:'Arça yarating va havolani doʻstlaringizga yuboring.',guestHint:'Doʻstingiz bilan neçta javob mos kelganini koʻring.',selected:'Tanlandi',myTree:'Mening arçam',guestTree:'Doʻstimning arçasi',manage:'Arçani boşqariş',card:'Natijani ulaşiş',loading:'Arça yuklanmoqda…'},en:{back:'Previous question',finish:'Create tree',result:'See result',reviewOwner:'Your tree is almost ready!',reviewGuest:'Your answers are ready!',edit:'Change last answer',reviewHint:'Create your tree and send the link to friends.',guestHint:'See how many answers match your friend.',selected:'Selected',myTree:'My tree',guestTree:'Friend’s tree',manage:'Manage tree',card:'Share result',loading:'Loading tree…'}}[lang]
 const reviewLabels={ru:{title:'Проверьте свои ответы',hint:'Любой ответ можно изменить до публикации.'},uz:{title:'Javoblaringizni tekşiring',hint:'Eʼlon qilişdan oldin istalgan javobni oʻzgartiriş mumkin.'},en:{title:'Review your answers',hint:'You can change any answer before publishing.'}}[lang]
 const shareCopy={ru:{preparing:'Готовим открытку…',failed:'Открытка не отправлена. Попробуйте ещё раз.'},uz:{preparing:'Tabriknoma tayyorlanmoqda…',failed:'Tabriknoma yuborilmadi. Qayta urining.'},en:{preparing:'Preparing invitation…',failed:'Card not sent. Try again.'}}[lang]
 const [sharing,setSharing]=useState(false),[shareError,setShareError]=useState(false)
 const sharePending=useRef(false)
 const guest={ru:{title:'Насколько хорошо вы знаете друга?',hint:'Угадайте ответы на 10 вопросов о',start:'Угадать ответы',once:'До двух попыток на каждого друга. Ответы владельца остаются скрытыми.',about:'Угадайте ответ:',correct:'Правильных ответов',wrong:'Не угадано',rank:'Место на ёлке',own:'Создать свою ёлку',my:'Моя ёлка',ornament:'Ваша игрушка',done:'Вы прошли тест!',perfect:'Вы знаете друга на отлично!',good:'Хорошо знаете друга!',try:'Теперь вы знаете друга немного лучше!',saved:'Результат сохранён в рейтинге.'},uz:{title:'Doʻstingizni qançalik yaxşi bilasiz?',hint:'10 ta savolga javoblarni toping:',start:'Javoblarni topiş',once:'Har bir doʻst uçun ikki martagaça uriniş. Egasi javoblari sir saqlanadi.',about:'Javobini toping:',correct:'Toʻğri javoblar',wrong:'Xato javoblar',rank:'Arçadagi oʻrin',own:'Oʻz arçamni yaratiş',my:'Mening arçam',ornament:'Sizning bezagingiz',done:'Test yakunlandi!',perfect:'Doʻstingizni juda yaxşi bilasiz!',good:'Doʻstingizni yaxşi bilasiz!',try:'Endi doʻstingizni yaxşiroq bilasiz!',saved:'Natija reytingda saqlandi.'},en:{title:'How well do you know your friend?',hint:'Guess the answers to 10 questions about',start:'Guess the answers',once:'Up to two attempts per friend. The owner’s answers are kept secret.',about:'Guess their answer:',correct:'Correct answers',wrong:'Incorrect answers',rank:'Place on the tree',own:'Create my own tree',my:'My tree',ornament:'Your ornament',done:'Quiz complete!',perfect:'You know your friend perfectly!',good:'You know your friend well!',try:'Now you know your friend a little better!',saved:'Your result is saved in the ranking.'}}[lang]
 const [tree,setTree]=useState<Tree|null>(null)
 const [phase,setPhase]=useState<'intro'|'guest'|'quiz'|'review'|'board'>('intro')
 const [mode,setMode]=useState<'owner'|'guest'>('owner')
 const [name,setName]=useState(session.display_name.slice(0,40))
 const [answers,setAnswers]=useState<number[]>([])
 const [choice,setChoice]=useState<number|null>(null)
 const [result,setResult]=useState<number|null>(null)
 const [retrying,setRetrying]=useState(false)
 const [celebrate,setCelebrate]=useState(false)
 const [attemptId,setAttemptId]=useState('')
 const [shareAvatar,setShareAvatar]=useState(false)
 const avatarLabels={ru:{share:'Показывать моё фото Telegram всем, у кого есть ссылка на ёлку',hide:'Скрыть моё фото',show:'Показать моё фото в рейтинге'},uz:{share:'Telegram rasmimni arça havolasi borlarga koʻrsatiş',hide:'Rasmimni yaşiriş',show:'Rasmimni reytingda koʻrsatiş'},en:{share:'Show my Telegram photo to everyone with the tree link',hide:'Hide my photo',show:'Show my photo in the leaderboard'}}[lang]
 const [busy,setBusy]=useState(true)
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 const [selected,setSelected]=useState<Result|null>(null)
 const [boardPage,setBoardPage]=useState(0)
 const [liveState,setLiveState]=useState<'ok'|'retry'|'missing'>('ok')
 const [newFriends,setNewFriends]=useState(0)
 const seenTree=useRef<Tree|null>(null)
 const liveLabels={
 ru:{retry:'Не удалось обновить рейтинг. Повторим автоматически.',missing:'Эта ёлка больше недоступна.',newFriends:'Новые друзья',dismiss:'Закрыть'},
 uz:{retry:'Reyting yangilanmadi. Avtomatik qayta urinamiz.',missing:'Bu arça endi mavjud emas.',newFriends:'Yangi doʻstlar',dismiss:'Yopiş'},
 en:{retry:'Could not refresh the ranking. Retrying automatically.',missing:'This tree is no longer available.',newFriends:'New friends',dismiss:'Close'}
 }[lang]
 const activeTheme=tree?.theme??theme,q=themeQuestions(activeTheme,lang)
 const treeId=tree?.id
 useEffect(()=>{
  const previous=seenTree.current
  seenTree.current=tree
  if(!tree||previous?.id!==tree.id){setNewFriends(0);setLiveState('ok');return}
  if(tree.is_owner){const count=addedFriends(previous.results,tree.results);if(count)setNewFriends(n=>n+count)}
  setSelected(old=>old?tree.results.find(r=>r.id===old.id)??null:null)
 },[tree])
 useEffect(()=>{
  if(phase!=='board'||!treeId||busy||retrying||tree?.my_retry_in_progress)return
  let active=true,inFlight=false,stopped=false,failures=0
  let timer:number|undefined
  let nextAllowed=0
  const clear=()=>{if(timer!==undefined){window.clearTimeout(timer);timer=undefined}}
  const visible=()=>document.visibilityState==='visible'&&navigator.onLine
  function schedule(delay:number){
   clear()
   if(active&&!stopped&&!inFlight&&visible())timer=window.setTimeout(()=>{timer=undefined;void poll()},delay)
  }
  async function poll(){
   if(!active||stopped||inFlight||!visible())return
   if(Date.now()<nextAllowed){schedule(nextAllowed-Date.now());return}
   inFlight=true
   let status:number|undefined
   try{
    const next=await api<Tree>('/api/friends/trees/'+treeId,token)
    if(!active)return
    failures=0
    setTree(old=>old?.id===next.id?(sameFriendTree(old,next)?old:next):old)
    setResult(next.my_score)
    setLiveState('ok')
   }catch(e){
    if(!active)return
    status=e instanceof ApiError?e.status:undefined
    if(status===401){stopped=true;return}
    if(status===404){stopped=true;setLiveState('missing');return}
    failures++
    setLiveState('retry')
   }finally{
    inFlight=false
    if(active&&!stopped){const delay=friendPollDelay(failures,Math.random(),status);nextAllowed=Date.now()+delay;schedule(delay)}
   }
  }
  function resume(){if(!visible()){clear();return}schedule(Math.max(0,nextAllowed-Date.now()))}
  nextAllowed=Date.now()+friendPollDelay(0,Math.random())
  schedule(nextAllowed-Date.now())
  document.addEventListener('visibilitychange',resume)
  window.addEventListener('online',resume)
  window.addEventListener('offline',resume)
  return()=>{active=false;clear();document.removeEventListener('visibilitychange',resume);window.removeEventListener('online',resume);window.removeEventListener('offline',resume)}
 },[phase,treeId,busy,token,retrying,tree?.my_retry_in_progress])
 const board=friendOrnaments(tree?.results??[],boardPage)
 const boardLabels={ru:{prev:'Предыдущие друзья',next:'Следующие друзья',count:'Друзей',hint:'Нажмите на игрушку, чтобы увидеть результат.'},uz:{prev:'Oldingi doʻstlar',next:'Keyingi doʻstlar',count:'Doʻstlar',hint:'Natijani koʻriş uçun oʻyinçoqni bosing.'},en:{prev:'Previous friends',next:'Next friends',count:'Friends',hint:'Tap an ornament to see the result.'}}[lang]
 useEffect(()=>{setBoardPage(0);setSelected(null)},[tree?.id])
 const own=tree?.is_owner===true
 function fail(e:unknown){setError(e instanceof ApiError&&e.status===404?t.missing:e instanceof ApiError&&e.status===409?t.full:({ru:'Не удалось выполнить запрос. Попробуйте ещё раз.',uz:'Soʻrov bajarilmadi. Qayta urining.',en:'Request failed. Try again.'})[lang])}
 async function refresh(id?:string){const v=await api<Tree|null>(id?'/api/friends/trees/'+id:invite?'/api/friends/trees/'+invite:'/api/friends/me',token);setTree(v);setResult(v?.my_score??null);setLiveState('ok');setPhase(v?.theme==='gifts'?'board':friendView(v));setRetrying(false)}
 useEffect(()=>{
  let alive=true,inFlight=false,loaded=false,stopped=false
  let timer:number|undefined
  const clear=()=>{if(timer!==undefined){window.clearTimeout(timer);timer=undefined}}
  async function load(){
   if(!alive||loaded||stopped||inFlight||document.visibilityState!=='visible'||!navigator.onLine)return
   inFlight=true;setBusy(true)
   try{const v=await api<Tree|null>(invite?'/api/friends/trees/'+invite:'/api/friends/me',token)
    if(alive){loaded=true;setError('');setTree(v);setResult(v?.my_score??null);setPhase(v?.theme==='gifts'?'board':friendView(v));setRetrying(false)}
   }catch(e){if(alive){fail(e);if(e instanceof ApiError&&[401,403,404].includes(e.status))stopped=true}}
   finally{inFlight=false;if(alive){setBusy(false);if(!loaded&&!stopped){clear();timer=window.setTimeout(()=>void load(),60000)}}}
  }
  const resume=()=>{if(document.visibilityState==='visible'&&navigator.onLine){clear();void load()}}
  void load()
  document.addEventListener('visibilitychange',resume);window.addEventListener('online',resume)
  return()=>{alive=false;clear();document.removeEventListener('visibilitychange',resume);window.removeEventListener('online',resume)}
 },[invite,token])
 function begin(next:'owner'|'guest'){if(!name.trim()||busy)return;setMode(next);setAnswers([]);setChoice(null);setError('');setNotice('');setAttemptId(crypto.randomUUID());setShareAvatar(false);setPhase('quiz');window.scrollTo({top:0,behavior:'auto'})}
 function advance(){if(choice===null||busy||answers.length>=q.length)return;const a=[...answers,choice];setAnswers(a);setChoice(null);if(a.length===q.length)setPhase('review');window.scrollTo({top:0,behavior:'auto'})}
 function previous(){if(busy)return;const p=previousAnswer(answers);if(!p)return;setAnswers(p.answers);setChoice(p.choice);setPhase('quiz');window.scrollTo({top:0,behavior:'auto'})}
 async function run(f:()=>Promise<void>){if(busy)return;setBusy(true);setError('');setNotice('');try{await f()}catch(e){fail(e)}finally{setBusy(false)}}
 async function publish(){await run(async()=>{const v=await api<Tree>('/api/friends/trees',token,'POST',{nickname:name.trim(),theme,answers:theme==='gifts'?[]:answers,gift_options:theme==='gifts'?normalizeGifts(giftOptions):[]});setTree(v);setPhase('board')})}
 async function finish(){if(!tree)return;await run(async()=>{const r=await api<{score:number}>('/api/friends/trees/'+tree.id+'/attempts',token,'POST',{nickname:name.trim(),answers,attempt_id:attemptId,share_avatar:shareAvatar});setResult(r.score);setPhase('board');window.scrollTo({top:0,behavior:'auto'});await refresh(tree.id)})}
 const link=tree?miniAppLink(session.bot_username,'friends_'+tree.id):''
 async function inviteCard(){
  if(!tree?.is_owner||sharePending.current)return
  const tg=telegram()
  if(!tg?.shareMessage||tg.isVersionAtLeast?.('8.0')===false){setShareError(true);return}
  sharePending.current=true;setSharing(true);setShareError(false)
  try{const prepared=await api<{id:string}>('/api/share/friends/'+tree.id+'/prepare',token,'POST',{lang});if(!prepared.id)throw Error('Invalid share');tg.shareMessage(prepared.id,sent=>{if(!sent)setShareError(true)})}
  catch{setShareError(true)}finally{sharePending.current=false;setSharing(false)}
 }
 const current=q[answers.length]
 const summary=result===null?null:scoreSummary(result)
 const retryAction=tree?.my_can_retry?()=>{setCelebrate(false);setRetrying(true);window.scrollTo({top:0,behavior:'auto'})}:undefined
 const finishClimb=async()=>{if(!tree)return;await refresh(tree.id);setRetrying(false);setCelebrate(true);window.scrollTo({top:0,behavior:'auto'})}
 const attemptLabel=({ru:'Попытки',uz:'Urinişlar',en:'Attempts'})[lang]
 const myRank=tree?.my_rank??null
 const myPage=myRank===null?null:Math.floor((myRank-1)/10)
 useEffect(()=>{if(phase==='board'&&myPage!==null&&!own)setBoardPage(myPage)},[phase,myPage,own])
 if(tree?.theme==='gifts'&&!(guestOnly&&tree.is_owner))return <GiftTree key={tree.id} tree={tree} link={link} lang={lang} token={token} busy={busy} sharing={sharing} shareError={shareError} onShare={()=>void inviteCard()} onRefresh={()=>refresh(tree.id)} onOwnTree={onOwnTree} onDelete={()=>void run(async()=>{await api('/api/friends/trees/'+tree.id,token,'DELETE');setTree(null);setPhase('intro');setResult(null)})}/>
 if(guestOnly){
  const closeCopy={ru:{done:'Вы уже прошли этот тест',owner:'Это ваша ёлка',retry:'Повторить'},uz:{done:'Bu testni avval oʻtgansiz',owner:'Bu sizning arçangiz',retry:'Qayta uriniş'},en:{done:'You have already taken this quiz',owner:'This is your tree',retry:'Retry'}}[lang]
  if(tree?.is_owner)return <section className="panel stack"><h1>{closeCopy.owner}</h1><button className="primary" onClick={onOwnTree}>{flow.myTree}</button></section>
  if(tree&&(phase==='guest'||retrying||tree.my_retry_in_progress))return <FriendClimb key={tree.id+':'+(retrying||tree.my_retry_in_progress?'retry':'first')} lang={lang} tree={tree} token={token} nickname={name} autoStart retry={retrying||!!tree.my_retry_in_progress} onComplete={finishClimb}/>
  if(tree&&summary&&phase==='board')return <section className="panel guest-finished themed-tree" data-tree-theme={activeTheme}><div className="ux-board-title"><span>{flow.guestTree}</span><h1>{tree.nickname}</h1></div><div className="tree wish-tree-scene friends-scene"><img className="wish-tree-image" src={themeTreeSrc(activeTheme)} decoding="async" alt={t.title} width={420} height={388}/>{tree.my_result_id&&<QuizTreeDecorations score={summary.correct} theme={activeTheme}/>}</div><FriendFinish lang={lang} score={summary.correct} rank={myRank} attempts={tree.my_attempt_scores} onRetry={retryAction} onOwnTree={onOwnTree} celebrate={celebrate}/>{link&&<details className="ux-disclosure"><summary>{flow.card}</summary><FriendCard lang={lang} nickname={tree.results.find(r=>r.id===tree.my_result_id)?.nickname??name} owner={tree.nickname} score={summary.correct} count={tree.results.length} link={link} theme={activeTheme}/></details>}<AnonymousGreetings key={tree.id} treeId={tree.id} token={token} lang={lang}/></section>
  return <section className="panel stack">{error?<><p role="alert" className="error">{error}</p></>:<p role="status">{flow.loading}</p>}</section>
 }
 const nicknameInput=<label>{t.name}<input value={name} maxLength={40} onChange={e=>setName(e.target.value)} autoComplete="off"/></label>
 return <>{phase==='intro'&&<section className="section-intro friends-intro"><div className="section-intro-copy"><h1>{t.title}</h1><p>{t.intro}</p></div><Mascot name="snowman"/></section>}
 {phase==='intro'&&!invite&&!busy&&!error&&<section className="panel stack"><ol className="ux-steps">{[theme==='gifts'?tc.hint:ux.step1,({ru:'Отправьте открытку друзьям',uz:'Tabriknomani doʻstlarga yuboring',en:'Send an invitation card to friends'})[lang],ux.step3].map((text,i)=><li key={text}><span>{i+1}</span>{text}</li>)}</ol>{nicknameInput}<fieldset className="theme-picker"><legend>{tc.label}</legend>{themes.map(v=><button key={v} type="button" aria-pressed={theme===v} onClick={()=>setTheme(v)}><img className="theme-picker-art" decoding="async" src={themeTreeSrc(v)} width={54} height={50} alt=""/><span><strong>{tc[v]}</strong><small>{tc[v==='classic'?'classicHint':v==='newyear'?'newyearHint':'giftsHint']}</small></span><span aria-hidden="true">{theme===v?'✓':''}</span></button>)}</fieldset>{theme==='gifts'&&<div className="stack"><strong>{tc.options}</strong><small>{tc.hint}</small>{giftOptions.map((v,i)=><input key={i} aria-label={tc.option+' '+(i+1)} placeholder={tc.option+' '+(i+1)} value={v} maxLength={60} onChange={e=>setGiftOptions(old=>old.map((x,j)=>j===i?e.target.value:x))}/>)}</div>}<p className="friends-privacy">{theme==='gifts'?tc.privacy:t.privacy}</p><button className="primary" disabled={!name.trim()||busy||(theme==='gifts'&&!validGifts(giftOptions))} onClick={()=>theme==='gifts'?void publish():begin('owner')}>{t.start}</button></section>}
 {(phase==='guest'||retrying||tree?.my_retry_in_progress)&&tree&&<FriendClimb key={tree.id+':'+(retrying||tree.my_retry_in_progress?'retry':'first')} lang={lang} tree={tree} token={token} nickname={name} autoStart={retrying||!!tree.my_retry_in_progress} retry={retrying||!!tree.my_retry_in_progress} onComplete={finishClimb}/>}
 {phase==='quiz'&&current&&<section className="panel friends-quiz">{mode!=='owner'&&tree&&<p className="friends-privacy">{guest.about} <strong>{tree.nickname}</strong></p>}<div className="friends-progress"><strong>{t.q} {answers.length+1}/10</strong><span>{answers.length*10}%</span></div><div className="friends-progress-track">{q.map((_,i)=><span key={i} className={i<answers.length?'filled':i===answers.length?'current':''}/>)}</div><h1 className="ux-quiz-question" aria-live="polite">{mode==='guest'?themeGuestQuestion(activeTheme,lang,answers.length):current[0]}</h1><div className="friends-options">{current.slice(1).map((v,i)=>{const art=themeAnswerArtwork(activeTheme,answers.length,i);return <button key={i} aria-pressed={choice===i} onClick={()=>setChoice(i)}>{art?<span className={'friends-answer-art friends-answer-'+art.kind} aria-hidden="true" style={{backgroundPosition:art.position}}/>:<span className="friends-option-number" aria-hidden="true">{String.fromCharCode(65+i)}</span>}<span className="friends-answer-label">{v}</span>{choice===i&&<span className="ux-choice-check" aria-label={flow.selected}>✓</span>}</button>})}</div><button className="primary friends-next" disabled={choice===null||busy} onClick={advance}>{answers.length===q.length-1?t.done:t.next} ›</button>{answers.length>0&&<button className="ux-quiz-back" disabled={busy} onClick={previous}>‹ {flow.back}</button>}</section>}
 {phase==='review'&&<section className="panel stack"><div className="ux-quiz-complete"><span aria-hidden="true">✓</span><h1>{mode==='owner'?flow.reviewOwner:flow.reviewGuest}</h1><p>{mode==='owner'?flow.reviewHint:flow.guestHint}</p></div>{mode==='owner'?<><details className="ux-disclosure owner-review" open><summary>{reviewLabels.title} · {answers.length}/10</summary><p className="friends-privacy">{reviewLabels.hint}</p><div className="owner-review-list">{q.map((question,i)=><label key={i}><span>{i+1}. {question[0]}</span><select disabled={busy} value={answers[i]} onChange={e=>setAnswers(old=>replaceReviewedAnswer(old,i,Number(e.target.value)))}>{question.slice(1).map((option,j)=><option key={j} value={j}>{option}</option>)}</select></label>)}</div></details><p className="friends-privacy">{t.privacy}</p><button className="primary" disabled={busy||answers.length!==q.length} onClick={()=>void publish()}>{flow.finish}</button></>: <>{tree?.can_share_avatar&&<label className="toggle-line"><span>{avatarLabels.share}</span><input type="checkbox" checked={shareAvatar} onChange={e=>setShareAvatar(e.target.checked)} disabled={busy}/></label>}<button className="primary" disabled={busy} onClick={()=>void finish()}>{flow.result}</button></>}{mode!=='owner'&&<button className="ux-quiz-back" disabled={busy} onClick={previous}>{flow.edit}</button>}</section>}
 {phase==='board'&&tree&&!retrying&&!tree.my_retry_in_progress&&<><section className="panel friends-board themed-tree" data-tree-theme={activeTheme}><div className="ux-board-title"><span>{own?flow.myTree:flow.guestTree}</span><h1>{tree.nickname}</h1></div><div className="tree wish-tree-scene friends-scene"><img className="wish-tree-image" src={themeTreeSrc(activeTheme)} decoding="async" alt={t.title} width={420} height={388}/>{board.items.map(({result:r,rank,x,y})=><button className={'friends-bauble friends-unique'+(r.id===tree.my_result_id?' ux-my-ornament':'')+(r.score===10&&rank===board.page*10+1?' board-apex-star':'')} key={r.id} style={{left:(r.score===10&&rank===board.page*10+1?50:x)+'%',top:(r.score===10&&rank===board.page*10+1?treeApex(activeTheme).y:y)+'%'}} onClick={()=>setSelected(r)} aria-label={rank+'. '+r.nickname+' '+r.score+'/10'+(r.id===tree.my_result_id?' · '+guest.ornament:'')} aria-pressed={selected?.id===r.id}>{r.score===10&&rank===board.page*10+1?<GoldTreeStar/>:<img src={themeOrnamentSrc(r.id,activeTheme)} alt="" width={80} height={96} draggable={false}/>}</button>)}</div><div className="wish-tree-toolbar"><span>{boardLabels.count}</span><strong>{tree.results.length}</strong></div>{board.pageCount>1&&<div className="wish-pagination"><button type="button" aria-label={boardLabels.prev} disabled={board.page===0} onClick={()=>{setSelected(null);setBoardPage(board.page-1)}}>‹</button><span aria-live="polite">{board.page+1}/{board.pageCount}</span><button type="button" aria-label={boardLabels.next} disabled={board.page===board.pageCount-1} onClick={()=>{setSelected(null);setBoardPage(board.page+1)}}>›</button></div>}{summary&&!own&&<FriendFinish lang={lang} score={summary.correct} rank={myRank} attempts={tree.my_attempt_scores} onRetry={retryAction} onOwnTree={onOwnTree} celebrate={celebrate}/>}{tree.results.length>0&&<p className="wish-tree-hint">{boardLabels.hint}</p>}{selected&&<div className="friends-result" role="status"><img className="friends-selected-art" src={selected.score===10?'/ornaments/star.svg':themeOrnamentSrc(selected.id,activeTheme)} width={40} height={48} alt=""/><FriendAvatar nickname={selected.nickname} url={selected.avatar_url}/><strong>{selected.nickname} · {selected.score}/10{own&&selected.attempt_scores?.length===2&&<small className="quiz-attempt-label">{attemptLabel}: {selected.attempt_scores.map(v=>v+'/10').join(' · ')}</small>}</strong><button type="button" aria-label={({ru:'Закрыть',uz:'Yopiş',en:'Close'})[lang]} onClick={()=>setSelected(null)}>×</button></div>}{own&&link&&<div className="stack">{tree.results.length===0&&<p className="ux-empty-hint">{ux.empty}</p>}<button className="primary ux-invite-card" disabled={sharing||busy} onClick={()=>void inviteCard()}>{sharing?shareCopy.preparing:({ru:'Отправить открытку',uz:'Tabriknoma yuboriş',en:'Send invitation card'})[lang]}</button>{shareError&&<p className="friends-privacy" role="status">{shareCopy.failed}</p>}<TreeStory id={tree.id} lang={lang} token={token} link={link}/></div>}{!own&&result!==null&&tree.avatars_enabled&&(tree.can_share_avatar||tree.my_avatar_shared)&&<div className="stack"><label className="toggle-line"><span>{avatarLabels.share}</span><input type="checkbox" checked={!!tree.my_avatar_shared} disabled={busy} onChange={e=>{const share=e.target.checked;void run(async()=>{const next=await api<Tree>('/api/friends/trees/'+tree.id+'/avatar',token,'PUT',{share_avatar:share});setTree(next)})}}/></label></div>}{!own&&result!==null&&link&&<details className="ux-disclosure"><summary>{flow.card}</summary><FriendCard lang={lang} nickname={tree.results.find(r=>r.id===tree.my_result_id)?.nickname??name} owner={tree.nickname} score={result} count={tree.results.length} link={link} theme={activeTheme}/></details>}</section><AnonymousGreetings key={tree.id} treeId={tree.id} token={token} lang={lang}/><section className="panel"><h2>{t.ranking}</h2>{newFriends>0&&<div className="friends-live-new" role="status"><span>{liveLabels.newFriends}: +{newFriends}</span><button type="button" aria-label={liveLabels.dismiss} onClick={()=>setNewFriends(0)}>×</button></div>}{liveState!=='ok'&&<p className="friends-live-status" role="status">{liveLabels[liveState]}</p>}{tree.results.length?tree.results.map((r,i)=><div className={'listrow friends-rank'+(r.id===tree.my_result_id?' ux-my-rank-row':'')} key={r.id}><div className="friends-rank-person"><span className="friends-rank-number">{i+1}</span><FriendAvatar nickname={r.nickname} url={r.avatar_url} index={i}/><span className="friends-rank-name">{r.nickname}{r.id===tree.my_result_id&&<small> · {guest.ornament}</small>}</span></div><strong>{r.score}/10{own&&r.attempt_scores?.length===2&&<small className="quiz-attempt-label">{attemptLabel}: {r.attempt_scores.map(v=>v+'/10').join(' · ')}</small>}</strong></div>):<p>{t.empty}</p>}</section>{own&&<section className="panel ux-tree-management"><button className="friends-delete" disabled={busy} onClick={()=>{if(!tree||!window.confirm(t.confirm))return;void run(async()=>{await api('/api/friends/trees/'+tree.id,token,'DELETE');setTree(null);setPhase('intro');setResult(null)})}}>{({ru:"Удалить ёлку",uz:"Arçani oʻçiriş",en:"Delete tree"})[lang]}</button></section>}</>}
 {busy&&<p role="status">{flow.loading}</p>}{error&&<p className="error" role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
 </>}

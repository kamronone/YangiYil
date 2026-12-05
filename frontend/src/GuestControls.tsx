import {useEffect,useRef,useState} from 'react'
import type {Lang} from './i18n'
import {playGuestMusic} from './guestAudio'
import {setQuizSoundEnabled,unlockQuizSound} from './quizAudio'
const words={
 uz:{lang:'Til',on:'Musiqani yoqiş',off:'Musiqani oʻçiriş',error:'Musiqa yoqilmadi. Qayta urining.'},
 ru:{lang:'Язык',on:'Включить музыку',off:'Выключить музыку',error:'Не удалось включить музыку. Повторите.'},
 en:{lang:'Language',on:'Play music',off:'Mute music',error:'Music unavailable. Try again.'}
}
export default function GuestControls({lang,onLanguage}:{lang:Lang;onLanguage:(lang:Lang)=>void}){
 const t=words[lang],music=useRef<HTMLAudioElement|null>(null),lock=useRef(false),alive=useRef(true)
 const [playing,setPlaying]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(false)
 useEffect(()=>{
  alive.current=true
  function pause(){setQuizSoundEnabled(false);music.current?.pause();setPlaying(false)}
  function visibility(){if(document.hidden)pause()}
  document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',pause)
  return()=>{alive.current=false;document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',pause);setQuizSoundEnabled(false);music.current?.pause()}
 },[])
 async function toggle(){
  if(lock.current)return
  setError(false)
  const audio=music.current;if(!audio)return
  if(!audio.paused){setQuizSoundEnabled(false);audio.pause();setPlaying(false);return}
  setQuizSoundEnabled(true);unlockQuizSound()
  lock.current=true;setBusy(true)
  try{if(audio.error)audio.load();const started=await playGuestMusic(audio);if(alive.current){setPlaying(started);setQuizSoundEnabled(started)}else setQuizSoundEnabled(false)}
  catch{setQuizSoundEnabled(false);music.current?.pause();if(alive.current){setPlaying(false);setError(true)}}
  finally{lock.current=false;if(alive.current)setBusy(false)}
 }
 return <div className="guest-controls"><audio ref={music} src="/audio/jingle-bells-v2.wav" preload="none" loop onPlaying={()=>{setPlaying(true);setQuizSoundEnabled(true)}} onPause={()=>{setPlaying(false);setQuizSoundEnabled(false)}} onWaiting={()=>setPlaying(false)} onError={()=>{setQuizSoundEnabled(false);setPlaying(false);setError(true)}}/><label className="guest-language"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18"/></svg><span aria-hidden="true">{lang.toUpperCase()}</span><select aria-label={t.lang} value={lang} onChange={e=>onLanguage(e.target.value as Lang)}><option value="uz">Oʻzbekça</option><option value="ru">Русский</option><option value="en">English</option></select></label><button type="button" className="guest-sound" aria-label={playing?t.off:t.on} aria-pressed={playing} disabled={busy} onClick={()=>void toggle()}><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9H3z"/>{playing?<><path d="M15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12"/></>:<path d="m16 9 6 6m0-6-6 6"/>}</svg></button>{error&&<p role="status" className="guest-sound-error">{t.error}</p>}</div>
}

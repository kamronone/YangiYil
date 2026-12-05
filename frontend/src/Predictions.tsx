import {useEffect,useState} from 'react'
import type {Lang} from './i18n'
import {telegram,miniAppLink} from './api'
import {predictionDay,predictionText} from './predictionModel'
import {HolidayIcon} from './HolidayArt'
import './predictions.css'
const copy={
 uz:{title:'2027-yil başorati',sub:'Har kuni yangi bayram tilagi.',reveal:'Tilakni oçiş',again:'Ertaga yangi tilak kutadi.',share:'Doʻstlarga yuboriş',note:'Bu faqat bayramona koʻngiloçar tilak, haqiqiy başorat emas.',invite:'Siz ham bugungi tilagingizni oçing!'},
 ru:{title:'Предсказание на 2027 год',sub:'Новое праздничное пожелание каждый день.',reveal:'Открыть пожелание',again:'Завтра вас ждёт новое пожелание.',share:'Отправить друзьям',note:'Это праздничное развлечение, а не настоящее предсказание.',invite:'Откройте и своё пожелание дня!'},
 en:{title:'2027 prediction',sub:'A new holiday wish every day.',reveal:'Reveal my wish',again:'Come back tomorrow for a new wish.',share:'Share with friends',note:'A festive wish for fun, not a real prediction.',invite:'Reveal your own daily wish!'}
}
export default function Predictions({lang,bot,userId}:{lang:Lang;bot:string;userId:string}){
 const t=copy[lang],[day,setDay]=useState(predictionDay),[revealedDay,setRevealedDay]=useState<number|null>(null)
 useEffect(()=>{
  const sync=()=>setDay(predictionDay())
  const timer=window.setInterval(sync,15000)
  document.addEventListener('visibilitychange',sync)
  return()=>{window.clearInterval(timer);document.removeEventListener('visibilitychange',sync)}
 },[])
 const revealed=revealedDay===day
 const wish=predictionText(lang,userId,day)
 const link=miniAppLink(bot,'page_predictions')||miniAppLink('YangiYil202Bot','page_predictions')
 const share='https://t.me/share/url?'+new URLSearchParams({url:link,text:'✨ '+t.title+'\n'+wish+'\n'+t.invite})
 return <section className="panel stack yy-predictions"><div className="ux-page-heading"><h1 className="ux-page-title">{t.title}</h1><p>{t.sub}</p></div><div className="yy-prediction-card" aria-live="polite"><HolidayIcon name="awards"/><strong>2027</strong>{revealed?<p>{wish}</p>:<p>{t.sub}</p>}</div>{!revealed?<button type="button" className="primary" onClick={()=>setRevealedDay(predictionDay())}>{t.reveal}</button>:<><a className="friends-share" href={share} target="_blank" rel="noopener noreferrer" onClick={e=>{const tg=telegram();if(tg?.openTelegramLink){e.preventDefault();tg.openTelegramLink(share)}}}>{t.share}</a><small>{t.again}</small></>}<small className="yy-prediction-note">{t.note}</small></section>
}

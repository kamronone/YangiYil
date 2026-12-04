import {memo,useEffect,useState} from 'react'
import {secondsLeft} from './domain'
import {Mascot} from './HolidayArt'
import {translations} from './i18n'
import type {Lang} from './i18n'
export default memo(function Countdown({lang,snow}:{lang:Lang;snow:boolean}){
 const [seconds,setSeconds]=useState(()=>secondsLeft())
 const t=(key:'until'|'newyear'|'days'|'hours'|'mins'|'secs')=>translations[lang][key]
 const preferences={snow}
 useEffect(()=>{
  let timer:number|undefined
  function stop(){if(timer!==undefined){window.clearInterval(timer);timer=undefined}}
  function tick(){const next=secondsLeft();setSeconds(next);if(next===0)stop()}
  function sync(){stop();if(document.visibilityState!=='visible')return;tick();if(secondsLeft()>0)timer=window.setInterval(tick,1000)}
  sync();document.addEventListener('visibilitychange',sync)
  return()=>{stop();document.removeEventListener('visibilitychange',sync)}
 },[])
 return <section className="hero"><div className="snow" hidden={!preferences.snow} aria-hidden="true">{Array.from({length:14},(_,i)=><i key={i} style={{left:(i*37%100)+'%',animationDelay:-(i%9)+'s'}}/>)}</div><div className="hero-greeting"><Mascot name="santa"/><div className="hero-year"><div className="eyebrow">{seconds?t('until'):t('newyear')}</div><div className="year">2027</div></div><Mascot name="snowman"/></div><div className="timer">{[Math.floor(seconds/86400),Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60].map((n,i)=><div className="digit" key={i}><b>{String(n).padStart(2,'0')}</b><small>{t((['days','hours','mins','secs'] as const)[i])}</small></div>)}</div></section>
})

import {useState} from 'react'
import {telegram} from './api'
import type {Lang} from './i18n'
import type {TreeTheme} from './friendThemes'
import {storyMedia,storyParams} from './storyModel'
const copy={
 uz:{button:'Storiesʼda ulaşiş',hint:'Bayram rasmi va izoh Telegram muharririda oçiladi.',error:'Stories oçilmadi. Rasmni saqlab, Telegramga yuklang.'},
 ru:{button:'Поделиться в Stories',hint:'Праздничная картинка и подпись откроются в редакторе Telegram.',error:'Не удалось открыть Stories. Сохраните PNG и загрузите его в Telegram.'},
 en:{button:'Share to Stories',hint:'Holiday artwork and caption open in the Telegram story editor.',error:'Could not open Stories. Save the PNG and upload it in Telegram.'}
}
export default function StoryAction({lang,theme,score,caption,link}:{lang:Lang;theme:TreeTheme;score?:number;caption:string;link:string}){
 const t=copy[lang],tg=telegram(),[error,setError]=useState(false)
 if(!tg?.shareToStory||tg.isVersionAtLeast?.('7.8')===false)return null
 function open(){
  setError(false)
  try{tg?.shareToStory?.(storyMedia(lang,theme,score),storyParams(caption,link,tg.initDataUnsafe?.user?.is_premium===true))}catch{setError(true)}
 }
 return <div className="stack"><button type="button" onClick={open}>{t.button}</button><small>{t.hint}</small>{error&&<small role="alert">{t.error}</small>}</div>
}

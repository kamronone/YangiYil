import type {Lang} from './i18n'
import type {State} from './domain'
import type {Preferences} from './preferences'
import {achievements} from './preferences'
import {lazy,Suspense} from 'react'
const OrnamentCollection=lazy(()=>import('./OrnamentCollection'))
import {HolidayIcon,SectionIntro,SectionHeading} from './HolidayArt'
const copy={
ru:{title:'Настройки',language:'Язык приложения',theme:'Оформление',dark:'Тёмная',light:'Светлая',system:'Системная',snow:'Праздничные анимации',profile:'Аккаунт',cloud:'Аккаунт',awards:'Достижения',demo:'Награды за ваши праздничные действия.',badges:['Первый Санта','Первое желание','Пять желаний','Первый день','Семь дней','Письмо в будущее']},
uz:{title:'Sozlamalar',language:'Ilova tili',theme:'Koʻriniş',dark:'Qoronği',light:'Yoruğ',system:'Tizim',snow:'Bayram animatsiyalari',profile:'Hisob',cloud:'Hisob',awards:'Yutuqlar',demo:'Bayramdagi yutuqlaringiz.',badges:['Birinçi Qorbobo','Birinçi tilak','Beşta tilak','Birinçi kun','Yetti kun','Kelajakka maktub']},
en:{title:'Settings',language:'App language',theme:'Appearance',dark:'Dark',light:'Light',system:'System',snow:'Festive animations',profile:'Account',cloud:'Account',awards:'Achievements',demo:'Rewards for your festive activities.',badges:['First Santa','First wish','Five wishes','First day','Seven days','Letter to the future']}}
export default function Settings({lang,preferences,onChange,onLanguage,onCloud}:{lang:Lang;preferences:Preferences;onChange:(v:Preferences)=>void;onLanguage:(v:Lang)=>void;onCloud:()=>void}){
 const t=copy[lang]
 const ux={ru:{saved:'Изменения сохраняются автоматически',appearance:'Внешний вид',motion:'Снег и праздничные эффекты'},uz:{saved:'Oʻzgarişlar avtomatik saqlanadi',appearance:'Koʻriniş',motion:'Qor va bayram effektlari'},en:{saved:'Changes are saved automatically',appearance:'Appearance',motion:'Snow and festive effects'}}[lang]
 return <><SectionHeading name="settings" title={t.title}/><section className="panel ux-settings-panel"><h2>{t.language}</h2><div className="ux-setting-options ux-language-options" role="group" aria-label={t.language}>{([['uz','Oʻzbekça'],['ru','Русский'],['en','English']] as const).map(([id,label])=><button key={id} aria-pressed={lang===id} onClick={()=>onLanguage(id)}><span>{label}</span>{lang===id&&<span className="ux-language-check" aria-hidden="true">✓</span>}</button>)}</div></section><section className="panel ux-settings-panel"><h2>{ux.appearance}</h2><div className="ux-theme-options" role="group" aria-label={t.theme}>{(['light','dark','system'] as const).map(theme=><button key={theme} aria-pressed={preferences.theme===theme} onClick={()=>onChange({...preferences,theme})}><span className={'ux-theme-swatch ux-theme-'+theme} aria-hidden="true"><i/><i/></span><span>{t[theme]}</span>{preferences.theme===theme&&<span className="ux-theme-check" aria-hidden="true">✓</span>}</button>)}</div><label className="toggle-line ux-motion-setting"><span>{ux.motion}</span><input type="checkbox" checked={preferences.snow} onChange={e=>onChange({...preferences,snow:e.target.checked})}/></label></section><section className="panel settings-account"><button className="settings-entry" onClick={onCloud}><HolidayIcon name="cloud"/><span>{t.cloud}</span><span className="feature-arrow" aria-hidden="true">›</span></button></section><p className="ux-settings-saved">{ux.saved}</p></>
}

export function Awards({lang,state,standalone=false,token}:{lang:Lang;state:State;standalone?:boolean;token?:string}){
 const t=copy[lang],earned=achievements(state)
 const icons=['santa','awards','tree','advent','games','capsule'] as const
 return <>{standalone&&<SectionIntro name="awards" title={t.awards}/>}<section className="panel"><h2 className="awards-total">{earned.filter(Boolean).length}/6</h2><div className="achievement-progress" role="progressbar" aria-label={t.awards} aria-valuemin={0} aria-valuemax={6} aria-valuenow={earned.filter(Boolean).length}><span style={{width:earned.filter(Boolean).length/6*100+'%'}}/></div><p>{t.demo}</p><div className="achievement-grid">{earned.map((done,i)=><div key={i} className={'achievement '+(done?'earned':'unearned')}><HolidayIcon name={icons[i]}/><strong>{t.badges[i]}</strong><small>{done?'✓':'—'}</small></div>)}</div></section>{token&&<Suspense fallback={null}><OrnamentCollection key={token} lang={lang} token={token}/></Suspense>}</>
}

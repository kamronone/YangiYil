import type {Lang} from './i18n'
import type {State} from './domain'
import type {Preferences,Theme} from './preferences'
import {achievements} from './preferences'
import {HolidayIcon,SectionIntro} from './HolidayArt'
const copy={
ru:{title:'Настройки',language:'Язык приложения',theme:'Оформление',dark:'Тёмная',light:'Светлая',system:'Системная',snow:'Праздничные анимации',profile:'Аккаунт',cloud:'Облачный режим',note:'Локальный профиль. Вход через Telegram доступен в облачном режиме.',awards:'Достижения',demo:'Достижения рассчитываются по локальному демо и не синхронизируются.',badges:['Первый Санта','Первое желание','Пять желаний','Первый день','Семь дней','Письмо в будущее']},
uz:{title:'Sozlamalar',language:'Ilova tili',theme:'Koʻrinish',dark:'Qorongʻi',light:'Yorugʻ',system:'Tizim',snow:'Bayram animatsiyalari',profile:'Hisob',cloud:'Bulutli rejim',note:'Mahalliy profil. Telegram orqali kirish bulutli rejimda mavjud.',awards:'Yutuqlar',demo:'Yutuqlar mahalliy demo asosida hisoblanadi va sinxronlanmaydi.',badges:['Birinchi Qorbobo','Birinchi tilak','Beshta tilak','Birinchi kun','Yetti kun','Kelajakka maktub']},
en:{title:'Settings',language:'App language',theme:'Appearance',dark:'Dark',light:'Light',system:'System',snow:'Festive animations',profile:'Account',cloud:'Cloud mode',note:'Local profile. Telegram sign-in is available in cloud mode.',awards:'Achievements',demo:'Achievements reflect the local demo and are not synced.',badges:['First Santa','First wish','Five wishes','First day','Seven days','Letter to the future']}}
export default function Settings({lang,state,preferences,onChange,onLanguage,onCloud}:{lang:Lang;state:State;preferences:Preferences;onChange:(v:Preferences)=>void;onLanguage:(v:Lang)=>void;onCloud:()=>void}){
 const t=copy[lang]
 return <><h1 className="section-heading"><HolidayIcon name="settings"/> {t.title}</h1><section className="panel stack"><h2 className="holiday-inline"><HolidayIcon name="cloud"/> {t.profile}</h2><p>{t.note}</p><button onClick={onCloud}>{t.cloud}</button></section><section className="panel stack"><label>{t.language}<select value={lang} onChange={e=>onLanguage(e.target.value as Lang)}><option value="uz">Oʻzbekcha</option><option value="ru">Русский</option><option value="en">English</option></select></label><label>{t.theme}<select value={preferences.theme} onChange={e=>onChange({...preferences,theme:e.target.value as Theme})}><option value="dark">{t.dark}</option><option value="light">{t.light}</option><option value="system">{t.system}</option></select></label><label className="toggle-line"><span>{t.snow}</span><input type="checkbox" checked={preferences.snow} onChange={e=>onChange({...preferences,snow:e.target.checked})}/></label></section><Awards lang={lang} state={state}/></>
}

export function Awards({lang,state,standalone=false}:{lang:Lang;state:State;standalone?:boolean}){
 const t=copy[lang],earned=achievements(state)
 const icons=['santa','awards','tree','advent','games','capsule'] as const
 return <>{standalone&&<SectionIntro name="awards" title={t.awards}/>}<section className="panel"><h2>{t.awards} · {earned.filter(Boolean).length}/6</h2><div className="achievement-progress" role="progressbar" aria-label={t.awards} aria-valuemin={0} aria-valuemax={6} aria-valuenow={earned.filter(Boolean).length}><span style={{width:earned.filter(Boolean).length/6*100+'%'}}/></div><p>{t.demo}</p><div className="achievement-grid">{earned.map((done,i)=><div key={i} className={'achievement '+(done?'earned':'unearned')}><HolidayIcon name={icons[i]}/><strong>{t.badges[i]}</strong><small>{done?'✓':'—'}</small></div>)}</div></section></>
}

import type {Lang} from './i18n'
import {translations} from './i18n'
import Countdown from './Countdown'
import {HolidayIcon,Mascot} from './HolidayArt'
import './home-v6.css'
type Tab='home'|'tree'|'friends'|'more'
type Destination=Tab|'shared'|'predictions'|'cards'|'santa'|'advent'|'capsule'|'games'|'awards'|'settings'
export function primaryTab(page:string):Tab{
 return page==='home'||page==='tree'||page==='friends'?page:'more'
}
export function backDestination(page:string,trail:readonly string[]):string{
 if(trail.length)return trail[trail.length-1]
 if(page==='admin')return 'cloud'
 if(page==='cloud')return 'settings'
 return primaryTab(page)==='more'&&page!=='more'?'more':'home'
}
export const uxCopy={
 uz:{hello:'Yangi yil muborak!',title:'Bayramni birga kutamiz!',sub:'Arçangizni bezang yoki doʻstlaringiz bilan oʻynang.',wish:'Tilak bildiring',wishText:'Tilak yozing, arçangizda bezak paydo boʻladi.',wishAction:'Arçani bezaş',friends:'Doʻstlar bilan oʻynang',friendsText:'10 ta savolga javob bering va doʻstlaringizni taklif qiling.',friendsAction:'Doʻstlar arçasi',extra:'Yana nimalar bor?',more:'Barça boʻlimlar',moreTitle:'Yana',moreSub:'Oʻyinlar, sovğalar va sozlamalar.',tabs:{home:'Boş sahifa',tree:'Tilaklar',friends:'Doʻstlar',more:'Yana'},settingsSub:'Til, mavzu va hisob'},
 ru:{hello:'С Новым годом!',title:'Встречаем Новый год!',sub:'Украсьте свою ёлку или поиграйте с друзьями.',wish:'Загадайте желание',wishText:'Напишите желание, и на вашей ёлке появится игрушка.',wishAction:'Украсить ёлку',friends:'Поиграйте с друзьями',friendsText:'Ответьте на 10 вопросов и пригласите друзей пройти ваш тест.',friendsAction:'Ёлка друзей',extra:'Ещё развлечения',more:'Все разделы',moreTitle:'Ещё',moreSub:'Игры, подарки и настройки.',tabs:{home:'Главная',tree:'Желания',friends:'Друзья',more:'Ещё'},settingsSub:'Язык, тема и аккаунт'},
 en:{hello:'Happy New Year!',title:'Celebrate together!',sub:'Decorate your tree or play with friends.',wish:'Make a wish',wishText:'Write a wish and a new ornament appears on your tree.',wishAction:'Decorate my tree',friends:'Play with friends',friendsText:'Answer 10 questions and invite friends to take your quiz.',friendsAction:'Friends tree',extra:'More activities',more:'All activities',moreTitle:'More',moreSub:'Games, gifts and settings.',tabs:{home:'Home',tree:'Wishes',friends:'Friends',more:'More'},settingsSub:'Language, theme and account'}
}
export function NavIcon({name}:{name:Tab}){
 return <svg className="ux-nav-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{name==='home'?<><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/></>:name==='tree'?<><path d="m12 2 5 7h-3l5 6h-4l5 5H4l5-5H5l5-6H7z"/><path d="M12 20v2"/></>:name==='friends'?<><circle cx="9" cy="7" r="3"/><path d="M2 21v-3a6 6 0 0 1 12 0v3M16 4a3 3 0 0 1 0 6m1 4a5 5 0 0 1 5 5v2"/></>:<><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></>}</svg>
}
const extras=[{id:'santa',sub:'santaSub'},{id:'advent',sub:'adventSub'},{id:'capsule',sub:'capsuleSub'},{id:'games',sub:'gamesSub'},{id:'awards',sub:'awardsSub'}] as const
function FeatureRow({name,label,description,onClick}:{name:typeof extras[number]['id']|'settings'|'tree';label:string;description:string;onClick:()=>void}){
 return <button className="ux-feature-row" onClick={onClick}><HolidayIcon name={name}/><span className="ux-row-text"><strong>{label}</strong><small>{description}</small></span><span className="ux-chevron" aria-hidden="true">›</span></button>
}
function CardRow({lang,onClick}:{lang:Lang;onClick:()=>void}){
 const c={uz:['Tabriknoma yaratiş','Yaqinlaringizni tabriklang'],ru:['Создать открытку','Поздравьте близких'],en:['Create a greeting card','Send holiday wishes']}[lang]
 return <FeatureRow name="capsule" label={c[0]} description={c[1]} onClick={onClick}/>
}
function PredictionRow({lang,onClick}:{lang:Lang;onClick:()=>void}){
 const c={uz:['2027-yil başorati','Bugungi bayram tilagini oçing'],ru:['Предсказание на 2027 год','Откройте пожелание дня'],en:['2027 prediction','Reveal your daily holiday wish']}[lang]
 return <FeatureRow name="awards" label={c[0]} description={c[1]} onClick={onClick}/>
}
function SharedRow({lang,onClick}:{lang:Lang;onClick:()=>void}){
 const c={uz:['Birgalikdagi arça','Oila va doʻstlar bilan bezang'],ru:['Совместная ёлка','Украсьте вместе с близкими'],en:['Shared tree','Decorate together']}[lang]
 return <FeatureRow name="tree" label={c[0]} description={c[1]} onClick={onClick}/>
}
export const homeActions=['tree','friends','cards','santa'] as const
export const homeActionCopy={
 uz:{tree:['Arça bezaş','Tilaklaringizni yozing'],friends:['Doʻstlik testi','Kim sizni yaxşi biladi?'],cards:['Tabriknoma','Yaqinlaringizni tabriklang'],santa:['Qurʼa taşlaş','Maxfiy Qorbobo']},
 ru:{tree:['Украсить ёлку','Загадайте желание'],friends:['Тест для друзей','Кто знает вас лучше?'],cards:['Создать открытку','Поздравьте близких'],santa:['Жеребьёвка','Тайный Санта']},
 en:{tree:['Decorate a tree','Make a wish'],friends:['Friendship quiz','Who knows you best?'],cards:['Create a card','Send holiday wishes'],santa:['Draw names','Secret Santa']}
} as const
export function HomeGuide({lang,snow,onNavigate}:{lang:Lang;snow:boolean;onNavigate:(p:Destination)=>void}){
 const c=uxCopy[lang],t=translations[lang],actions=homeActionCopy[lang]
 return <div className="ux-home yy-home-v6"><div className="ux-welcome"><h1>{c.title}</h1></div>
 <Countdown lang={lang} snow={snow}/>
 <div className="yy-home-actions">{homeActions.map(id=><button key={id} type="button" data-action={id} className={'yy-home-action yy-home-'+id} onClick={()=>onNavigate(id)}>
 <span className="yy-home-art">{id==='tree'?<img src="/wish-header.webp" alt="" width={64} height={64} decoding="async" fetchPriority="high"/>:id==='friends'?<Mascot name="snowman"/>:<HolidayIcon name={id==='cards'?'capsule':'santa'}/>}</span>
 <span className="yy-home-action-copy"><strong>{actions[id][0]}</strong><small>{actions[id][1]}</small></span><span className="yy-home-arrow" aria-hidden="true">›</span>
 </button>)}</div>
 <div className="ux-section-heading"><h2>{c.extra}</h2><button type="button" onClick={()=>onNavigate('more')}>{c.more} ›</button></div>
 <div className="ux-feature-list"><PredictionRow lang={lang} onClick={()=>onNavigate('predictions')}/><SharedRow lang={lang} onClick={()=>onNavigate('shared')}/>{extras.filter(v=>v.id==='advent'||v.id==='games').map(v=><FeatureRow key={v.id} name={v.id} label={t[v.id]} description={t[v.sub]} onClick={()=>onNavigate(v.id)}/>)}</div>
 </div>
}
export function MoreMenu({lang,onNavigate}:{lang:Lang;onNavigate:(p:Destination)=>void}){
 const c=uxCopy[lang],t=translations[lang]
 return <><div className="ux-page-heading"><h1 className="ux-page-title">{c.moreTitle}</h1><p>{c.moreSub}</p></div><div className="ux-feature-list"><CardRow lang={lang} onClick={()=>onNavigate('cards')}/><PredictionRow lang={lang} onClick={()=>onNavigate('predictions')}/><SharedRow lang={lang} onClick={()=>onNavigate('shared')}/>{extras.map(v=><FeatureRow key={v.id} name={v.id} label={v.id==='awards'?({uz:'Yutuqlar va bezaklar',ru:'Достижения и игрушки',en:'Achievements and ornaments'})[lang]:t[v.id]} description={t[v.sub]} onClick={()=>onNavigate(v.id)}/>)}</div><div className="ux-feature-list ux-settings-list"><FeatureRow name="settings" label={t.settings} description={c.settingsSub} onClick={()=>onNavigate('settings')}/></div></>
}

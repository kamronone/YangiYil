import {useEffect,useState} from 'react'
import type {Lang} from './i18n'
import {api} from './api'
import {collectionProgress} from './collectionModel'
import type {CollectionStats} from './collectionModel'
import './ornament-collection.css'
const copy={
 uz:{title:'Bezaklar toʻplami',hint:'Bayram topşiriqlarini bajarib bezaklarni oçing.',unlocked:'Oçilgan',locked:'Yopiq',loading:'Yuklanmoqda…',error:'Toʻplamni yuklab boʻlmadi.',note:'Bezaklar joriy natijalarga boğliq.',rarity:{common:'Oddiy',rare:'Noyob',epic:'Epik',legendary:'Afsonaviy'},names:['Şar','Şirinlik','Yurak','Qoʻnğiroq','Sovğa','Qubba','Qor parçası','Yulduz'],goals:['Bitta tilak yozing','Bitta kunni oçing','Doʻstlik testini yakunlang','Beşta tilak yozing','Maxfiy Qorboboda qatnaşing','Vaqt kapsulasini yarating','14 kunni oçing','Testda 10/10 natija oling']},
 ru:{title:'Коллекция игрушек',hint:'Открывайте украшения за праздничные действия.',unlocked:'Открыто',locked:'Закрыто',loading:'Загрузка…',error:'Не удалось загрузить коллекцию.',note:'Украшения зависят от текущих результатов.',rarity:{common:'Обычная',rare:'Редкая',epic:'Эпическая',legendary:'Легендарная'},names:['Шар','Конфета','Сердце','Колокольчик','Подарок','Шишка','Снежинка','Звезда'],goals:['Напишите одно желание','Откройте один день','Пройдите тест друга','Напишите пять желаний','Вступите в Тайного Санту','Создайте капсулу времени','Откройте 14 дней','Получите 10/10 в тесте']},
 en:{title:'Ornament collection',hint:'Unlock ornaments through festive activities.',unlocked:'Unlocked',locked:'Locked',loading:'Loading…',error:'Could not load collection.',note:'Ornaments reflect your current progress.',rarity:{common:'Common',rare:'Rare',epic:'Epic',legendary:'Legendary'},names:['Bauble','Candy','Heart','Bell','Gift','Pinecone','Snowflake','Star'],goals:['Write one wish','Open one day','Finish a friend quiz','Write five wishes','Join Secret Santa','Create a time capsule','Open 14 days','Score 10/10 in a quiz']}
}
export default function OrnamentCollection({lang,token}:{lang:Lang;token:string}){
 const t=copy[lang],[stats,setStats]=useState<CollectionStats|null>(null),[error,setError]=useState(false)
 useEffect(()=>{let active=true,running=false
  async function load(){if(!active||running||document.visibilityState!=='visible')return;running=true;try{const data=await api<CollectionStats>('/api/awards/collection',token);if(active){setStats(data);setError(false)}}catch{if(active)setError(true)}finally{running=false}}
  void load();const timer=window.setInterval(load,60000);document.addEventListener('visibilitychange',load);window.addEventListener('online',load)
  return()=>{active=false;window.clearInterval(timer);document.removeEventListener('visibilitychange',load);window.removeEventListener('online',load)}
 },[token])
 const items=stats?collectionProgress(stats):null,count=items?.filter(v=>v.unlocked).length??0
 return <section className="panel stack yy-collection"><h2>{t.title}</h2><p>{t.hint}</p>{items?<><div className="wish-tree-toolbar"><span>{t.unlocked}</span><strong>{count}/{items.length}</strong></div><div className="achievement-progress" role="progressbar" aria-label={t.unlocked} aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={count}><span style={{width:count/items.length*100+'%'}}/></div><div className="yy-collection-grid">{items.map((v,i)=><article key={v.id} className={'yy-collection-card rarity-'+v.rarity+(v.unlocked?' unlocked':' locked')}><img src={'/ornaments/'+v.id+'.svg'} width={56} height={64} alt="" loading="lazy"/><strong>{t.names[i]}</strong><small>{t.rarity[v.rarity]}</small><span>{v.unlocked?'✓ '+t.unlocked:t.locked+' · '+v.progress+'/'+v.target}</span><small>{t.goals[i]}</small></article>)}</div><small>{t.note}</small></>:!error?<p role="status">{t.loading}</p>:null}{error&&<p className="error" role="alert">{t.error}</p>}</section>
}

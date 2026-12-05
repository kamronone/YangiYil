import {useEffect,useRef,useState} from 'react'
import {api,ApiError} from './api'
import type {Lang} from './i18n'
import './shared-ranking.css'
const copy={
 uz:{title:'Arçalar reytingi',hint:'Eng koʻp bezak toʻplagan 50 ta arça.',empty:'Hali ishtirokçilar yoʻq.',count:'Bezaklar',enabled:'Reytingda qatnaşmoqda',disabled:'Reytingda qatnaşiş',privacy:'Arça nomi va bezaklar soni reytingda koʻrinadi. Ismlar, tilaklar va taklif havolasi koʻrsatilmaydi.',error:'Soʻrov bajarilmadi. Qayta urining.',loading:'Yuklanmoqda…'},
 ru:{title:'Рейтинг ёлок',hint:'50 ёлок с наибольшим числом украшений.',empty:'Пока нет участников.',count:'Украшений',enabled:'Участвует в рейтинге',disabled:'Участвовать в рейтинге',privacy:'В рейтинге будут видны название ёлки и число украшений. Имена, пожелания и ссылка-приглашение не публикуются.',error:'Не удалось выполнить запрос. Попробуйте снова.',loading:'Загрузка…'},
 en:{title:'Tree leaderboard',hint:'Top 50 trees by ornament count.',empty:'No participants yet.',count:'Ornaments',enabled:'Listed in leaderboard',disabled:'Join leaderboard',privacy:'The tree title and ornament count will appear in the leaderboard. Names, wishes and invitation links are not published.',error:'Request failed. Try again.',loading:'Loading…'}
}
type Entry={title:string;ornaments:number}
export function SharedRanking({token,lang}:{token:string;lang:Lang}){
 const t=copy[lang],[items,setItems]=useState<Entry[]|null>(null),[unavailable,setUnavailable]=useState(false),[error,setError]=useState(false)
 useEffect(()=>{
  let alive=true,running=false
  async function load(){if(!alive||running||document.visibilityState!=='visible')return;running=true
   try{const next=await api<Entry[]>('/api/friends/shared-ranking',token);if(alive){setItems(next);setUnavailable(false);setError(false)}}
   catch(e){if(alive){setUnavailable(e instanceof ApiError&&e.status===503);setError(true)}}finally{running=false}
  }
  void load();const timer=window.setInterval(()=>void load(),60000);document.addEventListener('visibilitychange',load)
  return()=>{alive=false;window.clearInterval(timer);document.removeEventListener('visibilitychange',load)}
 },[token])
 if(unavailable)return null
 return <section className="panel stack yy-ranking"><h2>{t.title}</h2><p className="friends-privacy">{t.hint}</p>{items===null&&!error&&<small role="status">{t.loading}</small>}{items?.length===0&&<p>{t.empty}</p>}{items?.map((v,i)=><div className="yy-ranking-row" key={i}><span className="yy-ranking-rank">{i===0?'🥇':i===1?'🥈':i===2?'🥉':i+1}</span><strong>{v.title}</strong><span aria-label={t.count+' '+v.ornaments}>{v.ornaments} 🎄</span></div>)}{error&&<small role="alert">{t.error}</small>}</section>
}
export function RankingConsent({id,token,lang}:{id:string;token:string;lang:Lang}){
 const t=copy[lang],path='/api/friends/shared/'+id+'/ranking'
 const [enabled,setEnabled]=useState<boolean|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(false)
 const pending=useRef(false)
 useEffect(()=>{let alive=true;setEnabled(null);setError(false);api<{enabled:boolean}>(path,token).then(r=>{if(alive)setEnabled(r.enabled)}).catch(e=>{if(alive&&!(e instanceof ApiError&&e.status===503))setError(true)});return()=>{alive=false}},[path,token])
 async function toggle(next:boolean){if(pending.current)return;pending.current=true;setBusy(true);setError(false);try{const r=await api<{enabled:boolean}>(path,token,'PUT',{enabled:next});setEnabled(r.enabled)}catch{setError(true)}finally{pending.current=false;setBusy(false)}}
 if(enabled===null)return error?<small role="alert">{t.error}</small>:null
 return <div className="yy-ranking-consent stack"><label className="toggle-line"><span>{enabled?t.enabled:t.disabled}</span><input type="checkbox" checked={enabled} disabled={busy} onChange={e=>void toggle(e.target.checked)}/></label><small>{t.privacy}</small>{error&&<small role="alert">{t.error}</small>}</div>
}

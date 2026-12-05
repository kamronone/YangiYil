import {useState} from 'react'
import TreeStory from './TreeStory'
import AnonymousGreetings from './AnonymousGreetings'
import type {Lang} from './i18n'
import type {FriendTree} from './friendLive'
import {themeCopy} from './friendThemes'
import {api} from './api'
import {friendOrnaments} from './friendQuiz'
import {themeTreeSrc,themeOrnamentSrc,giftOrnamentPosition} from './themeArt'
export default function GiftTree({tree,link,lang,token,busy,sharing,shareError,onShare,onRefresh,onDelete,onOwnTree}:{tree:FriendTree;link:string;lang:Lang;token:string;busy:boolean;sharing:boolean;shareError:boolean;onShare:()=>void;onRefresh:()=>Promise<void>;onDelete:()=>void;onOwnTree:()=>void}){
 const t=themeCopy[lang],options=tree.gift_options??[],own=tree.is_owner
 const [choice,setChoice]=useState<number|null>(null),[sending,setSending]=useState(false),[error,setError]=useState(false),[page,setPage]=useState(0)
 const board=friendOrnaments(tree.results,page)
 const saved=tree.my_gift_choice!=null
 async function vote(){
  if(choice===null||sending||saved)return
  setSending(true);setError(false)
  try{await api('/api/friends/trees/'+tree.id+'/gift',token,'POST',{choice});await onRefresh()}catch{setError(true)}finally{setSending(false)}
 }
 return <section className="panel gift-tree stack themed-tree" data-tree-theme="gifts">
 <div className="ux-board-title"><span>{t.gifts}</span><h1>{tree.nickname}</h1></div>
 <div className="tree wish-tree-scene friends-scene"><img className="wish-tree-image" decoding="async" src={themeTreeSrc("gifts")} alt="" width={420} height={388}/>{board.items.map(({result:r},i)=>{const {x,y}=giftOrnamentPosition(i);return <div key={r.id} className="friends-bauble friends-unique" style={{left:x+'%',top:y+'%'}}><img src={themeOrnamentSrc(r.id,"gifts")} alt="" width={80} height={96}/></div>})}</div>
 {own?<><div className="wish-tree-toolbar"><span>{t.votes}</span><strong>{tree.results.length}</strong></div><button className="primary" disabled={busy||sharing} onClick={onShare}>{sharing?'…':t.send}</button>{shareError&&<p role="alert" className="error">{t.retry}</p>}{link&&<><TreeStory id={tree.id} lang={lang} token={token} link={link}/></>}<div className="gift-options-summary">{options.map((v,i)=><div key={i} className="gift-vote-count"><span>{v}</span><strong>{tree.results.filter(r=>r.gift_choice===i).length}</strong></div>)}</div>{tree.results.length?tree.results.map(r=><div className="listrow gift-friend-choice" key={r.id}><span>{r.nickname}</span><strong>{options[r.gift_choice??-1]??'—'}</strong></div>):<p className="friends-privacy">{t.none}</p>}{board.pageCount>1&&<div className="wish-pagination"><button disabled={board.page===0} onClick={()=>setPage(board.page-1)}>‹</button><span>{board.page+1}/{board.pageCount}</span><button disabled={board.page===board.pageCount-1} onClick={()=>setPage(board.page+1)}>›</button></div>}<button className="friends-delete" disabled={busy} onClick={()=>{if(window.confirm(t.deleteConfirm))onDelete()}}>{({ru:"Удалить ёлку",uz:"Arçani oʻçiriş",en:"Delete tree"})[lang]}</button></>:saved?<div className="gift-saved"><h2>{t.saved}</h2><p>{t.chosen}</p><strong>{options[tree.my_gift_choice!]}</strong><button className="primary" onClick={onOwnTree}>{({ru:"Создать свою ёлку",uz:"Oʻz arçamni yaratiş",en:"Create my own tree"})[lang]} ›</button></div>:<><h2>{t.choose} {tree.nickname}?</h2><div className="gift-choices">{options.map((v,i)=><button key={i} type="button" aria-pressed={choice===i} disabled={sending} onClick={()=>setChoice(i)}><span aria-hidden="true">🎁</span><strong>{v}</strong><span aria-hidden="true">{choice===i?'✓':''}</span></button>)}</div><button className="primary" disabled={choice===null||sending} onClick={()=>void vote()}>{t.confirm}</button>{error&&<p role="alert" className="error">{t.retry}</p>}</>}
 <AnonymousGreetings key={tree.id} treeId={tree.id} token={token} lang={lang}/><p className="friends-privacy">{t.privacy}</p></section>
}

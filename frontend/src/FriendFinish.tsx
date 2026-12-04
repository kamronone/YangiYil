import type {Lang} from './i18n'
import {branchLevel,branchTitle,rankPosition,scoreSummary} from './friendQuiz'
import {ornamentSrc} from './ornamentArt'
const copy={
 ru:{title:['В начале пути!','На средней ветке!','Почти у звезды!','На самой вершине!'],body:['Теперь вы знаете друга немного лучше.','Неплохо! Вы уже многое знаете о друге.','Отлично! Вы очень хорошо знаете друга.','Все ответы совпали!'],correct:'Правильно',wrong:'Ошибок',branch:'Ветка',rank:'Место',pending:'Уточняется',saved:'Ваш результат сохранён',own:'Моя ёлка'},
 uz:{title:['Arça tagidasiz!','Oʻrta şoxdasiz!','Yulduzga yaqin!','Eng yuqoridasiz!'],body:['Endi doʻstingizni yaxşiroq bilasiz.','Yomon emas! Doʻstingiz haqida ança bilasiz.','Ajoyib! Doʻstingizni juda yaxşi bilasiz.','Barça javoblar mos keldi!'],correct:'Toʻğri',wrong:'Xato',branch:'Şox',rank:'Oʻrin',pending:'Aniqlanmoqda',saved:'Natijangiz saqlandi',own:'Mening arçam'},
 en:{title:['At the beginning!','On the middle branch!','Almost at the star!','At the very top!'],body:['Now you know your friend a little better.','Nice! You already know a lot about your friend.','Excellent! You know your friend very well.','Every answer matched!'],correct:'Correct',wrong:'Incorrect',branch:'Branch',rank:'Rank',pending:'Updating',saved:'Your result is saved',own:'My tree'}
}
export default function FriendFinish({lang,score,rank,nickname,player,onOwnTree}:{lang:Lang;score:number;rank:number|null;nickname:string;player:string;onOwnTree:()=>void}){
 const t=copy[lang],s=scoreSummary(score),level=branchLevel(score),tier=['base','middle','high','star'].indexOf(branchTitle(score)),pos=rankPosition(score,0)
 return <section className={'friend-finale '+(score===10?'perfect':'')}>
 <div className="finale-scene"><div className="climb-stars" aria-hidden="true"/><span className="finale-owner">{nickname}</span><div className="finale-tree"><img src="/wish-tree-empty.webp" width={420} height={388} alt=""/><div className="finale-ornament" style={{left:pos.x+'%',top:pos.y+'%'}}><img src={ornamentSrc(player)} alt=""/><span>{player}</span></div>{score===10&&<span className="finale-star" aria-hidden="true">✦</span>}</div></div>
 <div className="finale-sheet"><h2>{t.title[tier]}</h2><p>{t.body[tier]}</p><div className="finale-metrics"><div><strong>{s.correct}/10</strong><small>{t.correct}</small></div><div><strong>{level}/10</strong><small>{t.branch}</small></div><div><strong>{rank===null?'…':'#'+rank}</strong><small>{t.rank}</small></div></div><div className="finale-meter" aria-label={s.percent+'%'}><span style={{width:s.percent+'%'}}/></div><p className="finale-note" role="status">{s.incorrect} · {t.wrong} · {t.saved}</p><button className="primary" onClick={onOwnTree}>{t.own} ›</button></div>
 </section>
}

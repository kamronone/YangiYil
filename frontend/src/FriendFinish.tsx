import type {CSSProperties} from 'react'
import type {Lang} from './i18n'
import {branchLevel,branchTitle,scoreSummary} from './friendQuiz'
const copy={
 ru:{title:['В начале пути!','На средней ветке!','Почти у звезды!','На самой вершине!'],body:['Теперь вы знаете друга немного лучше.','Неплохо! Вы уже многое знаете о друге.','Отлично! Вы очень хорошо знаете друга.','Все ответы совпали!'],correct:'Правильных ответов',wrong:'Ошибок',branch:'Ветка',rank:'Место',pending:'Уточняется',saved:'Ваш результат сохранён',own:'Моя ёлка'},
 uz:{title:['Arça tagidasiz!','Oʻrta şoxdasiz!','Yulduzga yaqin!','Eng yuqoridasiz!'],body:['Endi doʻstingizni yaxşiroq bilasiz.','Yomon emas! Doʻstingiz haqida ança bilasiz.','Ajoyib! Doʻstingizni juda yaxşi bilasiz.','Barça javoblar mos keldi!'],correct:'Toʻğri javob',wrong:'Xato',branch:'Şox',rank:'Oʻrin',pending:'Aniqlanmoqda',saved:'Natijangiz saqlandi',own:'Mening arçam'},
 en:{title:['At the beginning!','On the middle branch!','Almost at the star!','At the very top!'],body:['Now you know your friend a little better.','Nice! You already know a lot about your friend.','Excellent! You know your friend very well.','Every answer matched!'],correct:'Correct answers',wrong:'Incorrect',branch:'Branch',rank:'Rank',pending:'Updating',saved:'Your result is saved',own:'My tree'}
}
export default function FriendFinish({lang,score,rank,onOwnTree}:{lang:Lang;score:number;rank:number|null;onOwnTree?:()=>void}){
 const t=copy[lang],s=scoreSummary(score),level=branchLevel(score),tier=['base','middle','high','star'].indexOf(branchTitle(score))
 return <section className={'friend-finale '+(score===10?'perfect':'')}>
 <div className="finale-sheet">{s.correct===10&&<div className="finale-celebration" aria-hidden="true">{Array.from({length:16},(_,i)=><i key={i} style={{'--angle':`${i*22.5}deg`,animationDelay:`${(i%4)*45}ms`} as CSSProperties}/>)}<strong>★</strong></div>}<h2>{t.title[tier]}</h2><p>{t.body[tier]}</p><div className="finale-metrics"><div><strong>{s.correct}/10</strong><small>{t.correct} · {s.percent}%</small></div><div><strong>{level}/10</strong><small>{t.branch}</small></div><div><strong title={rank===null?t.pending:undefined}>{rank===null?'…':'#'+rank}</strong><small>{t.rank}</small></div></div><div className="finale-meter" aria-label={s.percent+'%'}><span style={{width:s.percent+'%'}}/></div><p className="finale-note" role="status">{t.wrong}: {s.incorrect} · {t.saved}</p>{onOwnTree&&<button className="primary" onClick={onOwnTree}>{t.own} ›</button>}</div>
 </section>
}

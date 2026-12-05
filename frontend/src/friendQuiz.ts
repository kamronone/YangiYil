import {friendInvite} from './friendLaunch'
export {friendInvite,friendLaunch} from './friendLaunch'
import type {Lang} from './i18n'
import {miniAppLink} from './api'
type Question=[string,string,string,string,string]
export const questions:Record<Lang,Question[]>={
ru:[
['Идеальный вечер?','Дома','С друзьями','В кино','На прогулке'],
['Любимый сезон?','Зима','Весна','Лето','Осень'],
['Что выберу пить?','Чай','Кофе','Сок','Воду'],
['Какой подарок больше понравится?','Книга','Впечатление','Сладости','Сюрприз'],
['В поездке важнее всего?','Природа','Еда','История','Компания'],
['Как обычно отвечаю на сообщения?','Сразу','Через час','Вечером','Когда вспомню'],
['Когда говорю «через 5 минут»?','Ровно 5 минут','15 минут','Полчаса','Ещё собираюсь'],
['Что люблю на Новый год?','Подарки','Огоньки','Семейный ужин','Снег'],
['Что поднимает настроение?','Музыка','Юмор','Вкусная еда','Разговор'],
['Моя мечта на 2027?','Путешествие','Успех в учёбе или работе','Здоровье','Больше времени с близкими']],
uz:[
['Eng yaxşi oqşom?','Uyda','Doʻstlar bilan','Kinoda','Sayrda'],
['Sevimli faslim?','Qiş','Bahor','Yoz','Kuz'],
['Qaysi içimlikni tanlayman?','Çoy','Qahva','Şarbat','Suv'],
['Qaysi sovğa yoqadi?','Kitob','Taassurot','Şirinlik','Syurpriz'],
['Sayohatda eng muhimi?','Tabiat','Taom','Tarix','Hamrohlar'],
['Xabarlarga qaçon javob beraman?','Darhol','Bir soatda','Keçqurun','Eslasam'],
['«5 daqiqada çiqaman» desam?','Rostdan 5 daqiqa','15 daqiqa','Yarim soat','Hali tayyorlanyapman'],
['Yangi yilda nimani yoqtiraman?','Sovğalar','Çiroqlar','Oilaviy keçki ovqat','Qor'],
['Kayfiyatimni nima koʻtaradi?','Musiqa','Hazil','Mazali taom','Suhbat'],
['2027 yilgi orzum?','Sayohat','Oʻqiş yoki işda muvaffaqiyat','Salomatlik','Yaqinlar bilan koʻproq vaqt']],
en:[
['Ideal evening?','At home','With friends','At the movies','A walk'],
['Favorite season?','Winter','Spring','Summer','Autumn'],
['Which drink would I choose?','Tea','Coffee','Juice','Water'],
['Favorite kind of gift?','A book','An experience','Sweets','A surprise'],
['Most important on a trip?','Nature','Food','History','Company'],
['When do I answer messages?','Immediately','In an hour','In the evening','When I remember'],
['When I say “5 minutes”?','Exactly 5 minutes','15 minutes','Half an hour','Still getting ready'],
['Favorite part of New Year?','Gifts','Lights','Family dinner','Snow'],
['What cheers me up?','Music','Humor','Good food','A conversation'],
['My dream for 2027?','Travel','Success at work or school','Health','More time with loved ones']]
}
export function quizScore(a:readonly number[],b:readonly number[]){if(a.length!==10||b.length!==10)throw Error('Invalid quiz');return a.reduce((n,v,i)=>n+Number(v===b[i]),0)}

export function rankPosition(score:number,index:number){const y=76-Math.max(0,Math.min(10,score))*4.9;const offset=(index%2?1:-1)*(4+(Math.floor(index/2)%5)*4);return {x:50+offset*Math.max(.35,Math.min(1,(y-15)/45)),y}}


export function friendShareLink(id:string,bot:string){
 if(!friendInvite('#friends='+id))throw Error('Invalid tree')
 return miniAppLink(bot,'friends_'+id)
}

export function answerArtwork(question:number,choice:number){
 if(!Number.isInteger(question)||!Number.isInteger(choice)||choice<0||choice>3)return null
 if(question>=0&&question<=2)return {kind:'set-a',position:(choice/3*100)+'% '+(question*50)+'%'}
 if(question>=3&&question<=5)return {kind:'set-b',position:(choice/3*100)+'% '+((question-3)*50)+'%'}
 if(question===6)return {kind:'time',position:(choice%2)*100+'% '+Math.floor(choice/2)*100+'%'}
 if(question>=7&&question<=9)return {kind:'set-c',position:(choice/3*100)+'% '+((question-7)*50)+'%'}
 return null
}

 // Sorted server results fill distinct branch slots, in descending rank order.
export const friendPageSize=10
const friendColors=['red','gold','green','blue'] as const
export function friendOrnaments<T extends {id:string;score:number}>(results:readonly T[],page=0){
 const pageCount=Math.max(1,Math.ceil(results.length/friendPageSize))
 const index=Math.min(pageCount-1,Math.max(0,Number.isFinite(page)?Math.floor(page):0))
 const levels=new Map<number,number>()
 const items=results.slice(index*friendPageSize,(index+1)*friendPageSize).map((result,i)=>{
  const level=Math.max(0,Math.min(10,result.score)),slot=levels.get(level)??0;levels.set(level,slot+1)
  const {x,y}=rankPosition(level,slot)
  // Spread identical scores within the same branch band; keep a strict height ordering across scores.
  const bandOffset=(Math.floor(slot/6))*1.3
  return {result,rank:index*friendPageSize+i+1,x,y:y+bandOffset,kind:friendColors[(index*friendPageSize+i)%friendColors.length]}
 })
 return {items,page:index,pageCount}
}

// Guest wording changes only the question, never the order of choices or answer indices.
export const guestQuestions:Record<Lang,string[]>={
 ru:['Какой вечер предпочитает этот друг?','Какое время года любит?','Какой напиток выберет?','Какой подарок больше понравится?','Что важнее всего в поездке?','Как обычно отвечает на сообщения?','Что значит его или её «через 5 минут»?','Что любит на Новый год?','Что поднимает настроение?','О чём мечтает в 2027 году?'],
 uz:['Qanday oqşomni yoqtiradi?','Qaysi faslni yoqtiradi?','Qaysi içimlikni tanlaydi?','Qaysi sovğani yoqtiradi?','Sayohatda nima eng muhim?','Xabarlarga qaçon javob beradi?','«5 daqiqada çiqaman» desa?','Yangi yilda nimani yoqtiradi?','Kayfiyatini nima koʻtaradi?','2027 yilgi orzusi nima?'],
 en:['What is their ideal evening?','What is their favorite season?','Which drink would they choose?','What kind of gift would they like?','What matters most to them on a trip?','When do they answer messages?','What do they mean by “5 minutes”?','What do they love about New Year?','What cheers them up?','What is their dream for 2027?']
}
export function friendView(tree:{is_owner:boolean;my_score:number|null}|null):'intro'|'guest'|'board'{
 return !tree?'intro':!tree.is_owner&&tree.my_score===null?'guest':'board'
}
export function scoreSummary(score:number){
 if(!Number.isInteger(score)||score<0||score>10)throw Error('Invalid score')
 return {correct:score,incorrect:10-score,percent:score*10}
}

// A branch measures correct answers, independently of leaderboard rank.
export function branchLevel(score:number){return scoreSummary(score).correct}
export function branchTitle(score:number):'base'|'middle'|'high'|'star'{
 const n=branchLevel(score);return n===10?'star':n>=7?'high':n>=4?'middle':'base'
}

// Single guest ornament: the top hook is anchored to an actual branch,
// rather than centering a gift and a floating name over the trunk.
export function guestOrnamentPosition(score:number,theme:'classic'|'newyear'|'gifts'='classic'){
 const anchors=[[35,76],[64,71],[42,66],[61,61],[38,56],[56,51],[43,46],[57,41],[46,36],[53,31],[50,25]] as const
 const i=Math.max(0,Math.min(10,Math.floor(Number.isFinite(score)?score:0)))
 if(i===10)return {x:50,y:theme==='newyear'?4:5}
 const [x,y]=anchors[i];return {x,y}
}

// Review edits replace exactly one local answer; never change the question order or saved scores.
export function replaceReviewedAnswer(answers:number[],index:number,choice:number):number[]{
 if(!Number.isInteger(index)||index<0||index>=answers.length||!Number.isInteger(choice)||choice<0||choice>3)return answers
 return answers.map((value,i)=>i===index?choice:value)
}

// The server supplies the best saved result and controls retry eligibility.
// Keep both attempt values in their original order, including a zero or a worse retry.
export function quizAttemptSummary(score:number,attempts:readonly number[],serverAllowsRetry:boolean){
 const valid=attempts.filter(v=>Number.isInteger(v)&&v>=0&&v<=10).slice(0,2)
 const history=valid.length?valid:[scoreSummary(score).correct]
 const best=Math.max(...history)
 return {attempts:history,best,canRetry:serverAllowsRetry&&history.length===1&&best<10&&score<10}
}

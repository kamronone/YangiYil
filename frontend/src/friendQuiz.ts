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
['Eng yaxshi oqshom?','Uyda','Doʻstlar bilan','Kinoda','Sayrda'],
['Sevimli faslim?','Qish','Bahor','Yoz','Kuz'],
['Qaysi ichimlikni tanlayman?','Choy','Qahva','Sharbat','Suv'],
['Qaysi sovgʻa yoqadi?','Kitob','Taassurot','Shirinlik','Syurpriz'],
['Sayohatda eng muhimi?','Tabiat','Taom','Tarix','Hamrohlar'],
['Xabarlarga qachon javob beraman?','Darhol','Bir soatda','Kechqurun','Eslasam'],
['«5 daqiqada chiqaman» desam?','Rostdan 5 daqiqa','15 daqiqa','Yarim soat','Hali tayyorlanyapman'],
['Yangi yilda nimani yoqtiraman?','Sovgʻalar','Chiroqlar','Oilaviy kechki ovqat','Qor'],
['Kayfiyatimni nima koʻtaradi?','Musiqa','Hazil','Mazali taom','Suhbat'],
['2027 yilgi orzum?','Sayohat','Oʻqish yoki ishda muvaffaqiyat','Salomatlik','Yaqinlar bilan koʻproq vaqt']],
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
export function friendInvite(hash:string){const m=/^#friends=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(hash);return m?.[1]??''}
export function rankPosition(score:number,index:number){const y=76-Math.max(0,Math.min(10,score))*4.9;const offset=(index%2?1:-1)*(7+(Math.floor(index/2)%3)*7);return {x:50+offset*Math.max(.35,Math.min(1,(y-15)/45)),y}}

export function friendLaunch(hash:string,search:string,start?:string){
 const direct=friendInvite(hash)
 if(direct)return direct
 const param=start||new URLSearchParams(search).get('tgWebAppStartParam')||''
 return param.startsWith('friends_')?friendInvite('#friends='+param.slice(8)):''
}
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
const friendSlots=[[50,24],[41,36],[59,36],[34,49],[50,49],[66,49],[27,64],[42,64],[58,64],[73,64]] as const
const friendColors=['red','gold','green','blue'] as const
export function friendOrnaments<T extends {id:string;score:number}>(results:readonly T[],page=0){
 const pageCount=Math.max(1,Math.ceil(results.length/friendPageSize))
 const index=Math.min(pageCount-1,Math.max(0,Number.isFinite(page)?Math.floor(page):0))
 const items=results.slice(index*friendPageSize,(index+1)*friendPageSize).map((result,i)=>({
  result,rank:index*friendPageSize+i+1,x:friendSlots[i][0],y:friendSlots[i][1],kind:friendColors[(index*friendPageSize+i)%friendColors.length]
 }))
 return {items,page:index,pageCount}
}

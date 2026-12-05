import type {Lang} from './i18n'
export const wishes:Record<Lang,readonly string[]>={
 uz:['Yangi yil sizga yangi imkoniyatlar olib kelsin.','Bir ezgu niyatingiz amalga oşsin.','Doʻstlaringiz bilan unutilmas kunlar oʻtkazing.','Yangi bilimlar sizga ilhom bersin.','Kutilmagan quvonçli xabarlar koʻp boʻlsin.','Orzularingiz sari dadil qadam qoʻying.','Yaqinlaringiz bilan koʻproq vaqt oʻtkazing.','Kuniŋiz yaxşi yangiliklardan boşlansin.','Sevimli maşğulotingizga vaqt toping.','Mehnatingiz samarasini koʻring.','Yangi joylarni keşf eting.','Qalbingizda xotirjamlik va quvonç boʻlsin.'],
 ru:['Пусть новый год подарит вам новые возможности.','Пусть исполнится одно из ваших заветных желаний.','Пусть друзья подарят вам незабываемые моменты.','Пусть новые знания вдохновляют вас.','Пусть впереди будет больше приятных сюрпризов.','Сделайте смелый шаг навстречу своей мечте.','Проводите больше счастливых минут с близкими.','Пусть день начинается с хороших новостей.','Найдите время для любимого занятия.','Пусть ваш труд принесёт заслуженные плоды.','Откройте для себя новые места.','Пусть в душе будет больше спокойствия и радости.'],
 en:['May the new year bring you new opportunities.','May one of your dearest wishes come true.','May you share unforgettable moments with friends.','May new knowledge inspire you.','May pleasant surprises find you often.','Take a brave step toward your dream.','Spend more happy moments with loved ones.','May your day begin with good news.','Make time for something you love.','May your efforts bear fruit.','Discover new places.','May your heart find peace and joy.']
}
const dayMs=86400000,offsetMs=5*3600000
export function predictionDay(now=Date.now()){return Math.floor((now+offsetMs)/dayMs)}
export function predictionIndex(userId:string,day:number){
 let h=2166136261
 for(const c of userId)h=Math.imul(h^c.codePointAt(0)!,16777619)
 const n=wishes.en.length
 return (((h>>>0)%n+day*5)%n+n)%n
}
export function predictionText(lang:Lang,userId:string,day:number){return wishes[lang][predictionIndex(userId,day)]}

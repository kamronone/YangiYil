import type {Lang} from './i18n'
import {questions,guestQuestions,answerArtwork} from './friendQuiz'
export type TreeTheme='classic'|'newyear'|'gifts'
export const themes:TreeTheme[]=['classic','newyear','gifts']
export const themeCopy={
 ru:{label:'Тема ёлки',classic:'Кто меня лучше знает?',classicHint:'10 вопросов о себе',newyear:'Новый год',newyearHint:'10 праздничных вопросов',gifts:'Что мне подаришь?',giftsHint:'Друзья выбирают подарок',options:'Варианты подарков',option:'Подарок',hint:'Укажите от 2 до 4 разных вариантов.',choose:'Что подаришь',confirm:'Выбрать подарок',saved:'Ваш выбор сохранён!',chosen:'Выбранный подарок',votes:'Выбор друзей',none:'Пока никто не выбрал подарок.',privacy:'Это пожелание, а не покупка или обещание. Имя и выбор видны участникам.',send:'Отправить открытку',retry:'Не удалось сохранить выбор. Повторите.',delete:'Удалить ёлку',manage:'Управление ёлкой',deleteConfirm:'Удалить ёлку и все её результаты?'},
 uz:{label:'Arça mavzusi',classic:'Meni kim yaxşiroq biladi?',classicHint:'Oʻzingiz haqingizda 10 ta savol',newyear:'Yangi yil',newyearHint:'10 ta bayram savoli',gifts:'Menga nima sovğa qilasiz?',giftsHint:'Doʻstlar sovğa tanlaydi',options:'Sovğa variantlari',option:'Sovğa',hint:'2 tadan 4 tagaca turli sovğa yozing.',choose:'Qanday sovğa tanlaysiz',confirm:'Sovğani tanlaş',saved:'Tanlovingiz saqlandi!',chosen:'Tanlangan sovğa',votes:'Doʻstlar tanlovi',none:'Hali heç kim sovğa tanlamadi.',privacy:'Bu faqat istak, xarid yoki vaʼda emas. Ism va tanlov iştirokçilarga koʻrinadi.',send:'Tabriknoma yuboriş',retry:'Tanlov saqlanmadi. Qayta urining.',delete:'Arçani oʻçiriş',manage:'Arçani boşqariş',deleteConfirm:'Arça va barça natijalar oʻçirilsinmi?'},
 en:{label:'Tree theme',classic:'Who knows me best?',classicHint:'10 questions about you',newyear:'New Year',newyearHint:'10 festive questions',gifts:'What would you give me?',giftsHint:'Friends choose a gift',options:'Gift choices',option:'Gift',hint:'Enter 2 to 4 different gifts.',choose:'What would you give',confirm:'Choose gift',saved:'Your choice is saved!',chosen:'Chosen gift',votes:'Friends’ choices',none:'No gifts chosen yet.',privacy:'A preference, not a purchase or commitment. Participants can see your name and choice.',send:'Send invitation card',retry:'Could not save your choice. Try again.',delete:'Delete tree',manage:'Manage tree',deleteConfirm:'Delete your tree and all results?'}
}
const winter:Record<Lang,string[][]>={
 ru:[
 ['Любимое новогоднее блюдо?','Оливье','Плов','Мандарины','Торт'],
 ['Где встречать Новый год?','Дома','У друзей','В путешествии','В ресторане'],
 ['Какую ёлку выбрать?','Живую','Искусственную','Мини-ёлку','Не ставить'],
 ['Любимый цвет украшений?','Золото','Серебро','Красный','Разноцветный'],
 ['Лучший зимний день?','Снегопад','Солнце','Мороз','Тепло'],
 ['Что смотреть на праздник?','Комедию','Мультфильм','Концерт','Ничего'],
 ['Любимая праздничная музыка?','Колокольчики','Поп','Классика','Без музыки'],
 ['Что делать в полночь?','Загадать желание','Обнять близких','Позвонить друзьям','Смотреть салют'],
 ['Лучший зимний отдых?','Каток','Горы','Дома с чаем','Прогулка'],
 ['Главное желание на 2027?','Здоровье','Успех','Путешествия','Семейное счастье']],
 uz:[
 ['Sevimli bayram taomim?','Olivye','Oş','Mandarin','Tort'],
 ['Yangi yilni qayerda kutib olaman?','Uyda','Doʻstlar bilan','Sayohatda','Restoranda'],
 ['Qanday arça tanlayman?','Tabiiy','Sunʼiy','Kiçik arça','Arçasiz'],
 ['Bezaklarning sevimli rangi?','Oltin','Kumuş','Qizil','Rang-barang'],
 ['Eng yaxşi qiş kuni?','Qorli','Quyoşli','Sovuq','Iliq'],
 ['Bayramda nima koʻraman?','Komediya','Multfilm','Konsert','Heç narsa'],
 ['Sevimli bayram musiqam?','Qoʻnğiroqlar','Pop','Klassika','Musiqasiz'],
 ['Yarim tunda nima qilaman?','Tilak bildiraman','Yaqinlarimni quçoqlayman','Doʻstlarimga qoʻnğiroq qilaman','Muşakbozlikni koʻraman'],
 ['Qişda qanday dam olaman?','Muz maydoni','Toğlar','Uyda çoy bilan','Sayr'],
 ['2027 yilgi asosiy tilagim?','Salomatlik','Muvaffaqiyat','Sayohat','Oilaviy baxt']],
 en:[
 ['Favorite holiday food?','Olivier salad','Plov','Tangerines','Cake'],
 ['Where to celebrate New Year?','At home','With friends','On a trip','At a restaurant'],
 ['Which tree?','Real','Artificial','Mini tree','No tree'],
 ['Favorite ornament color?','Gold','Silver','Red','Multicolor'],
 ['Best winter day?','Snowy','Sunny','Frosty','Warm'],
 ['What to watch?','Comedy','Cartoon','Concert','Nothing'],
 ['Favorite festive music?','Bells','Pop','Classical','No music'],
 ['What to do at midnight?','Make a wish','Hug loved ones','Call friends','Watch fireworks'],
 ['Best winter break?','Ice skating','Mountains','Tea at home','A walk'],
 ['Biggest wish for 2027?','Health','Success','Travel','Family happiness']]
}
export function themeQuestions(theme:TreeTheme,lang:Lang){return theme==='newyear'?winter[lang]:questions[lang]}
const winterGuest:Record<Lang,string[]>={
 ru:['Какое новогоднее блюдо любит?','Где предпочитает встречать Новый год?','Какую ёлку выберет?','Какой цвет украшений любит?','Какой зимний день предпочитает?','Что любит смотреть на праздник?','Какую праздничную музыку любит?','Что сделает в полночь?','Как предпочитает отдыхать зимой?','Чего больше всего желает на 2027?'],
 uz:['Qaysi bayram taomini yoqtiradi?','Yangi yilni qayerda kutib oladi?','Qanday arça tanlaydi?','Bezaklarning qaysi rangini yoqtiradi?','Qanday qiş kunini yoqtiradi?','Bayramda nima koʻradi?','Qanday bayram musiqasini yoqtiradi?','Yarim tunda nima qiladi?','Qişda qanday dam oladi?','2027 yilgi asosiy tilagi nima?'],
 en:['What holiday food do they love?','Where would they celebrate New Year?','Which tree would they choose?','Which ornament color do they prefer?','What is their ideal winter day?','What do they like watching?','What festive music do they like?','What will they do at midnight?','How do they relax in winter?','What is their biggest wish for 2027?']
}
export function themeGuestQuestion(theme:TreeTheme,lang:Lang,index:number){
 return theme==='newyear'?winterGuest[lang][index]:guestQuestions[lang][index]
}
export function normalizeGifts(values:string[]){return values.map(v=>v.trim()).filter(Boolean)}
export function validGifts(values:string[]){const a=normalizeGifts(values);return a.length>=2&&a.length<=4&&a.every(v=>v.length<=60)&&new Set(a.map(v=>v.toLocaleLowerCase())).size===a.length}

// These positions are keyed by the stable answer order, not by translated text.
// Reuse matching original raster stickers where available; premium rows override legacy tiles.
const festiveAnswerArt=[
 [0, 'b:5',1,'c:6'],
 ['a:0','a:1','c:8',2],
 [3,4,5,6],
 [7,8,9,10],
 ['a:4','a:6',11,12],
 ['c:5',13,14,15],
 [16,'c:4',18,19],
 [20,'c:11',21,22],
 [23,'b:4','a:8','a:3'],
 ['c:10','c:9','c:8','c:11']
] as const
export function themeAnswerArtwork(theme:TreeTheme,question:number,choice:number){
 if(theme==='classic')return answerArtwork(question,choice)
 if(theme!=='newyear'||!Number.isInteger(question)||!Number.isInteger(choice)||choice<0||choice>3)return null
 const premium=question===0?['olivier','plov','mandarins','cake']:question===7?['wish','hug','call','fireworks']:null
 if(premium)return {kind:'premium-'+premium[choice],position:'50% 50%'}
 if(question>=1&&question<=4)return {kind:'premium-row-'+question,position:(choice/3*100)+'% 50%'}
 const tile=festiveAnswerArt[question]?.[choice]
 if(tile===undefined)return null
 if(typeof tile==='number')return {kind:'winter',position:((tile%4)/3*100)+'% '+(Math.floor(tile/4)/5*100)+'%'}
 const [set,index]=tile.split(':')
 const n=Number(index)
 return {kind:'set-'+set,position:((n%4)/3*100)+'% '+(Math.floor(n/4)*50)+'%'}
}

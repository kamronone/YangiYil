import type {Lang} from './i18n'
const notice={
 ru:['Конфиденциальность статистики','Для статистики посещений сохраняются дата, внутренний ID аккаунта, раздел и категория источника входа. Записи старше 30 дней удаляются при новых посещениях. Администратор видит агрегаты, а не ID. Тексты сообщений, ответы и сами ссылки не включаются в эту статистику.'],
 uz:['Statistika maxfiyligi','Taşrif statistikasi uçun sana, hisobning içki ID raqami, boʻlim va kiriş manbasi toifasi saqlanadi. 30 kundan eski yozuvlar yangi taşriflarda oʻçiriladi. Admin umumiy sonlarni koʻradi. Xabar matnlari, javoblar va havolalar bu statistikaga kirmaydi.'],
 en:['Analytics privacy','Visit statistics store the date, internal account ID, section and launch-source category. Records older than 30 days are removed during new visits. Admins see aggregates, not IDs. Message text, answers and actual links are not included in these statistics.']
}
export default function ActivityPrivacy({lang}:{lang:Lang}){return <details className="friends-privacy" style={{textAlign:'start',fontSize:12}}><summary>{notice[lang][0]}</summary><p>{notice[lang][1]}</p></details>}

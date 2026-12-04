import {Component} from 'react'
import type {ReactNode} from 'react'
import type {Lang} from './i18n'
const copy={ru:{loading:'Загрузка раздела…',error:'Не удалось открыть раздел. Проверьте подключение.',retry:'Перезагрузить приложение',back:'На главную'},uz:{loading:'Boʻlim yuklanmoqda…',error:'Boʻlimni oçib boʻlmadi. Aloqani tekşiring.',retry:'Ilovani qayta yuklaş',back:'Boş sahifaga'},en:{loading:'Loading section…',error:'Could not open this section. Check your connection.',retry:'Reload app',back:'Home'}}
export function ScreenLoading({lang}:{lang:Lang}){return <div className="panel screen-loading" role="status" aria-live="polite"><span className="screen-spinner" aria-hidden="true"/><span>{copy[lang].loading}</span></div>}
export default class ScreenBoundary extends Component<{lang:Lang;children:ReactNode;onBack?:()=>void},{failed:boolean}>{
 state={failed:false}
 static getDerivedStateFromError(){return {failed:true}}
 render(){const t=copy[this.props.lang];return this.state.failed?<section className="panel stack"><p className="error" role="alert">{t.error}</p><button type="button" className="primary" onClick={()=>window.location.reload()}>{t.retry}</button>{this.props.onBack&&<button type="button" onClick={this.props.onBack}>{t.back}</button>}</section>:this.props.children}
}

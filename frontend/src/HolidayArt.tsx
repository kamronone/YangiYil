export const iconNames=['home','santa','tree','advent','capsule','settings','games','cloud','awards'] as const
export type IconName=typeof iconNames[number]
export type CardName='santa'|'tree'|'advent'|'capsule'|'games'|'awards'
const icons:Record<IconName,number>={home:0,santa:1,tree:2,advent:3,capsule:4,settings:5,games:6,cloud:7,awards:8}
const cards:Record<CardName,number>={santa:0,tree:1,advent:2,capsule:3,games:4,awards:5}
export function HolidayIcon({name,className=''}:{name:IconName;className?:string}){
 if(name==='settings')return <span className={'holiday-icon holiday-settings-icon '+className} aria-hidden="true"/>
 const n=icons[name]
 return <span className={'holiday-icon '+className} aria-hidden="true" style={{backgroundPosition:(n%3)*50+'% '+Math.floor(n/3)*50+'%'}}/>
}
export function HolidayArt({name}:{name:CardName}){
 const n=cards[name]
 return <span className="holiday-art" aria-hidden="true" style={{backgroundPosition:(n%2)*100+'% '+Math.floor(n/2)*50+'%'}}/>
}

export function SectionIntro({name,title,description}:{name:CardName;title:string;description?:string}){
 return <section className="section-intro"><div className="section-intro-copy"><h1>{title}</h1>{description&&<p>{description}</p>}</div><SectionArtwork name={name}/></section>
}
export function SectionHeading({name,title,description}:{name:IconName;title:string;description?:string}){
 return <div className="ux-page-heading ux-icon-heading"><HolidayIcon name={name}/><div><h1 className="ux-page-title">{title}</h1>{description&&<p>{description}</p>}</div></div>
}
export function BrandMark(){return <img src="/icon-192.png" width="44" height="44" className="brand-mark" alt=""/>}

export function Mascot({name,className=''}:{name:'santa'|'snowman';className?:string}){
 return <span aria-hidden="true" className={'mascot mascot-'+name+' '+className}/>
}
export function GiftReveal({name='santa'}:{name?:'santa'|'advent'|'awards'}){
 return <div className="gift-reveal" aria-hidden="true"><HolidayIcon name={name}/>{Array.from({length:6},(_,i)=><i key={i} style={{left:(12+i*15)+'%',top:(i%2?15:65)+'%',animationDelay:i*45+'ms'}}/>)}</div>
}

export function SectionArtwork({name}:{name:CardName}){
 if(name==='tree')return <img className="wish-header-art" src="/wish-header.webp" alt="" width={224} height={224} aria-hidden="true"/>
 const n=cards[name]
 return <span className="section-artwork" aria-hidden="true" style={{backgroundPosition:(n%3)*50+'% '+Math.floor(n/3)*100+'%'}}/>
}

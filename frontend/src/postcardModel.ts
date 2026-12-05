export const postcardThemes=[
 {id:'forest',top:'#163e32',bottom:'#081e1b',accent:'#ffdda0'},
 {id:'midnight',top:'#294a78',bottom:'#0b1733',accent:'#d3e7ff'},
 {id:'ruby',top:'#8b293d',bottom:'#321323',accent:'#ffe0a3'}
] as const
export function postcardText(value:string,max:number){return Array.from(value.replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim()).slice(0,max).join('')}
export function postcardLink(bot:string){return 'https://t.me/'+(/^[a-z0-9_]{5,32}$/i.test(bot)?bot:'YangiYil202Bot')+'?startapp=page_cards'}
export function postcardShareUrl(bot:string,text:string){return 'https://t.me/share/url?'+new URLSearchParams({url:postcardLink(bot),text})}

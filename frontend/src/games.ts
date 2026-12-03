export const symbols=['🎁','🎄','❄️','⭐','⛄','🔔','🧤','🦌'] as const
export function newDeck(random:()=>number=Math.random):string[]{
 const deck=[...symbols,...symbols] as string[]
 for(let i=deck.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}
 return deck
}
export function isMatch(deck:string[],a:number,b:number):boolean{
 return Number.isInteger(a)&&Number.isInteger(b)&&a>=0&&b>=0&&a<deck.length&&b<deck.length&&a!==b&&deck[a]===deck[b]
}

// Original synthesized bell arrangement of the public-domain 1857 Jingle Bells melody.
export const bellMelody:ReadonlyArray<readonly [number,number]>=[
 [64,1],[64,1],[64,2],[64,1],[64,1],[64,2],
 [64,1],[67,1],[60,1.5],[62,.5],[64,4],
 [65,1],[65,1],[65,1.5],[65,.5],[65,1],[64,1],[64,1],[64,.5],[64,.5],
 [64,1],[62,1],[62,1],[64,1],[62,2],[67,2],
 [64,1],[64,1],[64,2],[64,1],[64,1],[64,2],
 [64,1],[67,1],[60,1.5],[62,.5],[64,4],
 [65,1],[65,1],[65,1.5],[65,.5],[65,1],[64,1],[64,1],[64,.5],[64,.5],
 [67,1],[67,1],[65,1],[62,1],[60,4],[0,2]
]
export const noteFrequency=(note:number)=>440*2**((note-69)/12)
export function createGuestMusic(){
 let ctx:AudioContext|null=null,master:GainNode|null=null,timer:number|undefined,epoch=0
 const voices=new Set<OscillatorNode>()
 function stop(){
  epoch++;window.clearTimeout(timer);timer=undefined
  for(const voice of voices){try{voice.stop()}catch{}voice.disconnect()}
  voices.clear()
  master?.disconnect();master=null
  const old=ctx;ctx=null
  if(old&&old.state!=='closed')void old.close().catch(()=>{})
 }
 async function start(){
  stop()
  const current=epoch
  const Audio=window.AudioContext??(window as Window&{webkitAudioContext?:typeof AudioContext}).webkitAudioContext
  if(!Audio)throw Error('Audio unavailable')
  const audio=new Audio();ctx=audio
  try{await audio.resume()}catch(e){if(epoch===current)stop();throw e}
  if(epoch!==current||ctx!==audio)return false
  const output=audio.createGain();output.gain.value=.17;output.connect(audio.destination);master=output
  let step=0,next=audio.currentTime+.06
  const beat=60/116
  function bell(note:number,at:number,length:number){
   if(!note)return
   const frequency=noteFrequency(note)
   for(const [ratio,volume] of [[1,.26],[2,.075],[3,.035]]){
    const oscillator=audio.createOscillator(),gain=audio.createGain()
    oscillator.type='sine';oscillator.frequency.value=frequency*ratio
    gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(volume,at+.012)
    const decay=Math.min(.65,length*.88)
    gain.gain.exponentialRampToValueAtTime(.0001,at+Math.max(.04,decay))
    oscillator.connect(gain);gain.connect(output);voices.add(oscillator)
    oscillator.onended=()=>{voices.delete(oscillator);oscillator.disconnect();gain.disconnect()}
    oscillator.start(at);oscillator.stop(at+Math.max(.05,decay)+.02)
   }
  }
  function schedule(){
   if(epoch!==current||ctx!==audio)return
   if(next<audio.currentTime)next=audio.currentTime+.06
   while(next<audio.currentTime+.18){
    const [note,duration]=bellMelody[step]
    bell(note,next,duration*beat);next+=duration*beat;step=(step+1)%bellMelody.length
   }
   timer=window.setTimeout(schedule,70)
  }
  schedule();return true
 }
 return {start,stop}
}

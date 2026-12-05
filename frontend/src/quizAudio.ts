// Short original synthesized cues. The existing music switch is the opt-in for all quiz audio.
export type QuizSound='correct'|'wrong'|'victory'
export function quizSoundForAnswer(correct:boolean|undefined,complete:boolean,score:number):QuizSound|null{
 if(typeof correct!=='boolean')return null
 return correct?(complete&&score===10?'victory':'correct'):'wrong'
}
type Note=readonly [frequency:number,offset:number,duration:number,volume:number]
const cues:Record<QuizSound,readonly Note[]>={
 correct:[[784,0,.13,.075],[1175,.09,.23,.055]],
 wrong:[[330,0,.12,.045],[247,.09,.15,.035]],
 victory:[[523,0,.19,.07],[659,.12,.19,.065],[880,.24,.25,.06],[1047,.42,.42,.055]]
}
let enabled=false,context:AudioContext|null=null,master:GainNode|null=null
export function setQuizSoundEnabled(value:boolean){
 enabled=value
 if(!value&&context&&master){try{master.gain.cancelScheduledValues(context.currentTime);master.gain.setValueAtTime(0,context.currentTime)}catch{/* Audio is optional. */}}
 if(value&&context&&master){try{master.gain.setValueAtTime(1,context.currentTime)}catch{/* Audio is optional. */}}
}
// Invoke within a genuine tap (including on iOS), before awaiting network requests.
export function unlockQuizSound(){
 if(!enabled)return
 try{
  if(!context||context.state==='closed'){
   const Ctor=window.AudioContext??(window as Window&{webkitAudioContext?:typeof AudioContext}).webkitAudioContext
   if(!Ctor)return
   context=new Ctor()
   master=context.createGain();master.gain.value=1;master.connect(context.destination)
  }
  if(context.state!=='running')void context.resume().catch(()=>{})
 }catch{/* Browser audio support is not required to answer questions. */}
}
export function playQuizSound(sound:QuizSound|null){
 if(!sound||!enabled||!context||!master||context.state!=='running'||document.hidden)return
 try{
  const c=context,out=master,t=c.currentTime+.015
  for(const [frequency,offset,duration,volume] of cues[sound]){
   const start=t+offset,end=start+duration
   const oscillator=c.createOscillator(),gain=c.createGain()
   oscillator.type='sine';oscillator.frequency.value=frequency
   gain.gain.setValueAtTime(.0001,start)
   gain.gain.exponentialRampToValueAtTime(volume,start+.015)
   gain.gain.exponentialRampToValueAtTime(.0001,end)
   oscillator.connect(gain);gain.connect(out)
   oscillator.onended=()=>{oscillator.disconnect();gain.disconnect()}
   oscillator.start(start);oscillator.stop(end+.01)
  }
 }catch{/* Never interrupt a saved answer because of sound. */}
}

import {mkdirSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
// Original instrumental recording of the public-domain Jingle Bells melody.
// Render a standard mono 16-bit PCM WAV at build time, not inside the iPhone WebView.
const melody=[
 [64,1],[64,1],[64,2],[64,1],[64,1],[64,2],
 [64,1],[67,1],[60,1.5],[62,.5],[64,4],
 [65,1],[65,1],[65,1.5],[65,.5],[65,1],[64,1],[64,1],[64,.5],[64,.5],
 [64,1],[62,1],[62,1],[64,1],[62,2],[67,2],
 [64,1],[64,1],[64,2],[64,1],[64,1],[64,2],
 [64,1],[67,1],[60,1.5],[62,.5],[64,4],
 [65,1],[65,1],[65,1.5],[65,.5],[65,1],[64,1],[64,1],[64,.5],[64,.5],
 [67,1],[67,1],[65,1],[62,1],[60,4],[0,2]
]
// Mono 16 kHz preserves the bell tones while reducing the optional download by 27%.
const rate=16000,beat=60/116
const samples=Math.ceil(melody.reduce((n,v)=>n+v[1],0)*beat*rate)
const track=new Float32Array(samples)
const frequency=n=>440*2**((n-69)/12)
let start=0
for(const [note,beats] of melody){
 if(note){
  const hz=frequency(note),duration=Math.min(1.2,beats*beat+.12)
  for(let j=0;j<Math.ceil(duration*rate)&&start+j<samples;j++){
   const t=j/rate,attack=Math.min(1,t/.009),release=Math.min(1,(duration-t)/.05)
   const fundamental=Math.sin(2*Math.PI*hz*t)*.55*Math.exp(-3.7*t)
   const harmonics=Math.sin(2*Math.PI*hz*2*t)*.17*Math.exp(-6*t)+Math.sin(2*Math.PI*hz*3.01*t)*.085*Math.exp(-9*t)
   const bass=Math.sin(2*Math.PI*hz/2*t)*.11*Math.exp(-4*t)
   track[start+j]+=(fundamental+harmonics+bass)*attack*Math.max(0,release)
  }
 }
 start+=Math.round(beats*beat*rate)
}
const wav=Buffer.alloc(44+samples*2)
wav.write('RIFF',0);wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8)
wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22)
wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34)
wav.write('data',36);wav.writeUInt32LE(samples*2,40)
let peak=0
for(const v of track)peak=Math.max(peak,Math.abs(v))
if(peak<.05||samples<rate*10)throw Error('Invalid holiday audio')
for(let i=0;i<samples;i++)wav.writeInt16LE(Math.round(track[i]/peak*23000),44+i*2)
const dir=fileURLToPath(new URL('../public/audio/',import.meta.url))
mkdirSync(dir,{recursive:true});writeFileSync(new URL('../public/audio/jingle-bells-v2.wav',import.meta.url),wav)
console.log('Jingle Bells PCM WAV v2: '+Math.round(samples/rate)+'s, '+wav.length+' bytes, peak '+peak.toFixed(3))

import {readFileSync,readdirSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
const dir=new URL('../dist/assets/',import.meta.url)
const entries=readdirSync(dir)
const limits=[[/^index-.*\.js$/,80000],[/^index-.*\.css$/,2500],[/^App-.*\.css$/,22000],[/^App-.*\.js$/,16000],[/^Friends-.*\.js$/,28000]]
for(const [pattern,limit] of limits){
 const names=entries.filter(n=>pattern.test(n))
 if(names.length!==1)throw Error('Missing or ambiguous build asset: '+pattern)
 const name=names[0],data=readFileSync(new URL(name,dir)),size=gzipSync(data).length
 console.log('BUILD_BUDGET '+name+' gzip='+size+' limit='+limit)
 if(size>limit)throw Error('Build budget exceeded: '+name)
}

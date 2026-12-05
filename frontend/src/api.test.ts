import {afterEach,describe,expect,it,vi} from 'vitest'
import {api} from './api'
function response(value:unknown){return new Response(JSON.stringify(value),{headers:{'Content-Type':'application/json'}})}
function deferred(){let resolve!:(v:Response)=>void;let reject!:(e:Error)=>void;const promise=new Promise<Response>((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}}
afterEach(()=>vi.unstubAllGlobals())
describe('in-flight reads',()=>{
 it('coalesces identical reads but never caches a completed response',async()=>{
  const d=deferred(),fetch=vi.fn().mockReturnValueOnce(d.promise).mockResolvedValueOnce(response({n:2}));vi.stubGlobal('fetch',fetch)
  const a=api('/api/wishes','a'),b=api('/api/wishes','a');expect(fetch).toHaveBeenCalledTimes(1)
  d.resolve(response({n:1}));expect(await a).toEqual({n:1});expect(await b).toEqual({n:1})
  expect(await api('/api/wishes','a')).toEqual({n:2});expect(fetch).toHaveBeenCalledTimes(2)
 })
 it('keeps account, path and expiration behavior separate',async()=>{
  const fetch=vi.fn().mockImplementation(()=>Promise.resolve(response({ok:true})));vi.stubGlobal('fetch',fetch)
  await Promise.all([api('/api/wishes','a'),api('/api/wishes','b'),api('/api/capsules','a'),api('/api/wishes','a','GET',undefined,false)])
  expect(fetch).toHaveBeenCalledTimes(4)
 })
 it('never merges writes and never reuses a read started before a write',async()=>{
  const old=deferred(),fresh=deferred()
  const fetch=vi.fn().mockReturnValueOnce(old.promise).mockResolvedValueOnce(response({ok:true})).mockResolvedValueOnce(response({ok:true})).mockReturnValueOnce(fresh.promise)
  vi.stubGlobal('fetch',fetch)
  const a=api('/api/wishes','a')
  await Promise.all([api('/api/wishes','a','POST',{body:'1'}),api('/api/wishes','a','POST',{body:'2'})])
  const b=api('/api/wishes','a');expect(fetch).toHaveBeenCalledTimes(4)
  old.resolve(response({n:1}));await a
  const c=api('/api/wishes','a');expect(fetch).toHaveBeenCalledTimes(4)
  fresh.resolve(response({n:2}));expect(await b).toEqual({n:2});expect(await c).toEqual({n:2})
 })
 it('removes failed requests so retry performs a fresh fetch',async()=>{
  const fetch=vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(response({ok:true}));vi.stubGlobal('fetch',fetch)
  const a=api('/api/wishes','a'),b=api('/api/wishes','a');await Promise.all([expect(a).rejects.toThrow('offline'),expect(b).rejects.toThrow('offline')])
  expect(await api('/api/wishes','a')).toEqual({ok:true});expect(fetch).toHaveBeenCalledTimes(2)
 })
})

it('invalidates reads begun during a write once the write finishes',async()=>{const write=deferred(),old=deferred();const fetch=vi.fn().mockReturnValueOnce(write.promise).mockReturnValueOnce(old.promise).mockResolvedValueOnce(response({n:2}));vi.stubGlobal('fetch',fetch);const w=api('/api/wishes','a','POST',{body:'new'});const a=api('/api/wishes','a');write.resolve(response({ok:true}));await w;expect(await api('/api/wishes','a')).toEqual({n:2});old.resolve(response({n:1}));await a;expect(fetch).toHaveBeenCalledTimes(3)})

it('keeps in-flight screen reads coalesced while independent telemetry is sent',async()=>{
 const read=deferred(),fetch=vi.fn().mockReturnValueOnce(read.promise).mockResolvedValueOnce(new Response(null,{status:204}))
 vi.stubGlobal('fetch',fetch)
 const first=api('/api/wishes','a')
 await api('/api/activity/visit','a','POST',{section:'home'},false)
 const second=api('/api/wishes','a')
 expect(fetch).toHaveBeenCalledTimes(2)
 read.resolve(response({n:1}))
 expect(await first).toEqual({n:1});expect(await second).toEqual({n:1})
})

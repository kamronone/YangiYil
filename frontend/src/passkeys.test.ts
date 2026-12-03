import {describe,it,expect} from 'vitest'
import {encode64,decode64} from './passkeys'
describe('passkey encoding',()=>{it('round trips binary challenge without padding',()=>{const b=new Uint8Array([0,255,254,127,42]).buffer;const s=encode64(b);expect(s).not.toContain('=');expect([...new Uint8Array(decode64(s))]).toEqual([0,255,254,127,42])})})

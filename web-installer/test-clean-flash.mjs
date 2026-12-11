import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cleanFlash } from './clean-flash.mjs';
const sha=async x=>createHash('sha256').update(x).digest('hex');
const files=[0,32768,57344,65536].map((address,i)=>({address,data:new Uint8Array([i,233])}));
const parts=await Promise.all(files.map(async(f,i)=>['part'+i,f.address,f.data.length,await sha(f.data)]));
function setup(){
 const events=[];
 const loader={IS_STUB:true,async eraseFlash(){events.push('erase');},async writeFlash(o){assert.equal(o.eraseAll,false);assert.equal(o.fileArray,files);events.push('write');},async readFlash(a){events.push('read');return files.find(f=>f.address===a).data;}};
 return {events,loader,files,parts,sha,progress(){},onErase(){events.push('destructive');}};
}
let s=setup();await cleanFlash(s);assert.deepEqual(s.events,['destructive','erase','write','read','read','read','read']);
s=setup();s.parts=parts.map(p=>[...p]);s.parts[2][3]='bad';await assert.rejects(cleanFlash(s),/Image verification failed/);assert.deepEqual(s.events,[]);
s=setup();s.loader.eraseFlash=async()=>{s.events.push('erase');throw Error('erase failed');};await assert.rejects(cleanFlash(s),/erase failed/);assert.deepEqual(s.events,['destructive','erase']);
s=setup();s.loader.readFlash=async()=>new Uint8Array(2);await assert.rejects(cleanFlash(s),/Readback verification failed/);
s=setup();s.loader.IS_STUB=false;await assert.rejects(cleanFlash(s),/prerequisites/);assert.deepEqual(s.events,[]);
console.log('Clean flash order, preflight, erase failure and readback tests passed');

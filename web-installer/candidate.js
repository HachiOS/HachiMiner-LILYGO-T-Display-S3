// Accept exactly the successful private GitHub Actions artifact; no arbitrary images.
const ZIP_SHA='f644298b919d96301e28a9ee535b64b6a92bcd973ffdb5f9f17a9878fb524c7a';
const ZIP_SIZE=716356;
const layout=[['bootloader.bin',0,32768],['partitions.bin',32768,4096],['boot_app0.bin',57344,8192],['firmware.bin',65536,2097152]];
const sha=async d=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',d)),x=>x.toString(16).padStart(2,'0')).join('');
export async function unpackCandidate(file){
 if(file.size!==ZIP_SIZE)throw Error('Unexpected archive size');
 const bytes=new Uint8Array(await file.arrayBuffer());
 if(await sha(bytes)!==ZIP_SHA)throw Error('Archive SHA-256 does not match the approved test build');
 const v=new DataView(bytes.buffer), u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true);
 let end=-1;for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--){if(u32(i)===0x06054b50&&i+22+u16(i+20)===bytes.length){end=i;break;}}
 if(end<0||u16(end+4)||u16(end+6)||u16(end+8)!==u16(end+10))throw Error('Invalid ZIP directory');
 let pos=u32(end+16);const count=u16(end+10),centralEnd=pos+u32(end+12);
 if(centralEnd!==end||count!==5)throw Error('Unexpected archive contents');
 const entries=new Map(),decoder=new TextDecoder('utf-8',{fatal:true});
 for(let i=0;i<count;i++){
 if(pos+46>centralEnd||u32(pos)!==0x02014b50)throw Error('Invalid ZIP record');
 const flags=u16(pos+8),method=u16(pos+10),packed=u32(pos+20),size=u32(pos+24),nl=u16(pos+28),el=u16(pos+30),cl=u16(pos+32),off=u32(pos+42);
 if(pos+46+nl+el+cl>centralEnd||flags&1||!([0,8].includes(method)))throw Error('Unsupported ZIP record');
 const name=decoder.decode(bytes.subarray(pos+46,pos+46+nl));pos+=46+nl+el+cl;
 const spec=layout.find(x=>x[0]===name);const cap=spec?spec[2]:name==='SHA256SUMS'?4096:0;
 if(!cap||size===0||size>cap||entries.has(name)||off+30>centralEnd||u32(off)!==0x04034b50)throw Error('Unexpected archive entry: '+name);
 const start=off+30+u16(off+26)+u16(off+28);
 if(start+packed>centralEnd)throw Error('Invalid ZIP payload');
 let data=bytes.slice(start,start+packed);
 if(method===8)data=new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
 if(data.length!==size)throw Error('ZIP size mismatch');
 entries.set(name,data);
 }
 if(pos!==centralEnd)throw Error('Invalid ZIP directory length');
 const sums=new Map();for(const line of decoder.decode(entries.get('SHA256SUMS')).trim().split(/\r?\n/)){
 const m=/^([0-9a-f]{64}) [ *](\S+)$/.exec(line);
 if(!m||sums.has(m[2]))throw Error('Invalid SHA256SUMS');sums.set(m[2],m[1]);}
 if(sums.size!==4)throw Error('Unexpected checksum count');
 const parts=[],files=[];
 for(const [name,address] of layout){const data=entries.get(name),hash=await sha(data);
 if(hash!==sums.get(name))throw Error('Image verification failed: '+name);
 if(name==='boot_app0.bin'&&(data.length!==8192||hash!=='f94c5d786a7a8fab06ac5d10e33bf37711a6697636dc037559ea19cc410a17f0'))throw Error('Unexpected boot_app0');
 if(name==='partitions.bin'&&hash!=='bd0f7954aca2ef7d925ee21aaa1f3dc8822d1d6ce5cbbd26a135e5886bfff6ce')throw Error('Partition layout changed');
 if(name==='firmware.bin'&&data[0]!==0xe9)throw Error('Invalid ESP image');
 parts.push([name,address,data.length,hash]);files.push({data,address});}
 return {parts,files};
}

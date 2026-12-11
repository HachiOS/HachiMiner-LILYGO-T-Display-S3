import { ESPLoader, Transport } from './vendor/esptool.js?v=__BUILD_ID__';
import { unpackCandidate } from './candidate.js?v=__BUILD_ID__';
import { cleanFlash } from './clean-flash.mjs?v=__BUILD_ID__';
const BUILD='__BUILD_ID__';
const assetURL=path=>path+'?v='+encodeURIComponent(BUILD);
const $ = id => document.getElementById(id);
const originalParts = [
 ['bootloader.bin',0,20208,'12c9a10fef2d95a3f6d74dc6089fa8fedc51a77a487be834c9207b8c687b8761'],
 ['partitions.bin',32768,3072,'bd0f7954aca2ef7d925ee21aaa1f3dc8822d1d6ce5cbbd26a135e5886bfff6ce'],
 ['boot_app0.bin',57344,8192,'f94c5d786a7a8fab06ac5d10e33bf37711a6697636dc037559ea19cc410a17f0'],
 ['firmware.bin',65536,1093792,'a5ec15741a6254dd6be18833e50b879df85227189a5f1805ee5eabeb97261c83']
];
const sha = async data => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),x=>x.toString(16).padStart(2,'0')).join('');
let parts=originalParts, candidate=false;
let files=[], transport, loader, port, busy=false, verified=false, backed=false, backupURL, available=false;
function log(s){const node=$('log');node.textContent=(node.textContent+s).slice(-30000);}
const terminal={clean(){ $('log').textContent=''; },writeLine(s){log(s+'\n');},write(s){log(s);}};
function state(){ $('fetchExperimental').disabled=busy||verified||!isSecureContext||!navigator.serial; $('testZip').disabled=busy||verified||!isSecureContext||!navigator.serial; $('useDefault').disabled=busy||verified||!candidate; $('connect').disabled=busy||!available||!$('model').checked||verified; $('model').disabled=busy||verified; $('backup').disabled=busy||!verified||backed; $('skip').disabled=busy||backed; $('saved').disabled=busy; $('disconnect').disabled=busy||!verified; $('install').disabled=busy||!verified||!(backed?$('saved').checked:$('skip').checked);}
function message(s){$('status').textContent=s;}
function progress(p,s){$('progress').value=p;$('progressText').textContent=s;}
async function close(){try{if(transport&&port?.readable)await transport.disconnect();}catch(e){log('Disconnect: '+e+'\n');}transport=loader=port=undefined;verified=false;backed=false;$('saved').checked=false;$('skip').checked=false;$('ready').hidden=true;$('backupConfirm').hidden=true;$('backupLink').hidden=true;if(backupURL){URL.revokeObjectURL(backupURL);backupURL=undefined;}state();}
async function prepare(){busy=true;available=false;candidate=false;parts=originalParts;state();$('selectedFirmware').textContent='Firmware: original HachiOS v0.1.0-beta.1';$('setupSSID').textContent='HACHI-MOCHI-…';$('workerHint').hidden=true;try{if(!isSecureContext||!navigator.serial||!crypto.subtle)throw Error('Open this HTTPS page in desktop Google Chrome or Microsoft Edge.');files=await Promise.all(parts.map(async ([name,address,size,hash])=>{const r=await fetch(assetURL('firmware/'+name),{cache:'no-store'});if(!r.ok)throw Error('Firmware unavailable: '+name);const data=new Uint8Array(await r.arrayBuffer());if(data.length!==size||await sha(data)!==hash)throw Error('Firmware integrity check failed: '+name);return {data,address};}));available=true;message('Firmware verified. Connect your board to begin.');}catch(e){message(e.message);}finally{busy=false;state();}}
async function connect(){busy=true;state();$('finish').hidden=true;try{
 port=await navigator.serial.requestPort();transport=new Transport(port,false);loader=new ESPLoader({transport,baudrate:115200,terminal});
 message('Identifying the connected chip…');await loader.detectChip();
 if(loader.chip.CHIP_NAME!=='ESP32-S3')throw Error('Wrong chip: ESP32-S3 is required.');
 const sec=await loader.getSecurityInfo(false);const flags=sec.parsedFlags;
 if(flags.SECURE_BOOT_EN!==false||flags.SECURE_DOWNLOAD_ENABLE!==false||!Number.isInteger(sec.flashCryptCnt)||((sec.flashCryptCnt.toString(2).match(/1/g)||[]).length%2))throw Error('Unsupported or unknown security state.');
 // ESP32-S3 EFUSE_RD_REPEAT_DATA3_REG[29:14], EFUSE_RD_MAC_SPI_SYS_5_REG[19].
 // Read-only; register definitions from Espressif ESP-IDF v5.4.2 and esptool v5.3.0.
 if(((await loader.readReg(0x6000703c))>>>14&0xffff)!==0)throw Error('Nonzero anti-rollback secure version.');
 if(((await loader.readReg(0x60007058))>>>19&1)!==0||await loader.chip.getPsramCap(loader)!==1)throw Error('8 MB embedded PSRAM required.');
 if(typeof loader.chip.postConnect==='function')await loader.chip.postConnect(loader);
 await loader.runStub();if(!loader.IS_STUB)throw Error('Flasher stub unavailable.');
 if(await loader.detectFlashSize()!=='16MB')throw Error('16 MB flash required.');
 const mac=await loader.chip.readMac(loader);verified=true;
 $('device').textContent='Verified ESP32-S3 · 16 MB flash · 8 MB PSRAM · '+mac;
 $('ready').hidden=false;message('Compatible chip detected. Confirm backup choice and install.');progress(0,'Ready.');
 }catch(e){await close();message('Stopped: '+e.message+' No firmware written. Reconnect normally if needed.');}finally{busy=false;state();}}
async function backup(){busy=true;state();try{progress(0,'Reading original flash (1 of 2)…');const a=await loader.readFlash(0,16777216);if(a.length!==16777216)throw Error('Backup size mismatch');progress(35,'Reading original flash (2 of 2)…');const b=await loader.readFlash(0,16777216);const hash=await sha(a);if(b.length!==a.length||await sha(b)!==hash)throw Error('Backup verification mismatch');backupURL=URL.createObjectURL(new Blob([a],{type:'application/octet-stream'}));$('backupLink').href=backupURL;$('backupLink').download='HachiMiner-original-'+hash.slice(0,12)+'.bin';$('backupLink').hidden=false;$('backupConfirm').hidden=false;$('skip').checked=false;backed=true;progress(100,'Backup verified. Download and save it privately; it may contain credentials. SHA-256: '+hash);}catch(e){progress(0,'Backup failed: '+e.message+' Disconnect and retry.');verified=false;await close();message('Backup failed; no firmware written. Reconnect to retry.');}finally{busy=false;state();}}
async function install(){
 if(busy||!verified||!available||!(backed?$('saved').checked:$('skip').checked))return;
 busy=true;state();let destructive=false;
 try{
  await cleanFlash({loader,files,parts,sha,progress,onErase:()=>{destructive=true;}});
  progress(100,'Full flash erase and all four firmware images verified.');
  try{await loader.after('hard_reset');}catch(e){log('Automatic reset unavailable; reconnect manually. '+e+'\n');}
  await close();$('finish').hidden=false;message('Clean installation verified. Reconnect and configure from scratch.');
 }catch(e){await close();message('Stopped: '+e.message+(destructive?' — flash may be blank or partially written. Re-enter bootloader and retry the clean installation.':' — no flash erase or write was attempted.'));}
 finally{busy=false;state();}
}
async function selectCandidate(getZip){
 if(busy||verified)return;
 busy=true;available=false;candidate=true;files=[];state();$('finish').hidden=true;
 $('selectedFirmware').textContent='Verifying candidate e1354c2…';
 try{
 const result=await unpackCandidate(await getZip());
 parts=result.parts;files=result.files;available=true;
 $('selectedFirmware').textContent='EXPERIMENTAL TEST BUILD e1354c2 — branding + Stratum diagnostics';
 $('setupSSID').textContent='HachiMiner-2.4G';$('workerHint').hidden=false;
 message('Test firmware verified. Connect the spare board.');
 }catch(e){message('Test firmware rejected: '+e.message+' — retry, select the local ZIP or use original firmware.');$('selectedFirmware').textContent='Test firmware not loaded';}
 finally{busy=false;$('testZip').value='';state();}
}
$('fetchExperimental').addEventListener('click',()=>selectCandidate(async()=>{
 message('Downloading experimental firmware from GitHub…');
 const res=await fetch(assetURL('experimental/e1354c2.zip'),{cache:'no-store'});
 if(!res.ok)throw Error('Experimental firmware unavailable (HTTP '+res.status+')');
 return await res.blob();
}));
$('testZip').addEventListener('change',()=>{const file=$('testZip').files[0];if(file)selectCandidate(async()=>file);});
$('useDefault').addEventListener('click',()=>{if(!busy&&!verified)prepare();});
$('model').addEventListener('change',state);$('skip').addEventListener('change',state);$('saved').addEventListener('change',state);$('connect').addEventListener('click',connect);$('backup').addEventListener('click',backup);$('install').addEventListener('click',install);$('disconnect').addEventListener('click',async()=>{await close();message('Disconnected. Reconnect normally to exit download mode.');});window.addEventListener('beforeunload',e=>{if(busy){e.preventDefault();e.returnValue='';}});
let checkingVersion=false;
async function checkVersion(){
 if(checkingVersion||busy||verified||!$('finish').hidden)return false;
 checkingVersion=true;
 try{
  const res=await fetch('site-version.json?check='+Date.now(),{cache:'no-store'});
  if(!res.ok)return false;
  const next=(await res.json()).build;
  if(!/^[0-9a-f]{40}-[0-9]+-[0-9]+$/.test(next)||next===BUILD||busy||verified||!$('finish').hidden)return false;
  const url=new URL(location.href);
  if(url.searchParams.get('v')===next)return false;
  url.searchParams.set('v',next);message('New installer available. Loading automatically…');location.replace(url.href);return true;
 }catch(e){return false;}finally{checkingVersion=false;}
}
(async()=>{if(!await checkVersion())await prepare();})();
setInterval(()=>{if(document.visibilityState==='visible')void checkVersion();},30000);
window.addEventListener('focus',()=>void checkVersion());
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void checkVersion();});

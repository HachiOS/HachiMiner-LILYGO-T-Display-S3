// Full-chip reset is required for every install. Never erase before validating all images.
export async function cleanFlash({loader,files,parts,sha,progress,onErase}){
 if(!loader.IS_STUB||files.length!==4||parts.length!==4)throw Error('Flash prerequisites not met');
 for(let i=0;i<parts.length;i++){
  const [name,address,size,hash]=parts[i],f=files[i];
  if(f.address!==address||f.data.length!==size||await sha(f.data)!==hash)throw Error('Image verification failed: '+name);
 }
 progress(0,'Erasing entire 16 MB flash — keep USB connected.');
 onErase();
 await loader.eraseFlash();
 progress(10,'Flash erased. Writing fresh firmware…');
 await loader.writeFlash({fileArray:files,flashSize:'keep',flashMode:'keep',flashFreq:'keep',eraseAll:false,compress:true,
  reportProgress:(i,w,t)=>progress(10+Math.floor((i+w/t)/files.length*65),'Writing '+parts[i][0]+'…')});
 for(let i=0;i<parts.length;i++){
  const [name,address,size,hash]=parts[i];
  progress(75+Math.floor(i/parts.length*24),'Verifying readback: '+name);
  const data=await loader.readFlash(address,size);
  if(data.length!==size||await sha(data)!==hash)throw Error('Readback verification failed: '+name);
 }
}

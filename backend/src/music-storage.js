// Internal only. The trusted server adapter supplies original files for the verified task.
// Never accept user-provided URLs, keys or file manifests from an HTTP request.
import {reconcileMusic} from './music-jobs.js';

const types={mp3:'audio/mpeg',wav:'audio/wav'};
const limits={mp3:16*1024*1024,wav:64*1024*1024};
function requireValid(ok){if(!ok)throw new Error('Unverified music object');}

function checkWave(bytes){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  const u32=i=>view.getUint32(i,true),u16=i=>view.getUint16(i,true);
  const tag=i=>view.getUint32(i,false);
  requireValid(tag(0)===0x52494646 && u32(4)===bytes.length-8 && tag(8)===0x57415645);
  let block=0,data=false,pos=12;
  while(pos+8<=bytes.length){
    const kind=tag(pos),size=u32(pos+4);
    pos+=8;
    requireValid(pos+size<=bytes.length);
    if(kind===0x666d7420){
      requireValid(!block&&size>=16&&u16(pos)===1);
      const channels=u16(pos+2),rate=u32(pos+4),bits=u16(pos+14);
      requireValid([1,2].includes(channels)&&[16,24,32].includes(bits)&&rate>=8000&&rate<=192000);
      block=channels*bits/8;
      requireValid(u16(pos+12)===block&&u32(pos+8)===rate*block);
    }
    if(kind===0x64617461){
      requireValid(block&&!data&&size>0&&size%block===0);
      data=true;
    }
    pos+=size+(size%2);
  }
  requireValid(data&&pos===bytes.length);
}

function checkMp3(b){
  let pos=0,count=0;
  if(b[0]===73&&b[1]===68&&b[2]===51){
    requireValid(b.length>=10&&[2,3,4].includes(b[3]));
    let size=0;
    for(const n of b.subarray(6,10)){requireValid(n<128);size=size*128+n;}
    pos=10+size+(b[3]===4&&(b[5]&16)?10:0);
  }
  while(pos<b.length){
    if(b.length-pos===128&&b[pos]===84&&b[pos+1]===65&&b[pos+2]===71)break;
    const h=b[pos+1],v=(h>>3)&3,c=b[pos+2];
    requireValid(b[pos]===255&&(h&224)===224&&v!==1&&(h&6)===2);
    const bitrate=(v===3?[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320]:
      [0,8,16,24,32,40,48,56,64,80,96,112,128,144,160])[c>>4];
    const rate=[44100,48000,32000][(c>>2)&3]/(v===3?1:v===2?2:4);
    requireValid(bitrate&&rate);
    pos+=Math.floor((v===3?144000:72000)*bitrate/rate)+((c>>1)&1);
    requireValid(pos<=b.length);
    count++;
  }
  requireValid(count>=2);
}

export async function saveVerifiedMusicObject(bucket,user,id,taskId,source){
  requireValid(bucket&&typeof user==='string'&&!!user&&/^[a-zA-Z0-9_-]{1,128}$/.test(id)&&
    typeof taskId==='string'&&!!taskId&&source?.original===true&&Object.hasOwn(types,source.format)&&
    source.contentType===types[source.format]&&typeof source.read==='function'&&
    Number.isSafeInteger(source.size)&&source.size>0&&source.size<=limits[source.format]);
  const {format,size}=source;
  const bytes=await source.read();
  requireValid(bytes instanceof Uint8Array&&bytes.length===size);
  if(format==='mp3')checkMp3(bytes);else checkWave(bytes);
  const key='private-music/'+id+'.'+format;
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  const contentType=types[format];
  const saved=await bucket.put(key,bytes,{
    onlyIf:new Headers({'If-None-Match':'*'}),sha256:digest,
    httpMetadata:{contentType,cacheControl:'private, no-store'},
    customMetadata:{user,job:id,task:taskId}
  });
  const found=saved??await bucket.head(key);
  const meta=found?.customMetadata,checksum=new Uint8Array(found?.checksums?.sha256);
  requireValid(found?.size===size&&found.httpMetadata?.contentType===contentType&&
    meta?.user===user&&meta.job===id&&meta.task===taskId&&checksum.length===32&&
    new Uint8Array(digest).every((n,i)=>n===checksum[i]));
  return {format,key,size,original:true};
}

// poll returns a normalized task with lazy, bounded readers. No network transport is enabled here.
export function reconcileStoredMusic(env,user,id,poll){
  return reconcileMusic(env.DB,user,id,poll,async({task})=>{
    const files=task.originals;
    requireValid(env.MEDIA&&/^[a-zA-Z0-9_-]{1,128}$/.test(id)&&Array.isArray(files)&&
      files.length>=1&&files.length<=2&&new Set(files.map(f=>f.format)).size===files.length);
    for(const f of files)requireValid(f.original===true&&Object.hasOwn(types,f.format)&&
      f.contentType===types[f.format]&&typeof f.read==='function'&&
      Number.isSafeInteger(f.size)&&f.size>0&&f.size<=limits[f.format]);
    const result=[];
    for(const f of files)result.push(await saveVerifiedMusicObject(env.MEDIA,user,id,task.id,f));
    return result;
  });
}

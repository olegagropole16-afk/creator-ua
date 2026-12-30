// Private, internal one-shot ACE Music pilot. Disabled unless explicitly configured.
// No customer credits are charged. Never clear or recycle the D1 claim.
import {aceMusicInput,aceResultUrl,aceModel,startAceMusic,aceMusicStatus} from './ace-music-provider.js';
import {saveVerifiedMusicObject} from './music-storage.js';
const pilotKey='private-ace-music-v1';
const limits={mp3:8*1024*1024,wav:32*1024*1024};
const types={mp3:'audio/mpeg',wav:'audio/wav'};
const reply=(status,state)=>({status,state});
const verifiedHosts=env=>{
  // Provider says its CDN hostnames can vary. Do not infer trust from
  // a redirect, accept wildcards, or start before the route is independently verified.
  if(env?.ACE_DOWNLOAD_ROUTE_VERIFIED!=='yes')return null;
  const raw=env.ACE_DOWNLOAD_HOSTS??env.ACE_DOWNLOAD_HOST;
  if(typeof raw!=='string'||!raw||raw.length>1300)return null;
  const hosts=raw.split(',').map(h=>h.trim());
  const valid=h=>h.length<=253&&/^(?=[a-z0-9.-]+$)(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]+$/.test(h)&&
    !/\.(local|internal|localhost|home|lan|test)$/.test(h);
  return hosts.length<=5&&hosts.every(valid)?new Set(hosts):null;
};
export async function aceOwner(env,uid){
  if(typeof uid!=='string'||!uid||typeof env?.TEXT_PREVIEW_ID_HASH!=='string')return false;
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(uid));
  return [...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,'0')).join('')===env.TEXT_PREVIEW_ID_HASH;
}
async function job(env,uid){
  return env.DB.prepare(`SELECT id,status,provider_task_id,error_code,
    created_at<datetime('now','-6 days') AS expired FROM generation_jobs
    WHERE user_id=? AND idempotency_key=? AND modality='music' AND provider='ace-music' AND model=?`)
    .bind(uid,pilotKey,aceModel).first();
}
function state(row){
  if(!row)return null;
  if(row.status!=='processing')return row.status;
  if(!row.provider_task_id)return 'unknown_start';
  if(row.expired)return 'review_required';
  return row.error_code==='storage_pending'?'storage_pending':'processing';
}
function configured(env){
  return env.ACE_MUSIC_ENABLED==='private-pilot'&&typeof env.ACE_API_KEY==='string'&&!!env.ACE_API_KEY.trim()&&
    !!env.DB&&!!env.MEDIA&&!!verifiedHosts(env);
}
export async function acePilotProfile(env,uid){
  if(!await aceOwner(env,uid))return 'disabled';
  if(!env.DB)return 'unavailable';
  const existing=state(await job(env,uid));
  if(existing)return existing;
  if(env.ACE_MUSIC_ENABLED!=='private-pilot')return 'disabled';
  if(!configured(env))return 'unavailable';
  const probe=await env.DB.prepare("SELECT status FROM generation_jobs WHERE user_id=? AND idempotency_key='private-audio-check-v1'").bind(uid).first();
  return probe?.status==='succeeded'?'ready':'storage_required';
}
export async function startAcePilot(env,uid,body,fetcher=fetch){
  if(!await aceOwner(env,uid)||env.ACE_MUSIC_ENABLED!=='private-pilot')return reply(403,'disabled');
  try{aceMusicInput(body);}catch{return reply(400,'invalid');}
  const ready=await acePilotProfile(env,uid);
  if(ready!=='ready')return reply(409,ready);
  const id=crypto.randomUUID();
  // Global unique slot, atomically claimed before any provider request.
  const claim=await env.DB.prepare(`INSERT INTO generation_jobs
    (id,user_id,modality,status,provider,model,idempotency_key,created_at,updated_at)
    VALUES (?,?,'music','processing','ace-music',?,?,datetime('now'),datetime('now'))
    ON CONFLICT(idempotency_key) DO NOTHING`).bind(id,uid,aceModel,pilotKey).run();
  if(claim.meta.changes!==1){
    const current=await acePilotProfile(env,uid);
    return reply(409,current==='ready'?'claim_conflict':current);
  }
  try{
    const started=await startAceMusic(env,body,id,fetcher);
    const saved=await env.DB.prepare(`UPDATE generation_jobs SET provider_task_id=?,updated_at=datetime('now')
      WHERE id=? AND user_id=? AND status='processing' AND provider_task_id IS NULL`).bind(started.providerTaskId,id,uid).run();
    if(saved.meta.changes===1)return reply(202,'processing');
  }catch{}
  // A provider timeout or successful POST followed by a DB failure consumes the claim.
  return reply(202,'unknown_start');
}

// Accept only a provider-generated signed link from the authenticated task result.
// Follow at most three redirects, validating every hop against the separately
// verified exact-host allowlist. Unknown destinations fail closed. No credentials.
export async function downloadAceOriginal(env,descriptor,fetcher=fetch){
  const {format,internalUrl}=descriptor||{};
  if(!Object.hasOwn(limits,format))throw Error('format');
  const hosts=verifiedHosts(env);
  if(!hosts)throw Error('origin');
  const original=aceResultUrl(internalUrl);
  const opts={method:'GET',redirect:'manual',credentials:'omit',signal:AbortSignal.timeout(25000)};
  let response=await fetcher(original,opts),hops=0;
  while([301,302,303,307,308].includes(response.status)){
    const raw=response.headers.get('location');
    await response.body?.cancel();
    if(++hops>3)throw Error('origin');
    if(!raw||raw.length>12000||!raw.startsWith('https://')||/[\s\\]/.test(raw))throw Error('origin');
    let target;
    try{target=new URL(raw);}catch{throw Error('origin');}
    if(target.protocol!=='https:'||!hosts.has(target.hostname)||target.port||target.username||target.password||target.hash)throw Error('origin');
    // No request can carry a key, cookies, or Authorization from the task API.
    if(target.origin==='https://api.acemusic.ai')aceResultUrl(target.href);
    response=await fetcher(raw,opts);
  }
  const contentType=(response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
  const allowed=format==='wav'?['audio/wav','audio/x-wav','audio/wave','application/octet-stream']:['audio/mpeg','audio/mp3','application/octet-stream'];
  const rawLength=response.headers.get('content-length');
  const length=rawLength===null?null:Number(rawLength);
  if(response.status!==200||!allowed.includes(contentType)||!response.body||
    (length!==null&&(!Number.isSafeInteger(length)||length<1||length>limits[format]))) {
    await response.body?.cancel();throw Error('download');
  }
  const reader=response.body.getReader(),chunks=[];let total=0;
  try{
    for(;;){const {done,value}=await reader.read();if(done)break;
      total+=value.byteLength;
      if(total>limits[format])throw Error('too_large');
      chunks.push(value);
    }
  }catch(error){await reader.cancel().catch(()=>{});throw error;}finally{reader.releaseLock();}
  if(!total||(length!==null&&total!==length))throw Error('size');
  const bytes=new Uint8Array(total);let i=0;
  for(const chunk of chunks){bytes.set(chunk,i);i+=chunk.length;}
  return {format,contentType:types[format],original:true,size:total,read:async()=>bytes};
}

export async function checkAcePilot(env,uid,fetcher=fetch){
  if(!await aceOwner(env,uid))return reply(403,'disabled');
  if(!env.DB)return reply(503,'unavailable');
  const row=await job(env,uid);
  if(!row||row.status!=='processing'||!row.provider_task_id)return reply(200,await acePilotProfile(env,uid));
  if(row.expired)return reply(409,'review_required');
  if(!configured(env))return reply(503,'unavailable');
  // Lease prevents concurrent polling/storage and avoids rapid requests. Limit to 6 days
  // to leave margin before the provider's documented 7-day expiry.
  const lease=await env.DB.prepare(`UPDATE generation_jobs SET updated_at=datetime('now')
    WHERE id=? AND user_id=? AND status='processing' AND updated_at<=datetime('now','-120 seconds')
    AND created_at>=datetime('now','-6 days')`).bind(row.id,uid).run();
  if(lease.meta.changes!==1)return reply(429,'wait');
  let result;
  try{result=await aceMusicStatus(env,row.provider_task_id,fetcher);}
  catch{return reply(202,state(row));}
  if(result.state==='processing')return reply(202,'processing');
  if(result.state==='failed'){
    await env.DB.prepare(`UPDATE generation_jobs SET status='failed',error_code='provider_failed',updated_at=datetime('now')
      WHERE id=? AND user_id=? AND status='processing'`).bind(row.id,uid).run();
    return reply(200,'failed');
  }
  try{
    // One file at a time; verification enforces actual MP3/WAV structure and SHA256.
    const files=[];
    for(const d of result.originals){
      const source=await downloadAceOriginal(env,d,fetcher);
      files.push(await saveVerifiedMusicObject(env.MEDIA,uid,row.id,row.provider_task_id,source));
    }
    const mp3=files.find(f=>f.format==='mp3'),wav=files.find(f=>f.format==='wav');
    if(!mp3||!wav)throw Error('both formats required');
    // Both asset registrations and final state are committed atomically. Existing
    // library/track readers only see completed jobs with matching private keys.
    const insert=(id,f)=>env.DB.prepare(`INSERT INTO assets
      (id,user_id,object_key,media_type,byte_size,created_at)
      VALUES (?,?,?,?,?,datetime('now')) ON CONFLICT(id) DO NOTHING`)
      .bind(id,uid,f.key,types[f.format],f.size);
    const finish=env.DB.prepare(`UPDATE generation_jobs SET status='succeeded',result_asset_id=?,error_code=NULL,updated_at=datetime('now')
      WHERE id=? AND user_id=? AND status='processing' AND provider_task_id=?
      AND EXISTS(SELECT 1 FROM assets WHERE id=? AND user_id=? AND object_key=? AND media_type='audio/mpeg' AND byte_size=?)
      AND EXISTS(SELECT 1 FROM assets WHERE id=? AND user_id=? AND object_key=? AND media_type='audio/wav' AND byte_size=?)`)
      .bind(row.id,row.id,uid,row.provider_task_id,row.id,uid,mp3.key,mp3.size,row.id+':wav',uid,wav.key,wav.size);
    const settled=await env.DB.batch([insert(row.id,mp3),insert(row.id+':wav',wav),finish]);
    if(settled.at(-1).meta.changes!==1)throw Error('settle');
    return reply(200,'succeeded');
  }catch{
    await env.DB.prepare(`UPDATE generation_jobs SET error_code='storage_pending',updated_at=datetime('now')
      WHERE id=? AND user_id=? AND status='processing'`).bind(row.id,uid).run();
    return reply(202,'storage_pending');
  }
}

export async function aceRequestBody(request){
  const limit=32768;
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json'||
    Number(request.headers.get('content-length'))>limit||!request.body)return null;
  const reader=request.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
  let total=0,raw='';
  try{
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      total+=value.byteLength;
      if(total>limit){await reader.cancel();return null;}
      raw+=decoder.decode(value,{stream:true});
    }
    const data=JSON.parse(raw+decoder.decode());
    if(!data||typeof data!=='object'||Array.isArray(data))return null;
    if(data.action==='profile'||data.action==='check')return Object.keys(data).length===1?data:null;
    if(data.action!=='start'||Object.keys(data).length!==5)return null;
    aceMusicInput(data);
    return data;
  }catch{return null;}finally{reader.releaseLock();}
}

import {translateVideo} from './video-translation.js';
import {videoInput,startVideo,videoStatus,videoModel,VideoFailure} from './video-provider.js';

const pilotKey='private-video-v1';
const maxBytes=20*1024*1024;
const outputHost='dnznrvs05pmza.cloudfront.net'; // documented Runway output domain; fail closed on changes

export async function videoOwner(env,uid){
  if(!uid||!env.TEXT_PREVIEW_ID_HASH)return false;
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(uid));
  return [...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,'0')).join('')===env.TEXT_PREVIEW_ID_HASH;
}
const reply=(status,state)=>({status,state});
async function job(env,uid){return env.DB.prepare('SELECT id,status,provider_task_id,result_asset_id,created_at,error_code FROM generation_jobs WHERE user_id=? AND idempotency_key=?').bind(uid,pilotKey).first();}
export async function videoProfile(env,uid){
  const row=await job(env,uid);
  if(row?.status==='failed'&&row.error_code==='translation_failed')return 'translation_failed';
  if(row)return row.status==='processing'&&!row.provider_task_id?'unknown_start':row.status==='processing'&&row.error_code==='storage_pending'?'storage_pending':row.status;
  if(env.OWNER_VIDEO_TEST!=='one-shot-v1')return 'disabled';
  if(!env.MEDIA||!env.RUNWAYML_API_SECRET||!env.OPENAI_API_KEY||!env.OPENAI_TEXT_MODEL)return 'unavailable';
  const probe=await env.DB.prepare("SELECT status FROM generation_jobs WHERE user_id=? AND idempotency_key='private-media-probe-v1'").bind(uid).first();
  return probe?.status==='succeeded'?'ready':'storage_required';
}
export async function startPilot(env,uid,body,fetcher=fetch){
  if(env.OWNER_VIDEO_TEST!=='one-shot-v1')return reply(403,'disabled');
  if(body?.confirmTranslation!==true)return reply(400,'invalid');
  try{videoInput(body);}catch{return reply(400,'invalid');}
  const ready=await videoProfile(env,uid);
  if(ready!=='ready')return reply(409,ready);
  const id=crypto.randomUUID();
  const claim=await env.DB.prepare(`INSERT INTO generation_jobs
  (id,user_id,modality,status,provider,model,idempotency_key,created_at,updated_at)
  VALUES (?,?,'video','processing','runway',?,?,datetime('now'),datetime('now'))
  ON CONFLICT(idempotency_key) DO NOTHING`).bind(id,uid,videoModel,pilotKey).run();
  if(claim.meta.changes!==1)return reply(409,await videoProfile(env,uid));
  // Both billable requests share the same one-shot claim, including on timeout.
  let prompt;
  try{
    prompt=await translateVideo(env,body,fetcher);
  }catch{
    await env.DB.prepare("UPDATE generation_jobs SET status='failed',error_code='translation_failed',updated_at=datetime('now') WHERE id=? AND user_id=? AND status='processing'").bind(id,uid).run();
    return reply(502,'translation_failed');
  }
  try{
    const started=await startVideo(env,{...body,prompt},fetcher);
    await env.DB.prepare("UPDATE generation_jobs SET provider_task_id=?,updated_at=datetime('now') WHERE id=? AND user_id=? AND status='processing'").bind(started.providerTaskId,id,uid).run();
    return reply(202,'processing');
  }catch(error){
    if(error instanceof VideoFailure&&error.message==='provider_rejected'){
      await env.DB.prepare("UPDATE generation_jobs SET status='failed',error_code='provider_rejected',updated_at=datetime('now') WHERE id=? AND user_id=? AND status='processing'").bind(id,uid).run();
      return reply(502,'failed');
    }
    // Even if the network or DB write failed, never issue another paid POST.
    return reply(202,'unknown_start');
  }
}

export async function downloadRunwayVideo(raw,fetcher=fetch){
  const url=new URL(raw);
  if(url.protocol!=='https:'||url.hostname!==outputHost||url.port||url.username||url.password||url.hash)throw Error('origin');
  const response=await fetcher(url.href,{method:'GET',redirect:'error',signal:AbortSignal.timeout(20000)});
  const type=(response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
  const length=Number(response.headers.get('content-length')||0);
  if(!response.ok||!['video/mp4','application/octet-stream'].includes(type)||!response.body||length>maxBytes||length<0)throw Error('download');
  const reader=response.body.getReader();const chunks=[];let total=0;
  try{
    while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>maxBytes)throw Error('too_large');chunks.push(value);}
  }catch(err){await reader.cancel().catch(()=>{});throw err;}
  finally{reader.releaseLock();}
  if(total<12||(length&&total!==length))throw Error('size');
  const bytes=new Uint8Array(total);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  if(String.fromCharCode(...bytes.slice(4,8))!=='ftyp')throw Error('format');
  return bytes;
}

export async function checkPilot(env,uid,fetcher=fetch){
  const row=await job(env,uid);
  if(!row||row.status!=='processing'||!row.provider_task_id)return reply(200,await videoProfile(env,uid));
  if(!env.MEDIA||!env.RUNWAYML_API_SECRET)return reply(503,'unavailable');
  // Each poll is at least 60 seconds apart, and only for 2 hours. No automatic retry of generation.
  const lease=await env.DB.prepare(`UPDATE generation_jobs SET updated_at=datetime('now') WHERE id=? AND user_id=? AND status='processing'
    AND updated_at<=datetime('now','-60 seconds') AND created_at>=datetime('now','-2 hours')`).bind(row.id,uid).run();
  if(lease.meta.changes!==1)return reply(429,'wait');
  let result;
  try{result=await videoStatus(env,row.provider_task_id,fetcher);}catch{return reply(202,'processing');}
  if(result.state==='processing')return reply(202,'processing');
  if(['failed','cancelled'].includes(result.state)){
    await env.DB.prepare("UPDATE generation_jobs SET status=?,error_code=?,updated_at=datetime('now') WHERE id=? AND user_id=? AND status='processing'").bind(result.state,'provider_'+result.state,row.id,uid).run();
    return reply(200,result.state);
  }
  const key='private-video/'+row.id+'.mp4';
  try{
    const bytes=await downloadRunwayVideo(result.internalOutputUrl,fetcher);
    const written=await env.MEDIA.put(key,bytes,{httpMetadata:{contentType:'video/mp4'}});
    if(!written||written.size!==bytes.byteLength)throw Error('store');
    const head=await env.MEDIA.head(key);
    if(!head||head.size!==bytes.byteLength)throw Error('verify');
    // Deterministic object/asset id permits safe status re-check without creating another paid task.
    const statements=[env.DB.prepare(`INSERT INTO assets (id,user_id,object_key,media_type,byte_size,created_at)
      VALUES (?,?,?,'video/mp4',?,datetime('now')) ON CONFLICT(id) DO NOTHING`).bind(row.id,uid,key,bytes.byteLength),
      env.DB.prepare(`UPDATE generation_jobs SET status='succeeded',result_asset_id=?,error_code=NULL,updated_at=datetime('now')
      WHERE id=? AND user_id=? AND status='processing' AND EXISTS(SELECT 1 FROM assets WHERE id=? AND user_id=? AND object_key=?)`).bind(row.id,row.id,uid,row.id,uid,key)];
    await env.DB.batch(statements);
    return reply(200,await videoProfile(env,uid));
  }catch{
    await env.DB.prepare("UPDATE generation_jobs SET error_code='storage_pending',updated_at=datetime('now') WHERE id=? AND user_id=? AND status='processing'").bind(row.id,uid).run();
    return reply(202,'storage_pending');
  }
}

export async function readPilotVideo(env,uid){
  if(!env.MEDIA)return null;
  const row=await env.DB.prepare(`SELECT a.object_key,a.byte_size FROM generation_jobs j JOIN assets a ON a.id=j.result_asset_id AND a.user_id=j.user_id
    WHERE j.user_id=? AND j.idempotency_key=? AND j.status='succeeded' AND a.media_type='video/mp4'`).bind(uid,pilotKey).first();
  if(!row||row.byte_size>maxBytes||row.byte_size<12||!/^private-video\/[a-f0-9-]{36}\.mp4$/.test(row.object_key))return null;
  const object=await env.MEDIA.get(row.object_key);
  if(!object||object.size!==row.byte_size)return null;
  return new Response(object.body,{headers:{'Content-Type':'video/mp4','Content-Length':String(object.size),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Disposition':'inline; filename="kreator-ua.mp4"'}});
}

export async function videoRequestBody(request){
  if(!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')||!request.body||Number(request.headers.get('content-length')||0)>8192)return null;
  const reader=request.body.getReader();const decoder=new TextDecoder('utf-8',{fatal:true});let raw='',total=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>8192){await reader.cancel();return null;}raw+=decoder.decode(value,{stream:true});}return JSON.parse(raw+decoder.decode());}catch{return null;}finally{reader.releaseLock();}
}

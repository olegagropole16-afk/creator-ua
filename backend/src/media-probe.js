import {audioStatus} from './audio-probe.js';
// Owner-only, one-shot R2 diagnostic. No user files, no AI, no credit ledger.
const probeKey = 'private-media-probe-v1';
const payload = 'creator-ua-storage-check-v1';

export async function mediaOwner(env, uid) {
  return env.OWNER_MEDIA_TEST==="one-shot-v1" && isOwner(env,uid);
}

async function isOwner(env,uid){
  if(!env.TEXT_PREVIEW_ID_HASH || !uid) return false;
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(uid));
  return [...new Uint8Array(hash)].map(b=>b.toString(16).padStart(2,'0')).join('')===env.TEXT_PREVIEW_ID_HASH;
}

export async function mediaProbeStatus(env,uid){
  const row=await env.DB.prepare('SELECT status,error_code FROM generation_jobs WHERE user_id=? AND idempotency_key=?')
    .bind(uid,probeKey).first();
  if(row) return row.error_code==='storage_cleanup_uncertain'?'cleanup_required':row.status;
  return env.MEDIA?'ready':'unavailable';
}

export async function mediaProbe(env,uid){
  if(!env.MEDIA)return {status:503,state:'unavailable'};
  const id=crypto.randomUUID();
  // Claim globally before any R2 operation; retrying an unknown result cannot write again.
  const claim=await env.DB.prepare(`INSERT INTO generation_jobs
    (id,user_id,modality,status,provider,model,idempotency_key,created_at,updated_at)
    VALUES (?,?,'video','processing','r2','storage-probe',?,datetime('now'),datetime('now'))
    ON CONFLICT(idempotency_key) DO NOTHING`).bind(id,uid,probeKey).run();
  if(claim.meta.changes!==1)return {status:409,state:await mediaProbeStatus(env,uid)};
  const key='_diagnostics/'+id+'.txt';
  let matched=false,cleaned=false;
  try {
    const written=await env.MEDIA.put(key,payload,{httpMetadata:{contentType:'text/plain; charset=utf-8'}});
    if(!written)throw Error('write');
    const read=await env.MEDIA.get(key);
    if(read?.size===payload.length)matched=(await read.text())===payload;
    else await read?.body?.cancel();
  }catch {/* report only a fixed diagnostic status */}
  finally {
    // Attempt cleanup even when the write outcome was uncertain.
    try{await env.MEDIA.delete(key);cleaned=(await env.MEDIA.head(key))===null;}catch{}
  }
  const ok=matched&&cleaned;
  const error=ok?null:cleaned?'storage_check_failed':'storage_cleanup_uncertain';
  const result=await env.DB.prepare("UPDATE generation_jobs SET status=?,error_code=?,updated_at=datetime('now') WHERE id=? AND user_id=? AND status='processing'")
    .bind(ok?'succeeded':'failed',error,id,uid).run();
  if(result.meta.changes!==1)return {status:202,state:'processing'};
  return {status:ok?200:502,state:ok?'succeeded':cleaned?'failed':'cleanup_required'};
}

// Reading D1 status never authorizes an R2 write or creates a test job.
export async function mediaProfile(env,uid){
  if(!await isOwner(env,uid))return {};
  const enabled=env.OWNER_MEDIA_TEST==="one-shot-v1";
  try{
    const state=await mediaProbeStatus(env,uid);
    if(enabled)return {mediaProbe:state};
    const audioCheck=state==='succeeded'&&env.MEDIA?await audioStatus(env.DB,uid):undefined;
    return {audioCheck,mediaReadOnly:state==="ready"?"inactive":state};
  }catch{return {mediaReadOnly:"unknown"};}
}

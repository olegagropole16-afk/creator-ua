// A short, quiet calibration tone. No uploaded data, music provider or ledger.
export function calibrationWave(){
  const rate=16000, out=new Uint8Array(44+rate*2), view=new DataView(out.buffer);
  const tag=(at,s)=>out.set(new TextEncoder().encode(s),at);
  const short=(at,n)=>view.setInt16(at,n,true);
  const word=(at,n)=>view.setUint32(at,n,true);
  tag(0,'RIFF');word(4,out.length-8);tag(8,'WAVEfmt ');word(16,16);
  short(20,1);short(22,1);word(24,rate);word(28,rate*2);
  short(32,2);short(34,16);tag(36,'data');word(40,rate*2);
  for(let i=0;i<rate;i++){
    const fade=Math.min(1,i/500,(rate-1-i)/500);
    short(44+i*2,Math.round(2600*fade*Math.sin(2*Math.PI*500*i/rate)));
  }
  return out;
}

export async function audioProbe(bucket){
  const key='_diagnostics/'+crypto.randomUUID()+'.wav';
  const original=calibrationWave();
  let bytes,clean=false;
  try{
    const stored=await bucket.put(key,original,{httpMetadata:{contentType:'audio/wav',cacheControl:'private, no-store'}});
    if(!stored)throw Error('write');
    const data=await bucket.get(key);
    if(data?.size!==original.length||data.httpMetadata?.contentType!=='audio/wav'){
      await data?.body?.cancel();
      throw Error('metadata');
    }
    const read=new Uint8Array(await data.arrayBuffer());
    if(read.length===original.length&&original.every((b,i)=>read[i]===b))bytes=read;
  }catch{/* Only return the fixed diagnostic state. */}
  finally{
    try{await bucket.delete(key);clean=(await bucket.head(key))===null;}catch{}
  }
  if(!clean)return {state:'cleanup_required'};
  return bytes?{state:'succeeded',bytes}:{state:'failed'};
}

const probeId='private-audio-check-v1';
export async function audioStatus(db,user){
  const row=await db.prepare('SELECT status,error_code FROM generation_jobs WHERE user_id=? AND idempotency_key=?').bind(user,probeId).first();
  return row?.error_code==='storage_cleanup_uncertain'?'cleanup_required':row?.status??'ready';
}
export async function runAudioCheck(env,user){
  const id=crypto.randomUUID();
  const claim=await env.DB.prepare(`INSERT INTO generation_jobs
    (id,user_id,modality,status,provider,model,idempotency_key,created_at,updated_at)
    VALUES (?,?,'audio','processing','r2','audio-probe',?,datetime('now'),datetime('now'))
    ON CONFLICT(idempotency_key) DO NOTHING`).bind(id,user,probeId).run();
  if(claim.meta.changes!==1)return Response.json({state:await audioStatus(env.DB,user)},{status:409});
  const result=await audioProbe(env.MEDIA);
  const ok=result.state==='succeeded';
  const code=ok?null:result.state==='cleanup_required'?'storage_cleanup_uncertain':'storage_check_failed';
  const saved=await env.DB.prepare(`UPDATE generation_jobs SET status=?,error_code=?,updated_at=datetime('now')
    WHERE id=? AND user_id=? AND status='processing'`).bind(ok?'succeeded':'failed',code,id,user).run();
  if(saved.meta.changes!==1)return Response.json({state:'processing'},{status:202});
  if(!ok)return Response.json({state:result.state},{status:502});
  return new Response(result.bytes,{headers:{'Content-Type':'audio/wav','Cache-Control':'private, no-store',
    'X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}});
}

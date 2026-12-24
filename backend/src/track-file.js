// Only private objects registered to a completed job. Never accept an object key from a client.
export async function trackFile(env,user,id,format) {
  if(!/^[a-zA-Z0-9_-]{1,128}$/.test(id)||!['mp3','wav'].includes(format))return null;
  const key='private-music/'+id+'.'+format;
  const mime=format==='mp3'?'audio/mpeg':'audio/wav';
  const asset=await env.DB.prepare(`SELECT a.byte_size FROM assets a JOIN generation_jobs j
    ON a.user_id=j.user_id AND (a.id=j.id OR (a.id=j.id||':wav' AND a.media_type='audio/wav'))
    WHERE j.id=? AND j.user_id=? AND j.modality='music' AND j.status='succeeded'
    AND j.result_asset_id=j.id AND a.object_key=? AND a.media_type=? AND a.byte_size>0`)
    .bind(id,user,key,mime).first();
  if(!asset)return null;
  const file=await env.MEDIA.get(key);
  if(!file?.body||file.size!==asset.byte_size||file.httpMetadata?.contentType!==mime){
    await file?.body?.cancel?.();
    return null;
  }
  return new Response(file.body,{headers:{
    'Cache-Control':'private, no-store','Content-Type':mime,'Content-Length':String(file.size),
    'X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin',
    'Content-Disposition':'attachment; filename="kreator-'+id+'.'+format+'"'
  }});
}

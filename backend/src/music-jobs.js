// Internal preparation only. No HTTP route or live transport. Inputs to reconcile
// come from a trusted server-side poll and verified private storage, never a browser.
import {reserveMusic,settleMusic} from './music-credits.js';

export function musicRequest({type,style,lyrics,voice='',duration=null}={}) {
  if(!['song','instrumental'].includes(type)||typeof style!=='string'||!style.trim()||style.length>1024)
    throw new TypeError('Invalid music brief');
  const body={model:'mureka-9.6',n:1,prompt:style.trim()};
  if(duration!==null){
    if(!Number.isInteger(duration)||duration<120||duration>300)throw new TypeError('Invalid duration');
    body.duration=duration;
  }
  if(type==='song'){
    if(typeof lyrics!=='string'||!lyrics.trim()||lyrics.length>5000||!['','female','male'].includes(voice))
      throw new TypeError('Invalid lyrics or voice');
    body.lyrics=lyrics.trim();
    if(voice)body.gender=voice;
  }else if(lyrics||voice)throw new TypeError('Unexpected vocal input');
  return {path:'/v1/'+type+'/generate',body};
}

const validId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(id);
async function lookup(db,user,id){
  const [row]=await db.batch([db.prepare(`SELECT id,status,provider_task_id FROM generation_jobs
    WHERE id=? AND user_id=? AND modality='music' AND provider='mureka' AND model='mureka-9.6'`).bind(id,user)]);
  return row.results[0];
}

export async function startMusic(db,user,requestId,cost,brief,submit){
  const request=musicRequest(brief);
  if(typeof submit!=='function')throw new TypeError('No transport configured');
  const reservation=await reserveMusic(db,user,requestId,cost);
  if(reservation.state!=='reserved')return reservation;
  const {jobId}=reservation;
  // Never resubmit if the provider may already have accepted a paid request.
  try{
    const task=await submit(request);
    if(validId(task?.id)){
      const [saved]=await db.batch([db.prepare(`UPDATE generation_jobs SET provider_task_id=?,updated_at=datetime('now')
        WHERE id=? AND user_id=? AND status='processing' AND provider_task_id IS NULL`)
        .bind(brief.type+':'+task.id,jobId,user)]);
      if(saved.meta.changes===1)return {state:'processing',jobId};
    }
  }catch{}
  return {state:'review',jobId};
}

const mime={mp3:'audio/mpeg',wav:'audio/wav'};
export async function reconcileMusic(db,user,id,poll,verify){
  const job=await lookup(db,user,id);
  if(!job)return {state:'missing'};
  if(job.status!=='processing')return {state:job.status};
  const [type,taskId]=(job.provider_task_id||'').split(':');
  if(!validId(taskId)||!['song','instrumental'].includes(type))return {state:'review'};
  let task;
  try{task=await poll(type,taskId);}catch{return {state:'review'};}
  if(task?.id!==taskId)return {state:'review'};
  if(['preparing','queued','running','streaming'].includes(task.status))return {state:'processing'};
  if(['failed','cancelled'].includes(task.status)){
    await settleMusic(db,user,id,task.status);
  }else if(task.status==='succeeded'){
    // The verifier must check actual file contents, origin, owner and R2 persistence.
    // It returns metadata only. Never infer a WAV master from a URL or transcode MP3.
    let files;
    try{files=await verify({user,id,task});}catch{return {state:'storage_pending'};}
    if(!Array.isArray(files)||!files.length||files.length>2||
        new Set(files.map(f=>f?.format)).size!==files.length||
        !files.every(f=>f&&['mp3','wav'].includes(f.format)&&f.original===true&&
          f.key==='private-music/'+id+'.'+f.format&&Number.isSafeInteger(f.size)&&f.size>0))
      return {state:'storage_pending'};
    const ordered=[...files].sort((a,b)=>a.format.localeCompare(b.format));
    await db.batch(ordered.map((file,i)=>db.prepare(`INSERT INTO assets
      (id,user_id,object_key,media_type,byte_size,created_at)
      SELECT ?,user_id,?,?,?,datetime('now') FROM generation_jobs
      WHERE id=? AND user_id=? AND status='processing' AND provider_task_id=?
      ON CONFLICT(id) DO NOTHING`).bind(i?id+':'+file.format:id,file.key,mime[file.format],file.size,id,user,job.provider_task_id)));
    const registered=await db.batch(ordered.map((file,i)=>db.prepare(
      'SELECT id FROM assets WHERE id=? AND user_id=? AND object_key=? AND media_type=? AND byte_size=?')
      .bind(i?id+':'+file.format:id,user,file.key,mime[file.format],file.size)));
    if(registered.some(row=>!row.results.length))return {state:'review'};
    await settleMusic(db,user,id,'succeeded',id);
  }else return {state:'review'};
  return {state:(await lookup(db,user,id)).status};
}

// Only return formats for this user's completed music jobs. Keep private keys server-side.
export async function musicLibrary(db,user){
  const [data]=await db.batch([db.prepare(`SELECT j.id,j.created_at,a.media_type,a.byte_size FROM generation_jobs j
    JOIN assets a ON a.user_id=j.user_id AND (a.id=j.id OR a.id=j.id||':wav')
    WHERE j.user_id=? AND j.modality='music' AND j.status='succeeded' AND j.result_asset_id=j.id
    AND a.byte_size>0 AND ((a.media_type='audio/mpeg' AND a.object_key='private-music/'||j.id||'.mp3')
    OR (a.media_type='audio/wav' AND a.object_key='private-music/'||j.id||'.wav'))
    ORDER BY j.created_at DESC,j.id,a.media_type`).bind(user)]);
  const byId=new Map();
  for(const row of data.results){
    if(!byId.has(row.id))byId.set(row.id,{id:row.id,created:row.created_at,formats:[]});
    byId.get(row.id).formats.push({format:row.media_type==='audio/wav'?'wav':'mp3',bytes:row.byte_size});
  }
  return [...byId.values()];
}

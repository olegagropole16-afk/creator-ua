// Internal ACE Music v1 adapter for original songs only.
// Not imported by Worker. Caller must enforce the owner-only, durable one-task reservation.
// Docs: https://acemusic.ai/api-docs/song-generation/
// Never set the pilot flag until the owner approves the spend and the entire pilot is tested.
export const aceModel = 'acemusic1.0';
export const acePilotDuration = 120;
export const aceProviderCostCents = 12; // Quote from ACE Music support, 2026-12-29; not a retail price.
const api = 'https://api.acemusic.ai';
const taskPattern = /^t_[0-9a-f]{32}$/;
const requestPattern = /^[a-zA-Z0-9_-]{1,100}$/;
export class AceMusicFailure extends Error {}

export function aceMusicInput(brief) {
  if (!brief || typeof brief !== 'object' || Array.isArray(brief) ||
      brief.confirmApiCost !== true || brief.confirmOriginalRights !== true ||
      typeof brief.style !== 'string' || !brief.style.trim() || brief.style.length > 2000 ||
      typeof brief.lyrics !== 'string' || !brief.lyrics.trim() || brief.lyrics.length > 5000 ||
      /\u0000/.test(brief.style+brief.lyrics)) throw new AceMusicFailure('invalid');
  // Only these fields are forwarded. No reference audio, score, cover or client pricing/model overrides.
  return {capability:'song_generate',params:{
    model:aceModel,caption:brief.style.trim(),lyrics:brief.lyrics.trim(),
    instrumental:false,duration_sec:acePilotDuration,formats:['mp3','wav'],stream:false
  }};
}
function auth(env) {
  if (env?.ACE_MUSIC_ENABLED !== 'private-pilot') throw new AceMusicFailure('disabled');
  if (typeof env.ACE_API_KEY !== 'string' || !env.ACE_API_KEY.trim()) throw new AceMusicFailure('missing_key');
  return {Authorization:'Bearer '+env.ACE_API_KEY};
}

// requestId must be a durable globally unique server-generated reservation ID.
// Do not automatically resubmit after an uncertain result. Reconciliation may use
// the same key and identical body within the documented 24h window, never a fresh key.
export async function startAceMusic(env,brief,requestId,fetcher=fetch) {
  const body=aceMusicInput(brief);
  if (typeof requestId !== 'string' || !requestPattern.test(requestId)) throw new AceMusicFailure('invalid_request_id');
  const headers={...auth(env),'Content-Type':'application/json','Idempotency-Key':'creator-music-'+requestId};
  let response,task;
  try {
    response=await fetcher(api+'/v1/tasks',{method:'POST',headers,body:JSON.stringify(body),
      redirect:'error',signal:AbortSignal.timeout(20000)});
  } catch { throw new AceMusicFailure('unknown_start'); }
  // Treat all non-202 responses conservatively: no retry, no automatic ledger refund here.
  if (response.status !== 202) throw new AceMusicFailure('unknown_start');
  try { task=await response.json(); } catch { throw new AceMusicFailure('unknown_start'); }
  if (typeof task?.task_id !== 'string' || !taskPattern.test(task.task_id) || task.status !== 'queued')
    throw new AceMusicFailure('unknown_start');
  return {providerTaskId:task.task_id};
}

export function aceResultUrl(value) {
  if(typeof value!=='string'||value.length>4096)throw new AceMusicFailure('invalid_result');
  let url;
  try{url=new URL(value);}catch{throw new AceMusicFailure('invalid_result');}
  if(url.origin!==api||url.username||url.password||url.hash||
    !/^\/v1\/dl\/[^/]+$/.test(url.pathname))throw new AceMusicFailure('invalid_result');
  // Signed provider URLs are credentials: do not log or expose them to the browser.
  return value;
}

export async function aceMusicStatus(env,taskId,fetcher=fetch) {
  if(typeof taskId!=='string'||!taskPattern.test(taskId))throw new AceMusicFailure('invalid_task');
  const headers=auth(env);
  let task;
  try {
    const response=await fetcher(api+'/v1/tasks/'+taskId,{method:'GET',headers,
      redirect:'error',signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw new Error();
    task=await response.json();
  } catch { throw new AceMusicFailure('status_unavailable'); }
  if(task?.task_id!==taskId||task.capability!=='song_generate')throw new AceMusicFailure('status_unavailable');
  if(['queued','running','streaming'].includes(task.status))return {state:'processing'};
  if(task.status==='failed')return {state:'failed'};
  if(task.status!=='succeeded')throw new AceMusicFailure('status_unavailable');
  if(!Array.isArray(task.result?.songs)||task.result.songs.length!==1)throw new AceMusicFailure('invalid_result');
  const song=task.result.songs[0];
  if(!song||typeof song!=='object')throw new AceMusicFailure('invalid_result');
  // Only return internal download descriptors; no network downloads or ledger settlement yet.
  // If either requested format is missing, keep the reservation for review.
  const originals=[{format:'mp3',internalUrl:aceResultUrl(song.audio_url)},
    {format:'wav',internalUrl:aceResultUrl(song.wav_url)}];
  if(originals[0].internalUrl===originals[1].internalUrl)throw new AceMusicFailure('invalid_result');
  return {state:'succeeded',originals};
}

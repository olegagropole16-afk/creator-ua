// Internal adapter only. No public route, API calls or storage binding are enabled.
// Runway docs: https://docs.dev.runwayml.com/api/ and /guides/pricing/
export const videoModel="gen4.5";
export const videoDuration=5;
export const videoProviderCredits=60;
export const videoRatio="720:1280";
const api="https://api.dev.runwayml.com/v1";
const idPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export class VideoFailure extends Error {}
export function videoInput(body){
  if(!body||typeof body!=="object"||Array.isArray(body)||body.confirmApiCost!==true||
    typeof body.prompt!=="string"||body.prompt.trim().length<3||body.prompt.length>1000||
    /\u0000/.test(body.prompt)) throw new VideoFailure("invalid");
  // Never accept client overrides of price, model, output format or duration.
  return {model:videoModel,promptText:body.prompt.trim(),ratio:videoRatio,duration:videoDuration};
}
function headers(env){
  if(typeof env.RUNWAYML_API_SECRET!=="string"||!env.RUNWAYML_API_SECRET.trim())throw new VideoFailure("missing_key");
  return {Authorization:"Bearer "+env.RUNWAYML_API_SECRET,"X-Runway-Version":"2024-11-06","Content-Type":"application/json"};
}
export async function startVideo(env,body,fetcher=fetch){
  const input=videoInput(body),auth=headers(env);
  let response;
  try{
    response=await fetcher(api+"/text_to_video",{method:"POST",headers:auth,body:JSON.stringify(input),
      redirect:"error",signal:AbortSignal.timeout(20000)});
  }catch{throw new VideoFailure("unknown_start");}
  if(!response.ok){
    // Unknown outcomes must not cause automatic retries or new paid tasks.
    if([400,401,403,422].includes(response.status))throw new VideoFailure("provider_rejected");
    throw new VideoFailure("unknown_start");
  }
  let data;
  try{data=await response.json();}catch{throw new VideoFailure("unknown_start");}
  if(typeof data?.id!=="string"||!idPattern.test(data.id))throw new VideoFailure("unknown_start");
  return {providerTaskId:data.id};
}
export async function videoStatus(env,taskId,fetcher=fetch){
  if(typeof taskId!=="string"||!idPattern.test(taskId))throw new VideoFailure("invalid_task");
  const auth=headers(env);
  let response;
  try{response=await fetcher(api+"/tasks/"+taskId,{method:"GET",headers:auth,redirect:"error",signal:AbortSignal.timeout(15000)});}
  catch{throw new VideoFailure("status_unavailable");}
  if(!response.ok)throw new VideoFailure("status_unavailable");
  let task;
  try{task=await response.json();}catch{throw new VideoFailure("status_unavailable");}
  if(task?.id!==taskId)throw new VideoFailure("status_unavailable");
  if(["PENDING","RUNNING","THROTTLED"].includes(task.status))return {state:"processing"};
  if(task.status==="FAILED")return {state:"failed"};
  if(task.status==="CANCELED")return {state:"cancelled"};
  if(task.status!=="SUCCEEDED"||!Array.isArray(task.output)||task.output.length!==1||
     typeof task.output[0]!=="string"||task.output[0].length>12000)throw new VideoFailure("status_unavailable");
  // Do not return provider URLs to the product/browser. A future storage adapter will
  // validate the provider origin, bound download length, and copy to private storage.
  let url;
  try{url=new URL(task.output[0]);}catch{throw new VideoFailure("status_unavailable");}
  if(url.protocol!=="https:"||url.username||url.password||url.port)throw new VideoFailure("status_unavailable");
  return {state:"succeeded",internalOutputUrl:url.href};
}

import {DatabaseSync} from "node:sqlite";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import api from "../src/index.js";
const db=new DatabaseSync(":memory:");
for(const name of ["0001_init","0002_credit_ledger_triggers"])
  db.exec(readFileSync(new URL("../migrations/"+name+".sql",import.meta.url),"utf8"));
const env={SUPABASE_URL:"https://auth.example",SUPABASE_ANON_KEY:"test",
  DB:{prepare(sql){const q=db.prepare(sql);return {bind(...args){return {
    read:sql.trimStart().startsWith("SELECT"),all:()=>({results:q.all(...args)}),first:()=>q.get(...args),run:()=>({meta:q.run(...args)})};}};}}};
let calls=0,fail=false,subject="owner";
globalThis.fetch=async (url,opts)=>{
  if(String(url).startsWith(env.SUPABASE_URL))return Response.json({id:subject});
  assert.equal(url,"https://api.openai.com/v1/responses");
  calls++;
  if(calls===1)assert.match(JSON.parse(opts.body).instructions,/social media.*friendly/);
  if(fail)return Response.json({error:{code:"credit_balance_exhausted",type:"insufficient_quota",message:"private data"}},{status:429});
  return Response.json({status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"Привіт"}]}]});
};
async function call(prompt,auth=true,options={}){
  const body=JSON.stringify({prompt,language:"uk",...options});
  return api.fetch(new Request("https://example.org/api/v1/"+(prompt?"text-preview":"me"),{
    headers:{...(auth?{Authorization:"Bearer test"}:{}),...(prompt?{"Content-Type":"application/json","Content-Length":String(Buffer.byteLength(body))}:{})},
    ...(prompt?{method:"POST",body}:{})}),env);
}
const profile=await (await call()).json();
assert.equal(profile.credits,0);
assert.equal(profile.textPreview,false);
assert.equal((await call("hello")).status,403);
Object.assign(env,{TEXT_PREVIEW_ID_HASH:Buffer.from(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(profile.user.id))).toString("hex"),OPENAI_API_KEY:"mock",OPENAI_TEXT_MODEL:"mock"});
assert.equal((await call("hello",false)).status,401);
assert.equal((await (await call()).json()).textPreview,true);
subject="other";
assert.equal((await (await call()).json()).textPreview,false);
assert.equal((await call("hello")).status,403);
subject="owner";
assert.equal((await call("x")).status,400);
assert.equal((await call("hello",true,{mode:"unknown"})).status,400);
assert.equal((await call("hello",true,{tone:"unknown"})).status,400);
assert.equal(calls,0);
assert.equal((await (await call("hello",true,{mode:"social",tone:"friendly"})).json()).text,"Привіт");
fail=true;
const failed=await call("hello");
assert.equal(failed.status,502);
assert.deepEqual(await failed.json(),{error:"empty_balance",remaining:2});
assert.equal((await (await call()).json()).remaining,2);
fail=false;
assert.equal((await call("hello")).status,200);
assert.equal((await (await call()).json()).remaining,1);
fail=true;
assert.equal((await call("hello")).status,502);
assert.equal((await call("hello")).status,429);
assert.equal(calls,4);
assert.equal((await (await call()).json()).remaining,0);
const {failureKind}=await import("../src/text-provider.js");
assert.equal(failureKind(429,{code:"insufficient_quota"}),"quota");
assert.equal(failureKind(429,{code:"rate_limit_exceeded"}),"rate");
assert.equal(failureKind(401),"authentication");
assert.equal(failureKind(403),"permission");
assert.equal(failureKind(404,{code:"model_not_found"}),"model");
assert.equal((await (await call()).json()).credits,0);
assert.equal(db.prepare("SELECT count(*) n FROM credit_ledger").get().n,0);
// Simulate the deployed database after the three original failures.
db.exec("DELETE FROM generation_jobs WHERE idempotency_key='private-text:3'; UPDATE generation_jobs SET status='failed',error_code='provider_failure'");
assert.equal((await (await call()).json()).remaining,3);
for (const remaining of [2,1,0]) {
  const response=await call("retry");
  assert.equal(response.status,502);
  assert.equal((await response.json()).remaining,remaining);
}
assert.equal((await call("retry")).status,429);
assert.equal(db.prepare("SELECT count(*) n FROM generation_jobs").get().n,6);
assert.equal(calls,7);
assert.equal(db.prepare("SELECT count(*) n FROM credit_ledger").get().n,0);
console.log("Private preview tests passed");

const {generateText}=await import("../src/text-provider.js");
const incomplete=(reason,text)=>async (_,opts)=>{
  assert.equal(JSON.parse(opts.body).max_output_tokens,1600);
  return Response.json({status:"incomplete",incomplete_details:{reason},
    output:[{type:"message",role:"assistant",content:[{type:"output_text",text}]}]});
};
const input={prompt:"Test",language:"uk"};
const draft=await generateText(env,input,incomplete("max_output_tokens","Чернетка"));
assert.equal(draft.partial,true);
assert.equal(draft.text,"Чернетка");
await assert.rejects(generateText(env,input,incomplete("max_output_tokens","")),/length_limit/);
await assert.rejects(generateText(env,input,incomplete("content_filter","hidden")),/filtered/);
await assert.rejects(generateText(env,input,incomplete("unknown","hidden")),/incomplete/);
console.log("Partial text tests passed");

const photo="data:image/jpeg;base64,"+btoa("\xff\xd8\xff"+"x".repeat(32)+"\xff\xd9");
fail=false;
assert.equal((await (await call()).json()).photoRemaining,1);
assert.equal((await call("test",true,{photo})).status,400);
assert.equal((await call("test",true,{photoConsent:true,photo:"https://example.org/img"})).status,400);
subject="other";
assert.equal((await call("test",true,{photoConsent:true,photo})).status,403);
subject="owner";
assert.equal(calls,7);
const answer=await (await call("test",true,{photoConsent:true,photo})).json();
assert.equal(answer.photoRemaining,0);
assert.equal(answer.remaining,0);
assert.equal(answer.text,"Привіт");
assert.equal((await call("test",true,{photoConsent:true,photo})).status,429);
assert.equal(calls,8);
assert.equal((await (await call()).json()).photoRemaining,0);
await generateText(env,{...input,photo},async(_,opts)=>{
  const content=JSON.parse(opts.body).input[0].content;
  assert.equal(content[1].image_url,photo);
  assert.equal(content[0].text,"Test");
  return Response.json({status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"Result"}]}]});
});
console.log("Photo preview tests passed");

import {reserveText,settleText} from "../src/text-credits.js";
import {simulateInvoice} from "../src/billing-sandbox.js";
env.DB.batch=async statements=>{
  db.exec("BEGIN");
  try{
    const result=statements.map(s=>s.read?s.all():s.run());
    db.exec("COMMIT");
    return result;
  }catch(e){db.exec("ROLLBACK");throw e;}
};
function historyRequest(auth=true){
  return api.fetch(new Request("https://example.org/api/v1/credits?user_id="+profile.user.id,
    {headers:auth?{Authorization:"Bearer test"}:{}}),env);
}
async function history(){
  const res=await historyRequest();
  assert.equal(res.status,200);
  assert.equal(res.headers.get("cache-control"),"no-store");
  return res.json();
}
subject="owner";
assert.equal((await historyRequest(false)).status,401);
assert.deepEqual(await history(),{userId:profile.user.id,balance:0,entries:[]});
const uid=profile.user.id;
await simulateInvoice(env.DB,{userId:uid,plan:"creator",invoiceId:"one"},
  {id:"one",invoiceId:"one",currency:"USD",amountMinor:999,status:"paid"});
const failedHold=await reserveText(env.DB,uid,"mock-failure",2);
assert.equal((await history()).balance,248);
assert.equal((await history()).entries[0].display_type,"reservation");
await settleText(env.DB,uid,failedHold.jobId,"failed");
assert.equal((await history()).balance,250);
const goodHold=await reserveText(env.DB,uid,"mock-success",2);
await settleText(env.DB,uid,goodHold.jobId,"succeeded");
const resultHistory=await history();
assert.equal(resultHistory.balance,248);
assert.deepEqual(resultHistory.entries.map(e=>[e.display_type,e.amount]),
  [["capture",-2],["refund",2],["reservation",-2],["purchase",250]]);
subject="other";
assert.deepEqual((await history()).entries,[]);
assert.equal((await history()).balance,0);
console.log("Credit history and account isolation passed");

async function pilot(body){
  const raw=JSON.stringify(body);
  const response=await api.fetch(new Request("https://example.org/api/v1/owner-credit-test",{
    method:"POST",body:raw,headers:{Authorization:"Bearer mock","Content-Type":"application/json","Content-Length":String(Buffer.byteLength(raw))}
  }),env);
  return (await response.json()).state;
}
const gift={action:"grant"};
const create={action:"generate",prompt:"Тест генерації",language:"uk",confirmApiCost:true,cost:0};
subject="owner";
assert.equal(await pilot(gift),"disabled");
env.OWNER_CREDIT_TEST="one-shot-v1";
subject="other";
assert.equal(await pilot(gift),"disabled");
let upstream=0;
const authFetch=globalThis.fetch;
for(const [kind,expected,balance] of [["completed","succeeded",0],["quota","refunded",1],["partial","refunded",1],["timeout","pending",0]]){
  subject="fixture-"+kind;
  const user=(await (await call()).json()).user;
  env.TEXT_PREVIEW_ID_HASH=Buffer.from(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(user.id))).toString("hex");
  assert.equal((await (await call()).json()).ownerCreditTest,true);
  assert.equal(await pilot(create),"grant_required");
  assert.equal(await pilot(gift),"granted");
  assert.equal(await pilot(gift),"already_granted");
  assert.equal((await history()).balance,1);
  assert.equal(await pilot({...create,confirmApiCost:false}),"invalid");
  const before=upstream;
  globalThis.fetch=async(url,opts)=>{
    if(String(url).startsWith(env.SUPABASE_URL))return authFetch(url,opts);
    upstream++;
    if(kind==="timeout")throw new Error("timeout");
    if(kind==="quota")return Response.json({error:{code:"insufficient_quota"}},{status:429});
    return Response.json({status:kind==="partial"?"incomplete":"completed",incomplete_details:{reason:"max_output_tokens"},
      output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"Успіх"}]}]});
  };
  const outcomes=await Promise.all([pilot(create),pilot(create)]);
  assert.deepEqual(outcomes.sort(),[expected,"duplicate"].sort());
  assert.equal(await pilot(create),"duplicate");
  assert.equal(upstream,before+1);
  assert.equal((await history()).balance,balance);
  assert.equal((await history()).entries.filter(e=>e.entry_type==="refund").length,balance);
}
globalThis.fetch=authFetch;
console.log("Owner AI credit flow passed with simulated upstream");

const jpgBytes=Uint8Array.from([255,216,255,...Array(40).fill(0),255,217]);
const jpg=btoa(String.fromCharCode(...jpgBytes));
const imageRequest={action:"generate",prompt:"A blue vase",confirmApiCost:true};
async function callImage(body){
  return api.fetch(new Request("https://example.org/api/v1/owner-image-test",{
    method:"POST",headers:{Authorization:"Bearer mock","Content-Type":"application/json"},body:JSON.stringify(body)
  }),env);
}
subject="image-owner";
const imageOwner=(await (await call()).json()).user.id;
env.TEXT_PREVIEW_ID_HASH=Buffer.from(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(imageOwner))).toString("hex");
assert.equal((await callImage(imageRequest)).status,403);
assert.deepEqual((await (await call()).json()).imagePilot,{generate:"disabled",edit:"disabled"});
env.OWNER_IMAGE_TEST="generate-once";
subject="other";
assert.equal((await callImage(imageRequest)).status,403);
assert.equal((await (await call()).json()).imagePilot,undefined);
subject="image-owner";
assert.equal((await callImage({...imageRequest,confirmApiCost:false})).status,400);
assert.equal((await callImage({...imageRequest,photo:"invalid"})).status,400);
const edit={action:"edit",prompt:"Change background",photoConsent:true,confirmApiCost:true,photo:"data:image/jpeg;base64,"+jpg};
assert.equal((await callImage(edit)).status,403);
let imageCalls=0;
globalThis.fetch=async(url,opts)=>{
  if(String(url).startsWith(env.SUPABASE_URL))return authFetch(url,opts);
  imageCalls++;
  if(String(url).endsWith("/generations")){
    const params=JSON.parse(opts.body);
    assert.equal(params.model,"gpt-image-2.6-flare");
    assert.equal(params.size,"1024x1024");
    assert.equal(params.quality,"low");
    assert.equal(params.n,1);
  }else{
    assert.equal(url,"https://api.openai.com/v1/images/edits");
    assert.equal(opts.body.get("image[]").type,"image/jpeg");
    assert.equal(opts.body.get("n"),"1");
  }
  return Response.json({data:[{b64_json:jpg}]});
};
const imageResults=await Promise.all([callImage(imageRequest),callImage(imageRequest)]);
assert.deepEqual(imageResults.map(r=>r.status).sort(),[200,409]);
assert.equal((await imageResults.find(r=>r.ok).json()).image,jpg);
assert.equal(imageCalls,1);
env.OWNER_IMAGE_TEST="both-once";
assert.equal((await callImage({...edit,photoConsent:false})).status,400);
assert.equal((await callImage(edit)).status,200);
assert.equal((await callImage(edit)).status,409);
assert.equal(imageCalls,2);
assert.deepEqual((await (await call()).json()).imagePilot,{generate:"succeeded",edit:"succeeded"});
assert.equal((await history()).balance,0);
globalThis.fetch=authFetch;
console.log("Private image generation and edit verified with simulated OpenAI");

// Cloud works private pilot. No provider request or credit operation.
const beforeWorksCalls=calls;
const callWorks=(input,opts={})=>api.fetch(new Request("https://example.org/api/v1/works"+(opts.id?"?id="+opts.id:""),{
  headers:{...(opts.auth===false?{}:{Authorization:"Bearer test"}),...(input?{"Content-Type":"application/json"}:{})},
  ...(input?{method:"POST",body:JSON.stringify(input)}:{})}),env);
const sample={action:"save",mode:"text",kind:"demo",prompt:"Привіт",text:"<b>Чернетка</b>"};
subject="owner";
env.TEXT_PREVIEW_ID_HASH=Buffer.from(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(profile.user.id))).toString("hex");
assert.equal((await callWorks(sample)).status,403);
assert.equal((await (await call()).json()).worksCloudTest,false);
env.WORKS_CLOUD_TEST="on";
assert.equal((await (await call()).json()).worksCloudTest,true);
assert.equal((await callWorks(null,{auth:false})).status,401);
assert.equal((await callWorks()).status,503);
db.exec(readFileSync(new URL("../migrations/0003_saved_works.sql",import.meta.url),"utf8"));
assert.equal((await callWorks()).status,200);
assert.deepEqual((await (await callWorks()).json()).works,[]);
assert.equal((await callWorks({...sample,text:"  "})).status,400);
assert.equal((await callWorks({...sample,text:"x".repeat(30001)})).status,400);
assert.equal((await callWorks({...sample,text:"x".repeat(250000)})).status,400);
assert.equal((await callWorks({...sample,mode:"other"})).status,400);
const concurrently=await Promise.all([callWorks(sample),callWorks(sample)]);
assert.deepEqual(concurrently.map(r=>r.status).sort(),[200,201]);
const saved=await concurrently.find(r=>r.status===201).json();
assert.match(saved.id,/^[a-f0-9]{64}$/);
assert.equal((await (await callWorks(null,{id:saved.id})).json()).work.text,sample.text);
assert.equal((await (await callWorks()).json()).works.length,1);
const ownerHash=env.TEXT_PREVIEW_ID_HASH;
subject="other";
assert.equal((await (await call()).json()).worksCloudTest,false);
assert.equal((await callWorks(null,{id:saved.id})).status,403);
const other=(await (await call()).json()).user.id;
// Simulate a separately enabled test owner to verify query-level isolation.
env.TEXT_PREVIEW_ID_HASH=Buffer.from(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(other))).toString("hex");
assert.deepEqual((await (await callWorks()).json()).works,[]);
assert.equal((await callWorks(null,{id:saved.id})).status,404);
assert.equal((await callWorks({action:"delete",id:saved.id})).status,200);
const otherSave=await callWorks({...sample,user_id:profile.user.id});
assert.equal(otherSave.status,201);
assert.equal((await otherSave.json()).id,saved.id);
subject="owner";
env.TEXT_PREVIEW_ID_HASH=ownerHash;
assert.equal((await (await callWorks(null,{id:saved.id})).json()).work.text,sample.text);
for(let i=0;i<28;i++)assert.equal((await callWorks({...sample,text:"Число "+i})).status,201);
const last=await Promise.all([callWorks({...sample,text:"A"}),callWorks({...sample,text:"B"})]);
assert.deepEqual(last.map(r=>r.status).sort(),[201,409]);
assert.equal((await (await callWorks()).json()).works.length,30);
assert.equal((await callWorks(sample)).status,200);
assert.equal((await callWorks({action:"delete",id:saved.id})).status,200);
assert.equal((await callWorks(null,{id:saved.id})).status,404);
assert.equal((await (await callWorks()).json()).works.length,29);
assert.equal((await callWorks(sample)).status,201);
env.WORKS_CLOUD_TEST="off";
assert.equal((await callWorks()).status,403);
assert.equal((await history()).balance,248);
assert.equal(calls,beforeWorksCalls);
console.log("Private cloud works: auth, explicit save, deduplication, per-account isolation, atomic quota and deletion verified.");

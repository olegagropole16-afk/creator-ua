import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import worker from "../src/index.js";
const sqlite=await import("node:sqlite").catch(()=>null);

function fixture(t,status="failed",code="permission",user="u"){
  const sql=new sqlite.DatabaseSync(":memory:");
  t.after(()=>sql.close());
  sql.exec(readFileSync(new URL("../migrations/0001_init.sql",import.meta.url),"utf8"));
  sql.exec("INSERT INTO users VALUES ('u','a',NULL,'now'); INSERT INTO credit_accounts VALUES ('u',5,'now')");
  if(status)sql.prepare(`INSERT INTO generation_jobs
    (id,user_id,modality,status,provider,idempotency_key,error_code,created_at,updated_at)
    VALUES ('original','u','image',?,'openai','private-image-v1:generate:u',?,'now','now')`).run(status,code);
  const env={DB:{prepare:q=>({bind:(...args)=>({
    first:()=>sql.prepare(q).get(...args),all:()=>({results:sql.prepare(q).all(...args)}),
    run:()=>({meta:sql.prepare(q).run(...args)})
  })})},OWNER_IMAGE_TEST:"retry-403-once",OPENAI_API_KEY:"mock",OPENAI_TEXT_MODEL:"mock",
    SUPABASE_URL:"https://auth.invalid",SUPABASE_ANON_KEY:"mock",
    TEXT_PREVIEW_ID_HASH:createHash("sha256").update(user).digest("hex")};
  let calls=0;
  t.mock.method(globalThis,"fetch",async(url,opts)=>{
    if(String(url)==="https://auth.invalid/auth/v1/user")return Response.json({id:"a"});
    calls++;
    assert.equal(String(url),"https://api.openai.com/v1/images/generations");
    const body=JSON.parse(opts.body);
    assert.deepEqual([body.n,body.size,body.quality],[1,"1024x1024","low"]);
    if(env.mockResult==="success")return Response.json({data:[{b64_json:btoa("\xff\xd8\xff"+"x".repeat(40)+"\xff\xd9")}]});
    if(env.mockResult==="unknown")throw Error("timeout");
    return new Response("",{status:403});
  });
  function request(body,path="owner-image-test"){
    return worker.fetch(new Request("https://example.invalid/api/v1/"+path,{
      method:body?"POST":"GET",headers:{authorization:"Bearer mock","content-type":"application/json"},
      body:body?JSON.stringify(body):undefined}),env);
  }
  return {env,sql,calls:()=>calls,profile:async()=>(await (await request(null,"me")).json()).imagePilot,
    submit:(params={})=>request({prompt:"coffee",action:"generate",confirmApiCost:true,...params})};
}
test("403 retry is atomic, costs no site credits and cannot recur after another denial",{skip:!sqlite},async t=>{
  const f=fixture(t);
  assert.deepEqual(await f.profile(),{generate:"ready",edit:"disabled"});
  const results=await Promise.all([f.submit(),f.submit()]);
  assert.deepEqual(results.map(r=>r.status).sort(),[409,502]);
  assert.equal((await f.profile()).generate,"failed");
  assert.equal((await f.submit()).status,409);
  assert.equal(f.calls(),1);
  assert.equal(f.sql.prepare("SELECT balance FROM credit_accounts").get().balance,5);
  assert.equal(f.sql.prepare("SELECT updated_at FROM generation_jobs WHERE id='original'").get().updated_at,"now");
});
for(const [status,code] of [[null,null],["processing",null],["succeeded",null],["failed","quota_or_rate"]]){
  test("no retry for "+status+" / "+code,{skip:!sqlite},async t=>{
    const f=fixture(t,status,code);
    assert.equal((await f.profile()).generate,"disabled");
    assert.equal((await f.submit()).status,409);
    assert.equal(f.calls(),0);
  });
}
test("retry requires owner, active mode, consent and generation only",{skip:!sqlite},async t=>{
  const f=fixture(t);
  assert.equal((await f.submit({confirmApiCost:false})).status,400);
  assert.equal((await f.submit({action:"edit",photoConsent:true,photo:"data:image/jpeg;base64,"+
    btoa("\xff\xd8\xff"+"x".repeat(40)+"\xff\xd9")})).status,403);
  f.env.OWNER_IMAGE_TEST="off";
  assert.equal((await f.submit()).status,403);
  f.env.OWNER_IMAGE_TEST="generate-once";
  assert.equal((await f.submit()).status,409);
  f.env.OWNER_IMAGE_TEST="retry-403-once";
  f.env.TEXT_PREVIEW_ID_HASH="different";
  assert.equal((await f.submit()).status,403);
  assert.equal(f.calls(),0);
});
for(const [result,status,state] of [["success",200,"succeeded"],["unknown",202,"processing"]]){
  test("retry stays consumed after "+result,{skip:!sqlite},async t=>{
    const f=fixture(t);
    f.env.mockResult=result;
    assert.equal((await f.submit()).status,status);
    assert.equal((await f.profile()).generate,state);
    assert.equal((await f.submit()).status,409);
    assert.equal(f.calls(),1);
  });
}

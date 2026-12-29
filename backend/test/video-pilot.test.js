import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {startPilot,checkPilot,videoProfile,readPilotVideo,downloadRunwayVideo} from '../src/video-pilot.js';
const owner='owner';const upstreamId='17f20503-6c24-4c16-946b-35dbbce2af2f';
const output='https://dnznrvs05pmza.cloudfront.net/output.mp4?_jwt=fixture';
const payload=new Uint8Array([0,0,0,20,102,116,121,112,105,115,111,109,0,0,0,1]);
const input={action:'start',prompt:'Sunrise on a hill',confirmApiCost:true,confirmTranslation:true};
function fixture(){
  const sql=new DatabaseSync(':memory:');sql.exec(readFileSync(new URL('../migrations/0001_init.sql',import.meta.url),'utf8'));
  sql.exec("INSERT INTO users VALUES ('owner','auth','owner@example.com',datetime('now')); INSERT INTO users VALUES ('other','auth2','other@example.com',datetime('now')); INSERT INTO credit_accounts VALUES ('owner',0,datetime('now')); INSERT INTO generation_jobs (id,user_id,modality,status,idempotency_key,created_at,updated_at) VALUES ('probe','owner','video','succeeded','private-media-probe-v1',datetime('now'),datetime('now'));");
  const DB={prepare(query){return {bind(...args){const q=sql.prepare(query);return {first:()=>q.get(...args),run:()=>({meta:q.run(...args)})};}};},async batch(stmts){sql.exec('BEGIN');try{const r=stmts.map(s=>s.run());sql.exec('COMMIT');return r;}catch(e){sql.exec('ROLLBACK');throw e;}}};
  const stored=new Map();const MEDIA={async put(key,data){stored.set(key,data);return {size:data.byteLength};},async head(key){const data=stored.get(key);return data?{size:data.length}:null;},async get(key){const data=stored.get(key);return data?{size:data.length,body:new Response(data).body}:null;}};
  let translations=0,calls=0,polls=0,downloads=0,fail=false;
  const fetcher=async(url,opts)=>{if(url==='https://api.openai.com/v1/responses'){translations++;return translated(JSON.parse(opts.body).input);}if(url.endsWith('/text_to_video')){assert.equal(opts.method,'POST');calls++;if(fail)throw Error('unknown');return Response.json({id:upstreamId});}if(url.endsWith('/tasks/'+upstreamId)){polls++;return Response.json({id:upstreamId,status:'SUCCEEDED',output:[output]});}assert.equal(url,output);assert.equal(opts.redirect,'error');assert.equal(opts.headers,undefined);downloads++;return new Response(payload,{headers:{'Content-Type':'video/mp4','Content-Length':payload.length}});};
  return {sql,translations:()=>translations,env:{DB,MEDIA,OPENAI_API_KEY:'dummy',OPENAI_TEXT_MODEL:'test',RUNWAYML_API_SECRET:'fixture',OWNER_VIDEO_TEST:'off'},stored,fetcher,counts:()=>[calls,polls,downloads],fail:()=>fail=true,age:()=>sql.exec("UPDATE generation_jobs SET updated_at=datetime('now','-61 seconds') WHERE idempotency_key='private-video-v1'")};
}
test('paid video starts only after enabled flag, consent and successful R2 probe; one claim, bounded polling, private matching asset',async()=>{
  const f=fixture();const {env,sql,fetcher}=f;
  assert.equal((await startPilot(env,owner,input,fetcher)).state,'disabled');
  env.OWNER_VIDEO_TEST='one-shot-v1';
  assert.equal((await startPilot(env,'other',input,fetcher)).state,'storage_required');
  assert.equal((await startPilot(env,owner,{...input,confirmApiCost:false},fetcher)).state,'invalid');
  const starts=await Promise.all([startPilot(env,owner,input,fetcher),startPilot(env,owner,input,fetcher)]);
  assert.equal(f.translations(),1);assert.equal(starts.filter(x=>x.status===202).length,1);assert.deepEqual(f.counts(),[1,0,0]);
  assert.equal((await checkPilot(env,owner,fetcher)).state,'wait');
  f.age();const polls=await Promise.all([checkPilot(env,owner,fetcher),checkPilot(env,owner,fetcher)]);assert.ok(polls.some(x=>x.state==='succeeded'));
  assert.deepEqual(f.counts(),[1,1,1]);assert.equal(f.stored.size,1);
  assert.equal(await videoProfile(env,owner),'succeeded');assert.equal(await readPilotVideo(env,'other'),null);
  const file=await readPilotVideo(env,owner);assert.equal(file.headers.get('content-type'),'video/mp4');assert.deepEqual(new Uint8Array(await file.arrayBuffer()),payload);
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM credit_ledger').get().n,0);
  assert.equal((await startPilot(env,owner,input,fetcher)).state,'succeeded');
  assert.deepEqual(f.counts(),[1,1,1]);
});
test('uncertain paid response must not create a new provider task',async()=>{
  const f=fixture();f.env.OWNER_VIDEO_TEST='one-shot-v1';f.fail();
  assert.equal((await startPilot(f.env,owner,input,f.fetcher)).state,'unknown_start');
  assert.equal((await startPilot(f.env,owner,input,f.fetcher)).state,'unknown_start');
  assert.equal((await checkPilot(f.env,owner,f.fetcher)).state,'unknown_start');assert.deepEqual(f.counts(),[1,0,0]);
});
test('download fail-closed: trusted documented origin only, byte limit, mp4 header',async()=>{
  for(const url of ['https://example.com/a.mp4','https://dnznrvs05pmza.cloudfront.net.evil.com/a','http://dnznrvs05pmza.cloudfront.net/a'])
    await assert.rejects(downloadRunwayVideo(url,()=>assert.fail('no outbound request')));
  await assert.rejects(downloadRunwayVideo(output,()=>new Response('not mp4',{headers:{'Content-Type':'video/mp4'}})));
  await assert.rejects(downloadRunwayVideo(output,()=>new Response(payload,{headers:{'Content-Type':'video/mp4','Content-Length':'50000000'}})));
});

function translated(prompt,status='completed'){
  return Response.json({status,output:[{role:'assistant',type:'message',content:[
    {type:'output_text',text:JSON.stringify({ok:true,prompt})}
  ]}]});
}
test('only English scene directions reach Runway, with original sign and fixed settings',async()=>{
  const f=fixture();f.env.OWNER_VIDEO_TEST='one-shot-v1';
  const source='Камера наближається до знака «Умань»';
  const english='The camera approaches the sign «Умань»';
  const sent=[];
  const result=await startPilot(f.env,owner,{...input,prompt:source},async(url,opts)=>{
    sent.push(JSON.parse(opts.body));
    if(url==='https://api.openai.com/v1/responses')return translated(english);
    return f.fetcher(url,opts);
  });
  assert.equal(result.status,202);
  assert.equal(sent[0].input,source);assert.equal(sent[0].store,false);
  assert.equal(sent[1].promptText,english);assert.equal(sent[1].duration,5);
  assert.equal(sent.length,2);
});
test('no outbound call without translation consent or configuration',async()=>{
  const f=fixture();f.env.OWNER_VIDEO_TEST='one-shot-v1';
  assert.equal((await startPilot(f.env,owner,{...input,confirmTranslation:undefined},f.fetcher)).status,400);
  delete f.env.OPENAI_API_KEY;
  assert.equal((await startPilot(f.env,owner,input,f.fetcher)).state,'unavailable');
  assert.equal(f.translations(),0);assert.equal(f.counts()[0],0);
});
test('failed translation does not start Runway or allow duplicate billing',async()=>{
  const body={...input,prompt:'Вивіска «Умань»'};
  for(const bad of [()=>translated('Sign «Uman»'),()=>translated(body.prompt),()=>translated('Sign «Умань»','incomplete'),
    ()=>translated('Умань'+'a'.repeat(1000)),()=>new Response('broken'),()=>new Response(null,{status:429}),()=>{throw Error('timeout');}]){
    const f=fixture();f.env.OWNER_VIDEO_TEST='one-shot-v1';const urls=[];
    const run=()=>startPilot(f.env,owner,body,async url=>{urls.push(url);return bad();});
    assert.equal((await run()).state,'translation_failed');
    assert.equal((await run()).status,409);
    assert.deepEqual(urls,['https://api.openai.com/v1/responses']);
  }
});

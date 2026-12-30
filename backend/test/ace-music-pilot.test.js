import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {acePilotProfile,startAcePilot,checkAcePilot,downloadAceOriginal} from '../src/ace-music-pilot.js';
import {musicLibrary} from '../src/music-jobs.js';
import {trackFile} from '../src/track-file.js';
const owner='owner', task='t_'+'a'.repeat(32),api='https://api.acemusic.ai';
const brief={style:'Original Ukrainian pop',lyrics:'[Verse]\nРанок принесе надію',confirmApiCost:true,confirmOriginalRights:true};
const links={mp3:api+'/v1/dl/mp3-token',wav:api+'/v1/dl/wav-token'};
const mp3=new Uint8Array(834);for(const x of [0,417])mp3.set([255,251,144,0],x);
const wav=new Uint8Array(48),view=new DataView(wav.buffer);
wav.set(new TextEncoder().encode('RIFF'),0);view.setUint32(4,40,true);wav.set(new TextEncoder().encode('WAVEfmt '),8);
view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,48000,true);
view.setUint32(28,96000,true);view.setUint16(32,2,true);view.setUint16(34,16,true);
wav.set(new TextEncoder().encode('data'),36);view.setUint32(40,4,true);
const fixtures={mp3,wav};
async function fixture(){
  const sql=new DatabaseSync(':memory:');
  for(const name of ['0001_init','0002_credit_ledger_triggers'])sql.exec(readFileSync(new URL('../migrations/'+name+'.sql',import.meta.url),'utf8'));
  sql.exec(`INSERT INTO users VALUES ('owner','auth','owner@example.invalid',datetime('now'));
    INSERT INTO users VALUES ('other','auth2','other@example.invalid',datetime('now'));
    INSERT INTO credit_accounts VALUES ('owner',0,datetime('now'));
    INSERT INTO generation_jobs (id,user_id,modality,status,idempotency_key,created_at,updated_at)
    VALUES ('probe','owner','audio','succeeded','private-audio-check-v1',datetime('now'),datetime('now'));`);
  const DB={prepare(query){return{bind(...args){const q=sql.prepare(query);return{
      read:query.trimStart().startsWith('SELECT'),first:()=>q.get(...args),all:()=>({results:q.all(...args)}),run:()=>({meta:q.run(...args)})};}};},
    async batch(stmts){sql.exec('BEGIN');try{const r=stmts.map(s=>s.read?s.all():s.run());sql.exec('COMMIT');return r;}catch(e){sql.exec('ROLLBACK');throw e;}}};
  const stored=new Map();let failStore=false;
  const MEDIA={async put(key,data,opts){
    if(failStore&&key.endsWith('.wav'))throw Error('fixture');
    if(stored.has(key))return null;
    assert.equal(opts.onlyIf.get('If-None-Match'),'*');
    const item={size:data.byteLength,httpMetadata:opts.httpMetadata,customMetadata:opts.customMetadata,checksums:{sha256:opts.sha256},data:data.slice()};
    stored.set(key,item);return item;
  },async head(key){return stored.get(key)||null;},async get(key){const a=stored.get(key);return a?{...a,body:new Response(a.data).body}:null;}};
  let posts=0,polls=0,downloads=0,failStart=false,failTask=false;
  const env={DB,MEDIA,ACE_MUSIC_ENABLED:'off',ACE_API_KEY:'fixture',ACE_DOWNLOAD_HOST:'cdn.example.invalid',ACE_DOWNLOAD_ROUTE_VERIFIED:'yes',
    TEXT_PREVIEW_ID_HASH:Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(owner))).toString('hex')};
  const fetcher=async(url,opts)=>{
    if(url===api+'/v1/tasks'){posts++;if(failStart)throw Error('timeout');assert.equal(opts.method,'POST');return Response.json({task_id:task,status:'queued'},{status:202});}
    if(url===api+'/v1/tasks/'+task){polls++;return Response.json({task_id:task,capability:'song_generate',status:failTask?'failed':'succeeded',result:{songs:[{audio_url:links.mp3,wav_url:links.wav}]}});}
    assert.equal(opts.headers,undefined);
    if(Object.values(links).includes(url)){assert.equal(opts.redirect,'manual');return new Response(null,{status:302,headers:{location:'https://cdn.example.invalid/'+(url===links.mp3?'mp3':'wav')}});}
    const format=url.split('/').at(-1);assert.equal(url,'https://cdn.example.invalid/'+format);assert.equal(opts.redirect,'manual');assert.equal(opts.credentials,'omit');downloads++;
    return new Response(fixtures[format],{headers:{'Content-Type':format==='mp3'?'audio/mpeg':'audio/wav','Content-Length':fixtures[format].length}});
  };
  return {env,sql,stored,fetcher,counts:()=>[posts,polls,downloads],age:()=>sql.exec("UPDATE generation_jobs SET updated_at=datetime('now','-121 seconds') WHERE idempotency_key='private-ace-music-v1'"),failStart:()=>{failStart=true},failTask:()=>{failTask=true},failStore:x=>{failStore=x}};
}
test('requires owner, separate flag, key, verified CDN, actual audio probe and valid consent',async()=>{
  const f=await fixture(),{env,sql,fetcher}=f;
  assert.equal(await acePilotProfile(env,owner),'disabled');env.ACE_MUSIC_ENABLED='private-pilot';
  assert.equal((await startAcePilot(env,'other',brief,fetcher)).state,'disabled');
  env.ACE_DOWNLOAD_ROUTE_VERIFIED='no';assert.equal(await acePilotProfile(env,owner),'unavailable');
  env.ACE_DOWNLOAD_ROUTE_VERIFIED='yes';
  env.ACE_DOWNLOAD_HOST='*.example.invalid';assert.equal(await acePilotProfile(env,owner),'unavailable');
  env.ACE_DOWNLOAD_HOST='cdn.example.invalid';env.ACE_API_KEY='';assert.equal(await acePilotProfile(env,owner),'unavailable');
  env.ACE_API_KEY='fixture';assert.equal((await startAcePilot(env,owner,{...brief,confirmApiCost:false},fetcher)).state,'invalid');
  sql.exec("UPDATE generation_jobs SET status='failed' WHERE id='probe'");assert.equal(await acePilotProfile(env,owner),'storage_required');
  assert.deepEqual(f.counts(),[0,0,0]);
});
test('concurrent start claims only one paid task; both private assets verified and registered atomically',async()=>{
  const f=await fixture(),{env,sql,fetcher}=f;env.ACE_MUSIC_ENABLED='private-pilot';
  const starts=await Promise.all([startAcePilot(env,owner,brief,fetcher),startAcePilot(env,owner,brief,fetcher)]);
  assert.equal(starts.filter(x=>x.status===202).length,1);
  assert.equal(f.counts()[0],1);
  assert.equal((await checkAcePilot(env,owner,fetcher)).state,'wait');
  assert.deepEqual(await musicLibrary(env.DB,owner),[]);
  f.age();const results=await Promise.all([checkAcePilot(env,owner,fetcher),checkAcePilot(env,owner,fetcher)]);
  assert.ok(results.some(x=>x.state==='succeeded'));assert.deepEqual(f.counts(),[1,1,2]);
  const row=sql.prepare("SELECT * FROM generation_jobs WHERE idempotency_key='private-ace-music-v1'").get();
  assert.equal(row.provider,'ace-music');assert.equal(row.status,'succeeded');
  assert.equal(f.stored.size,2);assert.deepEqual((await musicLibrary(env.DB,owner))[0].formats,[{format:'mp3',bytes:mp3.length},{format:'wav',bytes:wav.length}]);
  assert.deepEqual(await musicLibrary(env.DB,'other'),[]);
  assert.equal(await trackFile(env,'other',row.id,'mp3'),null);
  for(const format of ['mp3','wav'])assert.deepEqual(new Uint8Array(await (await trackFile(env,owner,row.id,format)).arrayBuffer()),fixtures[format]);
  assert.equal(sql.prepare('SELECT count(*) n FROM credit_ledger').get().n,0);
  assert.equal((await startAcePilot(env,owner,brief,fetcher)).state,'succeeded');
  assert.deepEqual(f.counts(),[1,1,2]);
});
test('unknown submission never starts again, including after disable/enable',async()=>{
  const f=await fixture();f.env.ACE_MUSIC_ENABLED='private-pilot';f.failStart();
  assert.equal((await startAcePilot(f.env,owner,brief,f.fetcher)).state,'unknown_start');
  f.env.ACE_MUSIC_ENABLED='off';assert.equal(await acePilotProfile(f.env,owner),'unknown_start');
  f.env.ACE_MUSIC_ENABLED='private-pilot';
  assert.equal((await startAcePilot(f.env,owner,brief,f.fetcher)).state,'unknown_start');
  assert.equal((await checkAcePilot(f.env,owner,f.fetcher)).state,'unknown_start');
  assert.deepEqual(f.counts(),[1,0,0]);
});
test('confirmed failure remains terminal and does not debit customer credits',async()=>{
  const f=await fixture();f.env.ACE_MUSIC_ENABLED='private-pilot';f.failTask();
  await startAcePilot(f.env,owner,brief,f.fetcher);f.age();
  assert.equal((await checkAcePilot(f.env,owner,f.fetcher)).state,'failed');
  assert.equal((await startAcePilot(f.env,owner,brief,f.fetcher)).state,'failed');
  assert.deepEqual(f.counts(),[1,1,0]);
  assert.equal(f.sql.prepare('SELECT count(*) n FROM credit_ledger').get().n,0);
});
test('partial storage failure keeps library empty; later check saves without overwriting or generating again',async()=>{
  const f=await fixture();f.env.ACE_MUSIC_ENABLED='private-pilot';f.failStore(true);
  await startAcePilot(f.env,owner,brief,f.fetcher);f.age();
  assert.equal((await checkAcePilot(f.env,owner,f.fetcher)).state,'storage_pending');
  assert.equal(f.stored.size,1);assert.deepEqual(await musicLibrary(f.env.DB,owner),[]);
  f.failStore(false);f.age();assert.equal((await checkAcePilot(f.env,owner,f.fetcher)).state,'succeeded');
  assert.equal(f.stored.size,2);assert.deepEqual(f.counts(),[1,2,4]);
});
test('download rejects unapproved redirect, malformed first hop, oversized and incomplete response',async()=>{
  const env={ACE_DOWNLOAD_HOST:'cdn.example.invalid',ACE_DOWNLOAD_ROUTE_VERIFIED:'yes'};
  const d={format:'mp3',internalUrl:links.mp3};
  let calls=0;
  for(const loc of ['https://evil.invalid/song','https://cdn.example.invalid.evil.invalid/song','http://cdn.example.invalid/song','https://cdn.example.invalid:444/song']){
    await assert.rejects(downloadAceOriginal(env,d,async()=>{calls++;return new Response(null,{status:302,headers:{location:loc}})}),/origin/);
  }
  assert.equal(calls,4);
  await assert.rejects(downloadAceOriginal(env,{...d,internalUrl:'https://evil.invalid/v1/dl/a'},()=>assert.fail('network')),/invalid_result/);
  for(const response of [
    ()=>new Response(mp3,{headers:{'Content-Type':'audio/mpeg','Content-Length':'9000000'}}),
    ()=>new Response(mp3,{headers:{'Content-Type':'text/html'}}),
    ()=>new Response(mp3,{headers:{'Content-Type':'audio/mpeg','Content-Length':'42'}})
  ])await assert.rejects(downloadAceOriginal(env,d,response));
});

test('direct file and bounded multiple approved HTTPS hops keep signed URLs and omit credentials',async()=>{
  const env={ACE_DOWNLOAD_HOSTS:'cdn.example.invalid,files.example.invalid',ACE_DOWNLOAD_ROUTE_VERIFIED:'yes',ACE_API_KEY:'must-never-send'};
  const d={format:'mp3',internalUrl:links.mp3+'?signed=x%2Fy'};
  const chain=['https://cdn.example.invalid/song?sig=%2F','https://files.example.invalid/song?sig=%2B'];
  const read=()=>new Response(mp3,{headers:{'Content-Type':'audio/mpeg','Content-Length':mp3.length}});
  let calls=[];
  const result=await downloadAceOriginal(env,d,async(url,opts)=>{
    calls.push(url);assert.equal(opts.method,'GET');assert.equal(opts.redirect,'manual');assert.equal(opts.credentials,'omit');assert.equal(opts.headers,undefined);
    return calls.length<=2?new Response(null,{status:302,headers:{location:chain[calls.length-1]}}):read();
  });
  assert.deepEqual(calls,[d.internalUrl,...chain]);assert.deepEqual(await result.read(),mp3);
  const direct=await downloadAceOriginal(env,d,async(url,opts)=>{assert.equal(url,d.internalUrl);assert.equal(opts.headers,undefined);return read()});
  assert.deepEqual(await direct.read(),mp3);
});
test('rejects unknown secondary destination, IP, credentials, wildcard and redirect loops without another request',async()=>{
  const env={ACE_DOWNLOAD_HOSTS:'cdn.example.invalid,files.example.invalid',ACE_DOWNLOAD_ROUTE_VERIFIED:'yes'};
  const d={format:'mp3',internalUrl:links.mp3};
  for(const target of ['https://evil.invalid/song','https://127.0.0.1/song','https://[::1]/song','https://user:pass@files.example.invalid/song','http://files.example.invalid/song']){
    let calls=0;
    await assert.rejects(downloadAceOriginal(env,d,async()=>new Response(null,{status:302,headers:{location:++calls===1?'https://cdn.example.invalid/song':target}})),/origin/);
    assert.equal(calls,2);
  }
  let calls=0;
  await assert.rejects(downloadAceOriginal(env,d,async()=>{calls++;return new Response(null,{status:302,headers:{location:'https://cdn.example.invalid/song'}})}),/origin/);
  assert.equal(calls,4);
  for(const config of [{...env,ACE_DOWNLOAD_ROUTE_VERIFIED:'no'},{...env,ACE_DOWNLOAD_HOSTS:'*.example.invalid'},{...env,ACE_DOWNLOAD_HOSTS:'127.0.0.1'},{...env,ACE_DOWNLOAD_HOSTS:'a.internal'}])
    await assert.rejects(downloadAceOriginal(config,d,()=>assert.fail('unexpected network')),/origin/);
});

import worker from '../src/index.js';
async function withRoute(run){
  const f=await fixture(),origin='https://studio.example.invalid',original=globalThis.fetch;
  Object.assign(f.env,{SUPABASE_URL:'https://auth.example.invalid',SUPABASE_ANON_KEY:'fixture'});
  globalThis.fetch=async(url,opts)=>{
    if(String(url)==='https://auth.example.invalid/auth/v1/user'){
      const token=opts.headers.Authorization;
      if(token==='Bearer invalid')return new Response(null,{status:401});
      return Response.json({id:token==='Bearer owner'?'auth':'auth2'});
    }
    return f.fetcher(url,opts);
  };
  const call=(body,{token='owner',path='/api/v1/owner-music-test',method='POST',headers={}}={})=>
    worker.fetch(new Request(origin+path,{method,headers:{Origin:origin,Authorization:'Bearer '+token,'Content-Type':'application/json',...headers},
      body:method==='POST'?(typeof body==='string'?body:JSON.stringify(body)):undefined}),f.env);
  try{await run(f,call);}finally{globalThis.fetch=original;f.sql.close();}
}
const start={action:'start',...brief};
test('Worker refuses inactive, foreign, unsigned, non-owner and malformed requests before submission',()=>withRoute(async(f,call)=>{
  assert.equal((await call(start)).status,403);
  f.env.ACE_MUSIC_ENABLED='private-pilot';
  for(const [options,status] of [[{token:'invalid'},401],[{token:'other'},403],[{headers:{Origin:'https://other.invalid'}},403],[{method:'GET'},405],[{headers:{'Content-Type':'text/plain'}},400]]){
    assert.equal((await call(start,options)).status,status);
  }
  for(const body of [null,'{',' '.repeat(33000),{...start,confirmOriginalRights:false},{...start,confirmApiCost:false},{...start,userId:'owner'},{action:'check',lyrics:'x'}]){
    assert.equal((await call(body)).status,400);
  }
  assert.deepEqual(f.counts(),[0,0,0]);
}));
test('Worker private pilot to library and downloads, one submission, isolated accounts',()=>withRoute(async(f,call)=>{
  f.env.ACE_MUSIC_ENABLED='private-pilot';
  assert.deepEqual(await (await call({action:'profile'})).json(),{state:'ready'});
  const replies=await Promise.all([call(start),call(start)]);
  assert.deepEqual(replies.map(x=>x.status).sort(),[202,409]);
  for(const r of replies){assert.equal(r.headers.get('cache-control'),'no-store');assert.deepEqual(Object.keys(await r.json()),['state']);}
  f.age();
  assert.deepEqual(await (await call({action:'check'})).json(),{state:'succeeded'});
  const list=await (await call(null,{path:'/api/v1/tracks',method:'GET'})).json();
  assert.equal(list.tracks.length,1);
  for(const format of ['mp3','wav']){
    const opts={method:'GET',path:'/api/v1/tracks/'+list.tracks[0].id+'.'+format,headers:{'X-Track-Owner':owner}};
    const file=await call(null,opts);
    assert.equal(file.status,200);
    assert.deepEqual(new Uint8Array(await file.arrayBuffer()),fixtures[format]);
    assert.equal((await call(null,{...opts,token:'other',headers:{'X-Track-Owner':'other'}})).status,404);
  }
  assert.deepEqual(f.counts(),[1,1,2]);
  assert.equal(f.sql.prepare('SELECT count(*) n FROM credit_ledger').get().n,0);
}));
test('expired task requires review, no endless wait or paid resubmission',()=>withRoute(async(f,call)=>{
  f.env.ACE_MUSIC_ENABLED='private-pilot';
  await call(start);
  f.sql.exec("UPDATE generation_jobs SET created_at=datetime('now','-7 days') WHERE modality='music'");
  for(const body of [{action:'profile'},{action:'check'},start])assert.deepEqual(await (await call(body)).json(),{state:'review_required'});
  assert.deepEqual(f.counts(),[1,0,0]);
}));

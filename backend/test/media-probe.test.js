import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import api from '../src/index.js';

async function fixture(fault=''){
  const db=new DatabaseSync(':memory:');
  for(const name of ['0001_init','0002_credit_ledger_triggers'])
    db.exec(readFileSync(new URL('../migrations/'+name+'.sql',import.meta.url),'utf8'));
  const operations=[],objects=new Map();
  const env={SUPABASE_URL:'https://auth.example',SUPABASE_ANON_KEY:'fake',
    DB:{prepare(sql){const q=db.prepare(sql);return {bind(...args){return {first:()=>q.get(...args),all:()=>({results:q.all(...args)}),run:()=>({meta:q.run(...args)})};}};}},
    MEDIA:{
      async put(key,body){operations.push('put');assert.match(key,/^_diagnostics\/[0-9a-f-]{36}\.txt$/);assert.equal(body.length,27);objects.set(key,body);if(fault==='unknown_write')throw Error('timeout');return {};},
      async get(key){operations.push('get');const body=objects.get(key);return body?{size:body.length,text:async()=>fault==='read'?'wrong':body}:null;},
      async delete(key){operations.push('delete');if(fault==='delete')throw Error('unavailable');objects.delete(key);},
      async head(key){operations.push('head');return objects.has(key)?{}:null;}
    }};
  globalThis.fetch=async(url,opts)=>{assert.equal(String(url),'https://auth.example/auth/v1/user');return Response.json({id:opts.headers.Authorization.slice(7)});};
  const call=(path,token='owner',options={})=>api.fetch(new Request('https://example.org/api/v1/'+path,{...options,headers:{...(token?{Authorization:'Bearer '+token}:{}),...options.headers}}),env);
  const profile=await (await call('me')).json();
  env.TEXT_PREVIEW_ID_HASH=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(profile.user.id))).toString('hex');
  const run=(token='owner',headers={'Idempotency-Key':'owner-media-test-v1'},body)=>call('owner-media-test',token,{method:'POST',headers,...(body?{body}:{})});
  return {db,env,operations,objects,call,run};
}
test('media probe requires owner, enabled flag and explicit request; exactly one claim before storage access',async()=>{
  const {db,env,operations,objects,call,run}=await fixture();
  assert.equal((await run()).status,403);
  env.OWNER_MEDIA_TEST='one-shot-v1';
  assert.equal((await run('')).status,401);
  assert.equal((await run('other')).status,403);
  assert.equal((await run('owner',{})).status,400);
  assert.equal((await run('owner',{'Idempotency-Key':'owner-media-test-v1'},'untrusted')).status,400);
  assert.deepEqual(operations,[]);
  assert.equal((await (await call('me')).json()).mediaProbe,'ready');
  assert.equal((await (await call('me','other')).json()).mediaProbe,undefined);
  const res=await Promise.all([run(),run()]);
  assert.deepEqual(res.map(x=>x.status).sort(),[200,409]);
  assert.equal((await res.find(x=>x.status===200).json()).state,'succeeded');
  assert.deepEqual(operations,['put','get','delete','head']);
  assert.equal(objects.size,0);
  assert.equal((await (await call('me')).json()).mediaProbe,'succeeded');
  assert.equal((await (await call('me')).json()).credits,0);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM credit_ledger').get().n,0);
  assert.equal((await run()).status,409);
  env.OWNER_MEDIA_TEST='off';assert.equal((await run()).status,403);
  assert.equal(operations.length,4);
  assert.equal((await (await call('me')).json()).mediaProbe,undefined);
});
test('failed or uncertain write is not retried and attempts cleanup',async()=>{
  const {env,operations,objects,call,run}=await fixture('unknown_write');env.OWNER_MEDIA_TEST='one-shot-v1';
  const response=await run();assert.equal(response.status,502);assert.equal((await response.json()).state,'failed');
  assert.deepEqual(operations,['put','delete','head']);assert.equal(objects.size,0);
  assert.equal((await (await call('me')).json()).mediaProbe,'failed');
  assert.equal((await run()).status,409);assert.equal(operations.length,3);
});
test('mismatched read and failed cleanup are never success',async()=>{
  for(const [fault,expected] of [['read','failed'],['delete','cleanup_required']]){
    const {env,operations,call,run}=await fixture(fault);env.OWNER_MEDIA_TEST='one-shot-v1';
    const r=await run();assert.equal(r.status,502);assert.equal((await r.json()).state,expected);
    assert.equal((await (await call('me')).json()).mediaProbe,expected);
    assert.equal((await run()).status,409);assert.equal(operations.length,fault==='delete'?3:4);
  }
});

test('empty streamed POST can run the same one-shot probe',async()=>{
 const {env,run,operations}=await fixture();
 env.OWNER_MEDIA_TEST='one-shot-v1';
 const response=await run('owner',undefined,new Uint8Array(0));
 assert.equal(response.status,200);
 assert.deepEqual(operations,['put','get','delete','head']);
 assert.equal((await run()).status,409);
});

test('owner sees read-only storage status with test off, no R2 operations',async()=>{
 const {env,operations,call,run}=await fixture();
 env.OWNER_MEDIA_TEST='off';
 assert.equal((await (await call('me')).json()).mediaReadOnly,'inactive');
 assert.equal((await (await call('me','other')).json()).mediaReadOnly,undefined);
 assert.equal((await run()).status,403);
 assert.deepEqual(operations,[]);
 env.OWNER_MEDIA_TEST='one-shot-v1';
 await run();
 env.OWNER_MEDIA_TEST='off';
 assert.equal((await (await call('me')).json()).mediaReadOnly,'succeeded');
 assert.equal(operations.length,4);
});

import {calibrationWave} from '../src/audio-probe.js';
for(const fault of ['none','corrupt','cleanup'])test('owner WAV check after confirmed probe: '+fault,async()=>{
  const {env,call,run,db}=await fixture();
  const check=(who='owner')=>call('owner-audio-check',who,{method:'POST',headers:{'Idempotency-Key':'private-audio-check-v1'}});
  assert.equal((await check()).status,403);
  env.OWNER_MEDIA_TEST='one-shot-v1';
  await run();
  env.OWNER_MEDIA_TEST='off';
  assert.equal((await check('other')).status,403);
  assert.equal((await call('owner-audio-check','owner',{method:'POST'})).status,400);
  assert.equal((await (await call('me')).json()).audioCheck,'ready');
  let writes=0,entry;
  env.MEDIA={
    async put(key,b,opts){
      assert.match(key,/^_diagnostics\/[0-9a-f-]+\.wav$/);
      writes++;
      const copy=b.slice();
      if(fault==='corrupt')copy[42]^=1;
      return entry={size:b.length,httpMetadata:opts.httpMetadata,arrayBuffer:async()=>copy.buffer};
    },
    async get(){return entry}, async head(){return entry},
    async delete(){if(fault!=='cleanup')entry=null}
  };
  const response=await check();
  if(fault==='none'){
    assert.equal(response.headers.get('Content-Type'),'audio/wav');
    assert.deepEqual(new Uint8Array(await response.arrayBuffer()),calibrationWave());
  }else assert.equal(response.status,502);
  assert.equal((await check()).status,409);
  assert.equal(writes,1);
  assert.equal((await (await call('me')).json()).audioCheck,
    fault==='none'?'succeeded':fault==='cleanup'?'cleanup_required':'failed');
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM credit_ledger').get().n,0);
});

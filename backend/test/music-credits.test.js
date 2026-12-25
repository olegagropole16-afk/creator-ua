import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {reserveMusic,settleMusic} from "../src/music-credits.js";

const sqlite=await import("node:sqlite").catch(()=>null);
function setup(){
  const sql=new sqlite.DatabaseSync(":memory:");
  for(const name of ["0001_init","0002_credit_ledger_triggers"])
    sql.exec(readFileSync(new URL("../migrations/"+name+".sql",import.meta.url),"utf8"));
  sql.exec(`INSERT INTO users VALUES ('u','a',NULL,'now');
    INSERT INTO credit_accounts VALUES ('u',0,'now');
    INSERT INTO credit_ledger(id,user_id,amount,entry_type,idempotency_key,description,created_at)
    VALUES('seed','u',5,'grant','seed','fixture','now');`);
  const db={
    prepare:query=>({bind:(...args)=>()=>{
      const stmt=sql.prepare(query);
      return query.startsWith("SELECT") ? {results:stmt.all(...args)} : {meta:stmt.run(...args)};
    }}),
    async batch(statements){
      sql.exec("BEGIN");
      try {
        const results=statements.map(run=>run());
        sql.exec("COMMIT");
        return results;
      } catch(e){sql.exec("ROLLBACK");throw e;}
    }
  };
  return {sql,db,balance:()=>sql.prepare("SELECT balance FROM credit_accounts").get().balance};
}
const check=(name,fn)=>test(name,{skip:!sqlite&&"requires Node with node:sqlite"},fn);
check("music reserve is idempotent; confirmed failure refunds exactly once",async()=>{
 const {db,sql,balance}=setup();
 const {jobId,state}=await reserveMusic(db,"u","one",4);
 assert.equal(state,"reserved");assert.equal(balance(),1);
 assert.equal((await reserveMusic(db,"u","one",4)).state,"duplicate");
 assert.equal((await reserveMusic(db,"u","two",2)).state,"insufficient");
 assert.equal(await settleMusic(db,"other",jobId,"failed"),false);
 await assert.rejects(settleMusic(db,"u",jobId,"timeouted"),TypeError);
 assert.equal(balance(),1);
 assert.equal(await settleMusic(db,"u",jobId,"failed"),true);
 assert.equal(await settleMusic(db,"u",jobId,"failed"),false);
 assert.equal(balance(),5);
 assert.equal(sql.prepare("SELECT count(*) n FROM credit_ledger WHERE entry_type='refund'").get().n,1);
});
check("music success requires deterministic audio asset and cannot double debit",async()=>{
 const {db,sql,balance}=setup();
 const r=await reserveMusic(db,"u","one",3);
 await assert.rejects(settleMusic(db,"u",r.jobId,"succeeded"),TypeError);
 await assert.rejects(settleMusic(db,"u",r.jobId,"succeeded","unrelated"),TypeError);
 assert.equal(await settleMusic(db,"u",r.jobId,"succeeded",r.jobId),false);
 sql.prepare("INSERT INTO assets VALUES(?,?,?,'audio/mpeg',123,'now')").run(r.jobId,'u','test/'+r.jobId);
 assert.equal(await settleMusic(db,"u",r.jobId,"succeeded",r.jobId),true);
 assert.equal(await settleMusic(db,"u",r.jobId,"succeeded",r.jobId),false);
 assert.equal(await settleMusic(db,"u",r.jobId,"failed"),false);
 assert.equal(balance(),2);
 const row=sql.prepare("SELECT * FROM generation_jobs WHERE id=?").get(r.jobId);
 assert.equal(row.charged_credits,3);assert.equal(row.result_asset_id,r.jobId);assert.equal(row.provider,"mureka");
});
check("music refund rolls back atomically and cancellation restores balance",async()=>{
 const {db,sql,balance}=setup();
 const r=await reserveMusic(db,"u","one",3);
 sql.exec("CREATE TRIGGER stop BEFORE UPDATE ON generation_jobs BEGIN SELECT RAISE(ABORT,'blocked'); END;");
 await assert.rejects(settleMusic(db,"u",r.jobId,"failed"),/blocked/);
 assert.equal(balance(),2);
 sql.exec("DROP TRIGGER stop");
 assert.equal(await settleMusic(db,"u",r.jobId,"cancelled"),true);
 assert.equal(balance(),5);
});
check("invalid music prices cannot reserve credits",async()=>{
 const {db,sql,balance}=setup();
 for(const cost of [0,-1,1.5,"1",Infinity])await assert.rejects(reserveMusic(db,"u","one",cost));
 assert.equal(balance(),5);assert.equal(sql.prepare("SELECT count(*) n FROM generation_jobs").get().n,0);
});

import {startMusic,reconcileMusic,musicLibrary,musicRequest} from '../src/music-jobs.js';
const brief={type:'song',style:'test',lyrics:'fixture',voice:'male',duration:180};
check('music transport receives one validated request, no retries after ambiguous acceptance',async()=>{
 const {db,balance}=setup();let sent=0;
 const submit=async r=>{sent++;assert.equal(r.body.n,1);throw Error('network');};
 await assert.rejects(startMusic(db,'u','bad',2,{...brief,lyrics:''},submit));
 assert.equal(balance(),5);assert.equal(sent,0);
 const job=await startMusic(db,'u','req',2,brief,submit);
 assert.equal(job.state,'review');assert.equal(balance(),3);
 assert.equal((await startMusic(db,'u','req',2,brief,submit)).state,'duplicate');
 assert.equal(sent,1);
 assert.equal((await reconcileMusic(db,'u',job.jobId)).state,'review');
 assert.throws(()=>musicRequest({...brief,type:'instrumental'}));
 assert.throws(()=>musicRequest({...brief,duration:301}));
 assert.equal(musicRequest({type:'instrumental',style:'test'}).body.n,1);
});
check('confirmed failure restores once, unknown status and wrong owner cannot settle',async()=>{
 const {db,balance}=setup();
 const {jobId}=await startMusic(db,'u','req',2,brief,async()=>({id:'task'}));
 const run=(status,id='task',user='u')=>reconcileMusic(db,user,jobId,async()=>({id,status}));
 assert.equal((await run('failed','task','other')).state,'missing');
 assert.equal((await run('failed','other')).state,'review');
 assert.equal((await run('timeouted')).state,'review');
 assert.equal((await run('queued')).state,'processing');
 assert.equal(balance(),3);
 await run('failed');await run('failed');assert.equal(balance(),5);
});
for(const formats of [['mp3'],['wav'],['wav','mp3']])check('completed private formats '+formats.join('+'),async()=>{
 const {db,balance}=setup();
 const {jobId}=await startMusic(db,'u','req',3,brief,async()=>({id:'task'}));
 const poll=async()=>({id:'task',status:'succeeded'});
 const run=verify=>reconcileMusic(db,'u',jobId,poll,verify);
 assert.equal((await run(async()=>[])).state,'storage_pending');
 assert.equal((await run(async()=>[{format:'wav',key:'private-music/'+jobId+'.wav',size:100,original:false}])).state,'storage_pending');
 assert.deepEqual(await musicLibrary(db,'u'),[]);
 const verify=async()=>formats.map(format=>({key:'private-music/'+jobId+'.'+format,size:100,format,original:true}));
 assert.equal((await run(verify)).state,'succeeded');await run(verify);
 assert.equal(balance(),2);
 assert.deepEqual(await musicLibrary(db,'other'),[]);
 const list=await musicLibrary(db,'u');
 assert.equal(list.length,1);assert.deepEqual(list[0].formats.map(f=>f.format),[...formats].sort());
 assert.doesNotMatch(JSON.stringify(list),/private-music/);
});

import {reconcileStoredMusic} from '../src/music-storage.js';
// Minimal parser fixtures with dummy payloads, never played or written to disk.
function fixtures(){
 const mp3=new Uint8Array(834);
 for(const offset of [0,417])mp3.set([255,251,144,0],offset);
 const wav=new Uint8Array(46);
 wav.set([82,73,70,70,38,0,0,0,87,65,86,69,102,109,116,32,16,0,0,0,
  1,0,1,0,68,172,0,0,136,88,1,0,2,0,16,0,100,97,116,97,2,0,0,0]);
 return [mp3,wav].map((b,i)=>({format:i?'wav':'mp3',contentType:i?'audio/wav':'audio/mpeg',
  original:true,size:b.length,read:async()=>b}));
}
function storage(){
 const objects=new Map();
 const MEDIA={
  async head(key){return objects.get(key)},
  async put(key,bytes,options){
   assert.equal(options.onlyIf.get('If-None-Match'),'*');
   if(objects.has(key))return null;
   const entry={size:bytes.length,httpMetadata:options.httpMetadata,customMetadata:options.customMetadata,
    checksums:{sha256:await crypto.subtle.digest('SHA-256',bytes)}};
   objects.set(key,entry);
   return entry;
  }
 };
 return {objects,MEDIA};
}
check('private storage resumes interrupted pair without overwrite or second debit',async()=>{
 const {db,balance}=setup(),{MEDIA,objects}=storage();
 const {jobId}=await startMusic(db,'u','pair',3,brief,async()=>({id:'task'}));
 const originals=fixtures();
 const run=(user='u')=>reconcileStoredMusic({DB:db,MEDIA},user,jobId,async()=>({id:'task',status:'succeeded',originals}));
 assert.equal((await run('other')).state,'missing');
 assert.equal(objects.size,0);
 const put=MEDIA.put;
 MEDIA.put=async(key,...args)=>{if(key.endsWith('.wav'))throw Error('offline');return put(key,...args)};
 assert.equal((await run()).state,'storage_pending');
 assert.deepEqual(await musicLibrary(db,'u'),[]);
 assert.equal(objects.size,1);
 const first=[...objects.values()][0];
 MEDIA.put=put;
 const bytes=await originals[0].read();
 bytes[10]=1;
 assert.equal((await run()).state,'storage_pending');
 bytes[10]=0;
 first.customMetadata.user='other';
 assert.equal((await run()).state,'storage_pending');
 first.customMetadata.user='u';
 assert.equal((await run()).state,'succeeded');
 assert.equal((await run()).state,'succeeded');
 assert.equal([...objects.values()][0],first);
 assert.equal(objects.size,2);
 assert.equal(balance(),2);
 assert.deepEqual((await musicLibrary(db,'u'))[0].formats.map(x=>x.format),['mp3','wav']);
});
check('invalid original metadata, truncation and bad framing stay out of storage',async()=>{
 const {db}=setup(),{MEDIA,objects}=storage();
 const {jobId}=await startMusic(db,'u','invalid',1,brief,async()=>({id:'task'}));
 for(const f of fixtures()){
  for(const change of [{original:false},{size:1e9},{contentType:'text/html'},{size:f.size-1},
   {read:async()=>new Uint8Array(f.size)},{read:async()=>{throw Error('read')}}]){
   const result=await reconcileStoredMusic({DB:db,MEDIA},'u',jobId,async()=>({
    id:'task',status:'succeeded',originals:[{...f,...change}]}));
   assert.equal(result.state,'storage_pending');
  }
 }
 assert.equal(objects.size,0);
 assert.deepEqual(await musicLibrary(db,'u'),[]);
});

import {spawnSync} from 'node:child_process';
import {calibrationWave} from '../src/audio-probe.js';
import {trackFile} from '../src/track-file.js';
check('real WAV and MP3 survive private library storage and decode',async t=>{
 const wav=calibrationWave();
 const encode=spawnSync('ffmpeg',['-v','error','-i','pipe:0','-b:a','96k','-f','mp3','pipe:1'],{input:wav});
 if(encode.error?.code==='ENOENT')return t.skip('ffmpeg unavailable');
 assert.equal(encode.status,0);
 const {db,sql}=setup(),{MEDIA,objects}=storage(),files=new Map();
 const put=MEDIA.put;
 MEDIA.put=async(key,b,opts)=>{const result=await put(key,b,opts);if(result)files.set(key,b.slice());return result};
 MEDIA.get=async key=>({...objects.get(key),body:files.get(key)});
 const {jobId}=await startMusic(db,'u','real',1,brief,async()=>({id:'task'}));
 const originals=fixtures().map((item,i)=>{
   const bytes=i?wav:encode.stdout;
   return {...item,size:bytes.length,read:async()=>bytes};
 });
 const result=await reconcileStoredMusic({DB:db,MEDIA},'u',jobId,async()=>({id:'task',status:'succeeded',originals}));
 assert.equal(result.state,'succeeded');
 const DB={prepare:q=>({bind:(...args)=>({first:()=>sql.prepare(q).get(...args)})})};
 for(const f of originals){
   const response=await trackFile({DB,MEDIA},'u',jobId,f.format);
   const bytes=Buffer.from(await response.arrayBuffer());
   assert.deepEqual(bytes,Buffer.from(await f.read()));
   const decoded=spawnSync('ffmpeg',['-v','error','-i','pipe:0','-f','s16le','pipe:1'],{input:bytes});
   assert.equal(decoded.status,0);
   assert.ok(decoded.stdout.length>=32000&&decoded.stdout.some(n=>n!==0));
 }
});

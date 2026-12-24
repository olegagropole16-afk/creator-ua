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

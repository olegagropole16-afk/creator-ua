import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {reserveText,settleText} from "../src/text-credits.js";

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
check("reserve once and capture without a second debit",async()=>{
  const {db,balance}=setup();
  const r=await reserveText(db,"u","one",4);
  assert.equal(r.state,"reserved");
  assert.equal(balance(),1);
  assert.equal((await reserveText(db,"u","one",4)).state,"duplicate");
  assert.equal((await reserveText(db,"u","two",2)).state,"insufficient");
  assert.equal(await settleText(db,"other",r.jobId,"failed"),false);
  assert.equal(await settleText(db,"u",r.jobId,"succeeded"),true);
  assert.equal(await settleText(db,"u",r.jobId,"failed"),false);
  assert.equal(balance(),1);
});
for(const state of ["failed","cancelled"])check(state+" returns the hold exactly once",async()=>{
  const {db,balance}=setup();
  const r=await reserveText(db,"u","one",5);
  assert.equal(balance(),0);
  assert.equal(await settleText(db,"u",r.jobId,state),true);
  assert.equal(await settleText(db,"u",r.jobId,state),false);
  assert.equal(await settleText(db,"u",r.jobId,"succeeded"),false);
  assert.equal((await reserveText(db,"u","one",5)).state,"duplicate");
  assert.equal(balance(),5);
});
check("invalid prices and failed ledger inserts never leave a job",async()=>{
  const {db,sql,balance}=setup();
  for(const price of [0,-1,1.5,"1",Infinity])await assert.rejects(reserveText(db,"u","a",price));
  sql.exec("CREATE TRIGGER stop BEFORE INSERT ON credit_ledger BEGIN SELECT RAISE(ABORT,'blocked'); END;");
  await assert.rejects(reserveText(db,"u","b",2),/blocked/);
  assert.equal(sql.prepare("SELECT count(*) n FROM generation_jobs").get().n,0);
  assert.equal(balance(),5);
});
check("failed job update rolls back the refund",async()=>{
  const {db,sql,balance}=setup();
  const r=await reserveText(db,"u","one",2);
  sql.exec("CREATE TRIGGER stop BEFORE UPDATE ON generation_jobs BEGIN SELECT RAISE(ABORT,'blocked'); END;");
  await assert.rejects(settleText(db,"u",r.jobId,"failed"),/blocked/);
  assert.equal(balance(),3);
  sql.exec("DROP TRIGGER stop");
  assert.equal(await settleText(db,"u",r.jobId,"failed"),true);
  assert.equal(balance(),5);
});

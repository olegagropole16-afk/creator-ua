import {simulateInvoice,trialPlans} from "../src/billing-sandbox.js";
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

const order={userId:"u",invoiceId:"inv1",plan:"creator"};
const paid={id:"evt1",invoiceId:"inv1",amountMinor:999,currency:"USD",status:"paid"};
check("sandbox: pay once, fail and refund once, then succeed",async()=>{
  const {db,sql,balance}=setup();
  assert.equal(await simulateInvoice(db,order,paid),"credited");
  assert.equal(await simulateInvoice(db,order,paid),"duplicate");
  assert.equal(await simulateInvoice(db,order,{...paid,id:"evt2"}),"duplicate");
  assert.equal(await simulateInvoice(db,{...order,invoiceId:"inv2"},{...paid,invoiceId:"inv2"}),"duplicate");
  assert.equal(balance(),255);
  const first=await reserveText(db,"u","first",1);
  assert.equal(balance(),254);
  assert.equal(await settleText(db,"u",first.jobId,"failed"),true);
  assert.equal(await settleText(db,"u",first.jobId,"failed"),false);
  assert.equal(balance(),255);
  const second=await reserveText(db,"u","second",1);
  assert.equal(await settleText(db,"u",second.jobId,"succeeded"),true);
  assert.equal(balance(),254);
  assert.equal(sql.prepare("SELECT count(*) n FROM payment_events").get().n,1);
});
check("sandbox: reject mismatches or pending payments without writing",async()=>{
  const {db,balance,sql}=setup();
  for(const patch of [{status:"pending"},{amountMinor:1},{currency:"EUR"},{invoiceId:"inv2"}])
    await assert.rejects(simulateInvoice(db,order,{...paid,...patch}),TypeError);
  await assert.rejects(simulateInvoice(db,{...order,plan:"free"},paid),TypeError);
  assert.equal(sql.prepare("SELECT count(*) n FROM payment_events").get().n,0);
  assert.equal(balance(),5);
});
check("sandbox: a missing account rolls back receipt so delivery can retry",async()=>{
  const {db,sql}=setup();
  sql.exec("INSERT INTO users VALUES ('v','b',NULL,'now')");
  const other={...order,userId:"v"};
  await assert.rejects(simulateInvoice(db,other,paid),/credit account missing/);
  sql.exec("INSERT INTO credit_accounts VALUES ('v',0,'now')");
  assert.equal(await simulateInvoice(db,other,paid),"credited");
  assert.equal(sql.prepare("SELECT balance FROM credit_accounts WHERE user_id='v'").get().balance,250);
});
check("sandbox: distinct invoices add each plan once",async()=>{
  const {db,balance}=setup();
  for(const [plan,{usdCents}] of Object.entries(trialPlans)){
    await simulateInvoice(db,{...order,plan,invoiceId:plan},{...paid,id:plan,invoiceId:plan,amountMinor:usdCents});
  }
  assert.equal(balance(),2555);
});

import {processSandboxWebhook,sandboxWebhookLimits} from "../src/billing-webhook-sandbox.js";

const clock=1760000000;
async function webhookSetup() {
  const fixture=setup();
  // Server-only invoice record; the signed callback cannot choose its owner or plan.
  fixture.sql.exec(`CREATE TABLE sandbox_orders (invoice_id TEXT PRIMARY KEY,user_id TEXT NOT NULL,plan TEXT NOT NULL);
    INSERT INTO sandbox_orders VALUES ('inv1','u','creator');
    INSERT INTO users VALUES ('v','v-auth',NULL,'now');
    INSERT INTO credit_accounts VALUES ('v',0,'now');
    INSERT INTO sandbox_orders VALUES ('inv2','v','start');`);
  const signingKey=await crypto.subtle.generateKey(
    {name:"HMAC",hash:"SHA-256",length:256},false,["sign","verify"]);
  const lookupOrder=async invoiceId=>fixture.sql.prepare(
    "SELECT invoice_id invoiceId,user_id userId,plan FROM sandbox_orders WHERE invoice_id=?").get(invoiceId);
  const signed=async (event=paid,timestamp=String(clock),bytes=null,key=signingKey)=>{
    const rawBody=bytes??new TextEncoder().encode(JSON.stringify(event));
    const prefix=new TextEncoder().encode(timestamp+".");
    const message=new Uint8Array(prefix.length+rawBody.length);
    message.set(prefix);message.set(rawBody,prefix.length);
    const signature=Buffer.from(await crypto.subtle.sign("HMAC",key,message)).toString("hex");
    return {db:fixture.db,rawBody,timestamp,signature,signingKey,lookupOrder,nowSeconds:clock};
  };
  const count=()=>fixture.sql.prepare("SELECT count(*) n FROM payment_events").get().n;
  return {...fixture,signed,count,lookupOrder};
}

check("signed sandbox webhook credits server-side order once, never another account",async()=>{
  const {signed,balance,count,sql}=await webhookSetup();
  const first=await signed();
  assert.equal(await processSandboxWebhook(first),"credited");
  assert.equal(await processSandboxWebhook(first),"duplicate");
  assert.equal(await processSandboxWebhook(await signed({...paid,id:"evt2"})),"duplicate");
  assert.equal(await processSandboxWebhook(await signed({...paid,invoiceId:"inv2",amountMinor:499})),"duplicate");
  assert.equal(balance(),255);
  assert.equal(sql.prepare("SELECT balance FROM credit_accounts WHERE user_id='v'").get().balance,0);
  assert.equal(await processSandboxWebhook(await signed({...paid,id:"evt3",invoiceId:"inv2",amountMinor:499})),"credited");
  assert.equal(sql.prepare("SELECT balance FROM credit_accounts WHERE user_id='v'").get().balance,100);
  assert.equal(count(),2);
});

check("sandbox webhook rejects tampered body, tampered timestamp, wrong key and missing signature before order lookup",async()=>{
  const {signed,balance,count}=await webhookSetup();
  const first=await signed();
  const wrongKey=await crypto.subtle.generateKey({name:"HMAC",hash:"SHA-256",length:256},false,["sign","verify"]);
  const other=await signed(paid,String(clock),null,wrongKey);
  const changed=first.rawBody.slice();changed[changed.length-2]^=1;
  let lookups=0;
  for(const patch of [
    {rawBody:changed},{timestamp:String(clock+1)},{signature:other.signature},
    {signature:""},{signature:"a".repeat(63)},{signature:"z".repeat(64)}
  ])await assert.rejects(processSandboxWebhook({...first,...patch,lookupOrder:async()=>{lookups++;}}),TypeError);
  assert.equal(lookups,0);assert.equal(balance(),5);assert.equal(count(),0);
});

check("sandbox webhook rejects expired or future timestamps and oversized, malformed or invalid UTF-8 bodies",async()=>{
  const {signed,balance,count}=await webhookSetup();
  for(const timestamp of [String(clock-301),String(clock+301),"not-a-time","0"+clock]){
    await assert.rejects(processSandboxWebhook(await signed(paid,timestamp)),TypeError);
  }
  for(const raw of [
    new Uint8Array(),new Uint8Array(sandboxWebhookLimits.maxBytes+1),
    new Uint8Array([0xff]),new TextEncoder().encode("{bad")
  ]) await assert.rejects(processSandboxWebhook(await signed(paid,String(clock),raw)),TypeError);
  assert.equal(balance(),5);assert.equal(count(),0);
});

check("sandbox webhook rejects signed unknown orders, invalid amount, pending status, currency or caller-specified owner",async()=>{
  const {signed,balance,count}=await webhookSetup();
  for(const patch of [
    {invoiceId:"missing"},{amountMinor:1},{amountMinor:"999"},{amountMinor:999.5},
    {status:"pending"},{currency:"EUR"},{userId:"v"},{plan:"business"},{id:""},{id:null}
  ])await assert.rejects(processSandboxWebhook(await signed({...paid,...patch})),TypeError);
  const first=await signed();
  await assert.rejects(processSandboxWebhook({...first,lookupOrder:async()=>({...order,invoiceId:"inv2"})}),TypeError);
  assert.equal(balance(),5);assert.equal(count(),0);
});

check("sandbox webhook rolls back receipt on ledger failure and accepts later retry only once",async()=>{
  const {signed,balance,count,sql}=await webhookSetup();
  const first=await signed();
  sql.exec("CREATE TRIGGER reject_purchase BEFORE INSERT ON credit_ledger WHEN NEW.entry_type='purchase' BEGIN SELECT RAISE(ABORT,'purchase blocked'); END;");
  await assert.rejects(processSandboxWebhook(first),/purchase blocked/);
  assert.equal(balance(),5);assert.equal(count(),0);
  sql.exec("DROP TRIGGER reject_purchase");
  assert.equal(await processSandboxWebhook(first),"credited");
  assert.equal(await processSandboxWebhook(first),"duplicate");
  assert.equal(balance(),255);assert.equal(count(),1);
});

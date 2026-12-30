import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {importMonoPublicKey,verifyMonoWebhook,prepareMonoSettlement} from '../src/mono-payment-preflight.js';
const key=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
const pub=await importMonoPublicKey(Buffer.from(key.publicKey.export({type:'spki',format:'pem'})).toString('base64'));
const order={provider:'mono-test',invoiceId:'inv1',reference:'order1',userId:'ownerA',plan:'fixture',amountMinor:4200,credits:8,ccy:980};
const event={invoiceId:'inv1',reference:'order1',amount:4200,finalAmount:4200,ccy:980,status:'success',modifiedDate:'2026-12-30T12:00:00Z'};
const signed=e=>{const rawBody=Buffer.from(JSON.stringify(e));return {rawBody,signature:sign('sha256',rawBody,key.privateKey).toString('base64'),publicKey:pub,order,statusSnapshot:e}};
test('valid bank-shaped signature over exact bytes, mock settlement bound to trusted order',async()=>{
  const x=signed({...event,credits:9000,userId:'attacker'});
  const got=await prepareMonoSettlement(x);
  assert.deepEqual(got,{state:'verified_test_only',idempotencyKey:'mono-test:invoice:inv1',userId:'ownerA',plan:'fixture',credits:8,amountMinor:4200,ccy:980});
});
test('changed bytes, invalid signature and wrong public key rejected',async()=>{
  const x=signed(event);
  const other=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
  const otherPub=await importMonoPublicKey(Buffer.from(other.publicKey.export({type:'spki',format:'pem'})).toString('base64'));
  for(const v of [{...x,rawBody:Buffer.from(JSON.stringify({...event,amount:1}))},{...x,signature:'AAAA'},{...x,publicKey:otherPub}])
    await assert.rejects(prepareMonoSettlement(v));
});
test('foreign invoice, wrong reference, currency, amount rejected even when genuinely signed',async()=>{
  for(const patch of [{invoiceId:'inv2'},{reference:'order2'},{ccy:840},{amount:1}])
    await assert.rejects(prepareMonoSettlement(signed({...event,...patch})));
});
test('success requires full payment and authenticated matching current status; refund, hold and partial amount stay in review',async()=>{
  for(const patch of [{status:'hold'},{status:'processing'},{status:'reversed'},{finalAmount:1},{cancelList:[{status:'success'}]}]){
    assert.deepEqual(await prepareMonoSettlement(signed({...event,...patch})),{state:'review_required'});
    const x=signed(event);x.statusSnapshot={...event,...patch};
    assert.deepEqual(await prepareMonoSettlement(x),{state:'review_required'});
  }
});
test('missing, stale and mismatched bank status never authorize settlement',async()=>{
  for(const snapshot of [null,{...event,modifiedDate:'2026-12-29T12:00:00Z'},{...event,invoiceId:'inv2'},{...event,modifiedDate:'invalid'}])
    assert.deepEqual(await prepareMonoSettlement({...signed(event),statusSnapshot:snapshot}),{state:'review_required'});
});
test('repeated signed success uses identical key, cannot choose credit amount or use a live merchant',async()=>{
  const a=await prepareMonoSettlement(signed(event));
  const b=await prepareMonoSettlement(signed({...event,modifiedDate:'2026-12-30T12:01:00Z'}));
  assert.equal(a.idempotencyKey,b.idempotencyKey);
  await assert.rejects(prepareMonoSettlement({...signed(event),order:{...order,provider:'mono-live'}}));
});
test('oversized or malformed body fails before settlement',async()=>{
  const x=signed(event);await assert.rejects(verifyMonoWebhook(new Uint8Array(32769),x.signature,pub));
  const rawBody=Buffer.from('{');await assert.rejects(verifyMonoWebhook(rawBody,sign('sha256',rawBody,key.privateKey).toString('base64'),pub));
});

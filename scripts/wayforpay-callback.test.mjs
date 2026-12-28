import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {verifyCandidatePurchase,sandboxAcceptance} from './wayforpay-callback.mjs';
const secret='fictional-local-test-secret';
const merchantAccount='test_merchant';
const fixture={merchantAccount,orderReference:'order_1',amount:1547.36,currency:'UAH',authCode:'541963',cardPan:'41****8217',transactionStatus:'Approved',reasonCode:'1100',merchantSignature:'fbff31ec95a638c535590a08e69eebfc'};
const order={merchantAccount,orderReference:'order_1',amountMinor:154736,currency:'UAH'};
const call=(event=fixture,lookupOrder=async()=>order,override={})=>verifyCandidatePurchase({rawBody:JSON.stringify(event),merchantAccount,secret,lookupOrder,...override});
function sign(event) {
  const {merchantAccount,orderReference,amount,currency,authCode,cardPan,transactionStatus,reasonCode}=event;
  return {...event,merchantSignature:createHmac('md5',secret).update([merchantAccount,orderReference,amount,currency,authCode,cardPan,transactionStatus,reasonCode].join(';')).digest('hex')};
}
test('independent fixture verifies, returns only needed fields',async()=>{
  let key;
  assert.deepEqual(await call({...fixture,email:'ignored',recToken:'ignored',userId:'attacker'},async k=>{key=k;return order;}),{orderReference:'order_1',amountMinor:154736,currency:'UAH'});
  assert.equal(key,'order_1');
});
test('tampering and invalid signature never query the order',async()=>{
  for(const change of [{amount:1547.37},{transactionStatus:'Declined'},{merchantSignature:'0'.repeat(32)},{currency:'USD'}]) {
    await assert.rejects(call({...fixture,...change},async()=>assert.fail('must not query')),/Unverified/);
  }
});
test('validly signed but unmatched, failed, or non-approved event never qualifies',async()=>{
  for(const change of [{transactionStatus:'Declined'},{reasonCode:1101},{merchantAccount:'another'},{currency:'USD'},{amount:5.00},{orderReference:'other'}]) await assert.rejects(call(sign({...fixture,...change})),/Unverified/);
  await assert.rejects(call(fixture,async()=>null),/Unverified/);
});
test('reject malformed, oversized, and ambiguous values',async()=>{
  for(const bad of ['{', '[]', ' '.repeat(17000)]) await assert.rejects(call(fixture,async()=>assert.fail(),{rawBody:bad}),/Unverified/);
  await assert.rejects(call(sign({...fixture,amount:'1547.360'})),/Unverified/);
  await assert.rejects(call(sign({...fixture,authCode:'a;b'})),/Unverified/);
});
test('protocol acknowledgement fixture requires confirmed test ledger result',()=>{
  const args={orderReference:'order_1',secret,nowSeconds:1415379863};
  assert.deepEqual(sandboxAcceptance({...args,simulatedLedgerOutcome:'credited'}),{orderReference:'order_1',status:'accept',time:1415379863,signature:'e62e2350462ab810fd4955196d265229'});
  assert.equal(sandboxAcceptance({...args,simulatedLedgerOutcome:'duplicate'}).signature,'e62e2350462ab810fd4955196d265229');
  assert.throws(()=>sandboxAcceptance({...args,simulatedLedgerOutcome:'pending'}),/Unverified/);
});

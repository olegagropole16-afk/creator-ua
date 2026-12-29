import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateEconomics } from './credit-economics.mjs';
const base = () => ({overheadMonthlyCents: 1000, paidSalesMonthly: 100,
  feeFixedCents: 0, feeBps: 200, taxReserveBps: 500, disputesReserveBps: 300,
  targetMarginBps: 3000, plans: [{name:'Start',priceCents:499,credits:100},
    {name:'Business',priceCents:4999,credits:1500}], models:[{name:'Test',successCostMicros:100000,
    failedCostMicros:50000,failedAttemptsPerDelivery:1,variableCostMicros:10000}]});
test('uses the weakest package and rounds required credits up', () => {
  const r = evaluateEconomics(base());
  assert.equal(r.weakestPlan,'Business');
  assert.equal(r.allocatedOverheadMicros,100000);
  assert.equal(r.sharedCreditBudgetMicros,19929);
  assert.equal(r.models[0].loadedCostMicros,160000);
  assert.equal(r.models[0].minimumCredits,9);
  assert.equal(r.models[0].fitsAnyPackage,true);
});
test('unprofitable package blocks shared pricing', () => {
  const input=base(); input.overheadMonthlyCents=50000;
  const r=evaluateEconomics(input);
  assert.equal(r.status,'unviable'); assert.equal(r.models[0].minimumCredits,null);
  assert.equal(r.models[0].fitsAnyPackage,false);
});
test('charges more for failed paid attempts and variable costs', () => {
  const a=base(), b=base(); b.models[0].failedAttemptsPerDelivery=4;
  assert.ok(evaluateEconomics(b).models[0].minimumCredits > evaluateEconomics(a).models[0].minimumCredits);
});
test('recognizes when no single package covers a model', () => {
  const a=base(); a.models[0].successCostMicros=100000000;
  assert.equal(evaluateEconomics(a).models[0].fitsAnyPackage,false);
});
test('rejects missing, negative, fractional or impossible assumptions', () => {
  for (const patch of [{paidSalesMonthly:0},{feeBps:-1},{feeFixedCents:0.5},{targetMarginBps:9500},{feeBps:undefined}]) {
    assert.throws(()=>evaluateEconomics({...base(),...patch}));
  }
  const a=base(); a.models[0].successCostMicros=undefined;
  assert.throws(()=>evaluateEconomics(a));
});
test('rounds overhead and deductions up and budget per credit down', () => {
  const a=base(); a.overheadMonthlyCents=1; a.paidSalesMonthly=3;
  a.plans=[{name:'small',priceCents:1,credits:3}];
  const r=evaluateEconomics(a);
  assert.equal(r.allocatedOverheadMicros,3334);
  assert.equal(r.sharedCreditBudgetMicros,888);
});

test('supports fractional paid failures per delivered result, rounded upward', () => {
  const a=base(), m=a.models[0];
  delete m.failedAttemptsPerDelivery;
  m.failedAttemptsPer1000Deliveries=125;
  m.failedCostMicros=50001;
  assert.equal(evaluateEconomics(a).models[0].loadedCostMicros,116251);
});
test('rejects double counting or missing failed-attempt assumptions', () => {
  const a=base(); a.models[0].failedAttemptsPer1000Deliveries=100;
  assert.throws(()=>evaluateEconomics(a),/exactly one/);
  delete a.models[0].failedAttemptsPerDelivery;
  delete a.models[0].failedAttemptsPer1000Deliveries;
  assert.throws(()=>evaluateEconomics(a),/exactly one/);
  for(const v of [-1,0.5,null,undefined]){
    a.models[0].failedAttemptsPer1000Deliveries=v;
    assert.throws(()=>evaluateEconomics(a));
  }
});

test('launch scenario blocks low-sales months and prices all verified assumptions', async () => {
  const {readFileSync}=await import('node:fs');
  const a=JSON.parse(readFileSync(new URL('./credit-economics.launch-scenario.json',import.meta.url),'utf8'));
  const baseline=evaluateEconomics(a);
  assert.equal(baseline.sharedCreditBudgetMicros,19396);
  assert.deepEqual(baseline.models.map(m=>m.minimumCredits),[1,36,8]);
  const low=evaluateEconomics({...a,paidSalesMonthly:10});
  assert.equal(low.status,'unviable');
  assert.ok(low.models.every(m=>m.minimumCredits===null));
  const stress=evaluateEconomics({...a,paidSalesMonthly:20,models:a.models.map(m=>({...m,failedAttemptsPer1000Deliveries:250}))});
  assert.deepEqual(stress.models.map(m=>m.minimumCredits),[2,59,12]);
});

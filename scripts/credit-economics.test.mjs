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

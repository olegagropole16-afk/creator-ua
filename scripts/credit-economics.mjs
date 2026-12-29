// Offline planning tool only. Does not import Worker code or call any provider.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const MICRO_PER_CENT = 10_000n;
const BPS = 10_000n;
const MAX = BigInt(Number.MAX_SAFE_INTEGER);
function int(value, name, min = 0) {
  if (!Number.isSafeInteger(value) || value < min) throw new TypeError(`Invalid ${name}`);
  return BigInt(value);
}
const ceilDiv = (n, d) => (n + d - 1n) / d;
function asNumber(n, name) {
  if (n > MAX || n < -MAX) throw new RangeError(`${name} exceeds safe integer range`);
  return Number(n);
}
function name(value) {
  if (typeof value !== 'string' || !value.trim()) throw new TypeError('A nonempty name is required');
  return value;
}

/** All money is USD; inputs are integer cents or integer millionths of a dollar.
 * Overhead is allocated over forecast paid package sales, not users or credits.
 * Margin target is a percentage of gross package revenue. All credits are
 * assumed redeemed; taxes and fees are explicit assumptions, not tax advice.
 */
export function evaluateEconomics(input) {
  const { overheadMonthlyCents, paidSalesMonthly, feeFixedCents,
    feeBps, taxReserveBps, disputesReserveBps, targetMarginBps, plans, models } = input;
  const paidSales = int(paidSalesMonthly, 'paidSalesMonthly', 1);
  const overhead = ceilDiv(int(overheadMonthlyCents, 'overheadMonthlyCents') * MICRO_PER_CENT, paidSales);
  const fixedFee = int(feeFixedCents, 'feeFixedCents') * MICRO_PER_CENT;
  const rates = [feeBps, taxReserveBps, disputesReserveBps, targetMarginBps].map((v, i) => int(v, `rate ${i}`));
  if (rates.some(r => r > BPS) || rates.reduce((a,b) => a+b, 0n) >= BPS) throw new RangeError('Combined deductions must be below 100%');
  if (!Array.isArray(plans) || !plans.length || !Array.isArray(models) || !models.length) throw new TypeError('Plans and models are required');
  const budgets = plans.map(plan => {
    const gross = int(plan.priceCents, 'priceCents', 1) * MICRO_PER_CENT;
    const credits = int(plan.credits, 'credits', 1);
    // Round every deduction upward; margin is reserved in addition to expenses.
    const [fee, taxReserve, disputesReserve, requiredMargin] = rates.map(r => ceilDiv(gross * r, BPS));
    const capacity = gross - fee - taxReserve - disputesReserve - requiredMargin - fixedFee - overhead;
    const perCredit = capacity > 0n ? capacity / credits : 0n;
    return { name: name(plan.name), credits: plan.credits, generationBudgetMicros: asNumber(capacity, 'capacity'), perCreditMicros: asNumber(perCredit, 'per credit') };
  });
  // Shared credits can be purchased in ANY plan. The weakest package governs.
  const weakest = budgets.reduce((a, b) => a.perCreditMicros <= b.perCreditMicros ? a : b);
  const perCredit = BigInt(weakest.perCreditMicros);
  const quotes = models.map(model => {
    const success = int(model.successCostMicros, 'successCostMicros');
    const fail = int(model.failedCostMicros, 'failedCostMicros');
    // One failed-attempt assumption is required. Per-1000 deliveries supports
    // conservative fractions without floating point (100 means 10 failures
    // per 100 delivered results, not 10 percent of all attempted requests).
    const whole = Object.hasOwn(model, 'failedAttemptsPerDelivery');
    const scaled = Object.hasOwn(model, 'failedAttemptsPer1000Deliveries');
    if (whole === scaled) throw new TypeError('Supply exactly one failed-attempt assumption');
    const failedBudget = whole
      ? fail * int(model.failedAttemptsPerDelivery, 'failedAttemptsPerDelivery')
      : ceilDiv(fail * int(model.failedAttemptsPer1000Deliveries, 'failedAttemptsPer1000Deliveries'), 1000n);
    const other = int(model.variableCostMicros, 'variableCostMicros');
    const total = success + failedBudget + other;
    // A zero-cost mode still uses at least one paid credit in this simulation.
    const required = perCredit > 0n ? (total === 0n ? 1n : ceilDiv(total, perCredit)) : null;
    return { name: name(model.name), loadedCostMicros: asNumber(total, 'loaded cost'), minimumCredits: required === null ? null : asNumber(required, 'credits'), fitsAnyPackage: required !== null && budgets.some(plan => BigInt(plan.credits) >= required) };
  });
  return { status: perCredit > 0n ? 'scenario_only' : 'unviable', allocatedOverheadMicros: asNumber(overhead, 'overhead'), weakestPlan: weakest.name, sharedCreditBudgetMicros: weakest.perCreditMicros, plans: budgets, models: quotes };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.length !== 3) {
    console.error('Usage: node scripts/credit-economics.mjs PATH_TO_SCENARIO.json');
    process.exitCode = 1;
  } else {
    try { console.log(JSON.stringify(evaluateEconomics(JSON.parse(readFileSync(process.argv[2], 'utf8'))), null, 2)); }
    catch (error) { console.error(error.message); process.exitCode = 1; }
  }
}

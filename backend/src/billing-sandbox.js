// Test environment only. No HTTP handler, credentials, card operations or live plans.
// A future adapter must verify signatures and bind orders to authenticated users
// using server-side records. Never forward a client payload to this module.
export const trialPlans = Object.freeze({
  start: Object.freeze({usdCents:499, credits:100}),
  creator: Object.freeze({usdCents:999, credits:250}),
  pro: Object.freeze({usdCents:2499, credits:700}),
  business: Object.freeze({usdCents:4999, credits:1500})
});

export async function simulateInvoice(db, order, event) {
  const plan = Object.hasOwn(trialPlans,order.plan) && trialPlans[order.plan];
  const validId = value => typeof value === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(value);
  if (!plan || typeof order.plan !== "string" ||
      ![order.userId,order.invoiceId,event.id].every(validId) ||
      event.invoiceId !== order.invoiceId || event.currency !== "USD" ||
      event.amountMinor !== plan.usdCents || event.status !== "paid") {
    throw new TypeError("Unconfirmed test invoice");
  }
  const key = "sandbox:invoice:" + order.invoiceId;
  const id = crypto.randomUUID();
  // The event ID deduplicates delivery, the invoice ID deduplicates payment.
  // Keep both inserts in the same D1 transaction.
  const [receipt,credit] = await db.batch([
    db.prepare(`INSERT INTO payment_events
      (id,payment_provider,provider_event_id,user_id,event_type,amount_minor,currency,status,processed_at,created_at)
      SELECT ?,'sandbox',?,?,'invoice.paid',?,'USD','credited',datetime('now'),datetime('now')
      WHERE NOT EXISTS (SELECT 1 FROM credit_ledger WHERE idempotency_key=?)
      ON CONFLICT(payment_provider,provider_event_id) DO NOTHING`)
      .bind(id,event.id,order.userId,plan.usdCents,key),
    db.prepare(`INSERT INTO credit_ledger
      (id,user_id,amount,entry_type,idempotency_key,reference_id,description,created_at)
      SELECT ?,user_id,?,'purchase',?,?,?,datetime('now') FROM payment_events WHERE id=?`)
      .bind(crypto.randomUUID(),plan.credits,key,order.invoiceId,"Sandbox " + order.plan,id)
  ]);
  return receipt.meta.changes === 1 && credit.meta.changes === 1 ? "credited" : "duplicate";
}

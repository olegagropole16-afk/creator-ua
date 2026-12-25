// INTERNAL SANDBOX ONLY. Not the protocol of any real payment provider.
// Nothing imports this module from the Worker; do not expose it as an HTTP route.
// A production integration needs its provider's official signature verification,
// merchant/account checks, durable order records and a reconciliation procedure.
import {simulateInvoice} from "./billing-sandbox.js";

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", {fatal:true});
const validId = value => typeof value === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(value);
const eventFields = ["id","invoiceId","amountMinor","currency","status"];
export const sandboxWebhookLimits = Object.freeze({maxBytes:16384,clockSkewSeconds:300});

function reject() {
  return new TypeError("Unconfirmed sandbox webhook");
}

// The sender signs the exact bytes, including the timestamp prefix.
// The secret is a server-side Web Crypto HMAC SHA-256 key, never a client value.
// lookupOrder must read a trusted server record, not fields sent by the browser.
// nowSeconds is injectable only for deterministic tests; use the server clock.
export async function processSandboxWebhook({
  db,rawBody,timestamp,signature,signingKey,lookupOrder,
  nowSeconds=Math.floor(Date.now()/1000)
}) {
  if (!(rawBody instanceof Uint8Array) ||
      rawBody.length===0 || rawBody.length>sandboxWebhookLimits.maxBytes ||
      typeof timestamp!=="string" || !/^(0|[1-9][0-9]{0,11})$/.test(timestamp) ||
      !Number.isSafeInteger(nowSeconds) ||
      Math.abs(nowSeconds-Number(timestamp))>sandboxWebhookLimits.clockSkewSeconds ||
      typeof signature!=="string" || !/^[a-f0-9]{64}$/.test(signature) ||
      signingKey?.algorithm?.name!=="HMAC" ||
      signingKey.algorithm.hash?.name!=="SHA-256" ||
      signingKey.algorithm.length<256 ||
      !signingKey.usages.includes("verify") ||
      typeof lookupOrder!=="function") throw reject();

  // Copy once; the exact verified payload is also the payload we parse.
  const prefix=encoder.encode(timestamp+".");
  const message=new Uint8Array(prefix.length+rawBody.length);
  message.set(prefix);
  message.set(rawBody,prefix.length);
  const mac=Uint8Array.from(signature.match(/../g),value=>parseInt(value,16));
  if (!await crypto.subtle.verify("HMAC",signingKey,mac,message)) throw reject();

  let event;
  try {event=JSON.parse(decoder.decode(message.subarray(prefix.length)));}
  catch {throw reject();}
  if (!event || typeof event!=="object" || Array.isArray(event) ||
      Object.keys(event).length!==eventFields.length ||
      !eventFields.every(field=>Object.hasOwn(event,field)) ||
      !validId(event.id) || !validId(event.invoiceId) ||
      !Number.isSafeInteger(event.amountMinor) || event.amountMinor<1 ||
      event.currency!=="USD" || event.status!=="paid") throw reject();

  const order=await lookupOrder(event.invoiceId);
  if (!order || order.invoiceId!==event.invoiceId) throw reject();
  // simulateInvoice validates amount, plan and owner from the server record
  // and commits the receipt + credit ledger in one transaction.
  return simulateInvoice(db,order,event);
}

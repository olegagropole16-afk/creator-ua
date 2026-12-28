// OFFLINE PROTOCOL CHECK ONLY. Do not expose as a route or credit a real account.
// Node crypto is used here deliberately. Cloudflare support, durable merchant
// order lookup, status reconciliation/refunds and sandbox validation remain gates.
import {createHmac,timingSafeEqual} from 'node:crypto';
const signedFields = ['merchantAccount','orderReference','amount','currency','authCode','cardPan','transactionStatus','reasonCode'];
const MAX_BODY_BYTES = 16384;
const reject = () => new TypeError('Unverified payment callback');
const identifier = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(value);
function signedValue(value) {
  if (typeof value !== 'string' && (typeof value !== 'number' || !Number.isFinite(value))) throw reject();
  const s=String(value);
  if(s.length>200 || /[;\u0000-\u001f\u007f]/.test(s)) throw reject();
  return s;
}
function amountMinor(value) {
  const s = signedValue(value);
  if(!/^(?:0|[1-9]\d{0,8})(?:\.\d{1,2})?$/.test(s)) throw reject();
  const [whole,dec=''] = s.split('.');
  const n=Number(whole)*100+Number(dec.padEnd(2,'0'));
  if(n<=0 || !Number.isSafeInteger(n)) throw reject();
  return n;
}
function mac(secret, fields) {
  if(typeof secret !== 'string' || !secret.length) throw reject();
  return createHmac('md5',secret).update(fields.join(';'),'utf8').digest();
}
/** Accept only a verified Approved purchase for an exact server-owned order.
 * The callback is untrusted, including its unsigned fields. Return no personal
 * details, masked card values, recurring payment tokens or arbitrary fields.
 * An approved replay must still be deduplicated in the durable ledger.
 */
export async function verifyCandidatePurchase({rawBody,merchantAccount,secret,lookupOrder}) {
  if(typeof rawBody!=='string' || Buffer.byteLength(rawBody,'utf8')>MAX_BODY_BYTES || !identifier(merchantAccount) || typeof lookupOrder!=='function') throw reject();
  let event;
  try { event=JSON.parse(rawBody); } catch { throw reject(); }
  if(!event || typeof event!=='object'||Array.isArray(event) || !signedFields.every(k=>Object.hasOwn(event,k)) || typeof event.merchantSignature!=='string' || !/^[a-fA-F0-9]{32}$/.test(event.merchantSignature)) throw reject();
  const fields=signedFields.map(k=>signedValue(event[k]));
  if(!timingSafeEqual(mac(secret,fields),Buffer.from(event.merchantSignature,'hex'))) throw reject();
  if(event.merchantAccount!==merchantAccount || !identifier(event.orderReference) || event.transactionStatus!=='Approved' || String(event.reasonCode)!=='1100' || !['UAH','USD','EUR'].includes(event.currency)) throw reject();
  const paidMinor=amountMinor(event.amount);
  // Only use trusted lookup for owner, price and plan, never any extra JSON fields.
  const order=await lookupOrder(event.orderReference);
  if(!order || order.orderReference!==event.orderReference || order.merchantAccount!==merchantAccount || order.amountMinor!==paidMinor || order.currency!==event.currency) throw reject();
  return {orderReference:event.orderReference, amountMinor:paidMinor, currency:event.currency};
}
// Build a protocol fixture only after a simulated durable accept. A live handler
// must confirm an actual transaction commit or verified prior receipt first.
export function sandboxAcceptance({orderReference,secret,nowSeconds,simulatedLedgerOutcome}) {
  if(!identifier(orderReference) || !Number.isSafeInteger(nowSeconds) || nowSeconds<1 || !['credited','duplicate'].includes(simulatedLedgerOutcome)) throw reject();
  return {orderReference,status:'accept',time:nowSeconds,signature:mac(secret,[orderReference,'accept',String(nowSeconds)]).toString('hex')};
}

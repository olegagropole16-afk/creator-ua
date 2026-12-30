// INTERNAL OFFLINE PREFLIGHT. Not a Worker route, not a payment or credit writer.
// Protocol: https://api.monobank.ua/docs/acquiring.html
// A future caller must load the trusted order from its own database, fetch the
// current invoice status using the merchant's server-side token, and settle atomically.
const reject=()=>new TypeError('Unconfirmed mono invoice');
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(x);
const positive=x=>Number.isSafeInteger(x)&&x>0;
const decoder=new TextDecoder('utf-8',{fatal:true});
function b64(value,max){
  if(typeof value!=='string'||value.length>max||!value.length||value.length%4||
     !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value))throw reject();
  try{return Uint8Array.from(atob(value),c=>c.charCodeAt(0));}catch{throw reject();}
}
// Mono sends ASN.1 DER ECDSA signatures. Web Crypto takes fixed-width r || s.
export function monoDerToRaw(signature){
  const bytes=b64(signature,104);
  if(bytes.length<8||bytes.length>72||bytes[0]!==0x30||bytes[1]!==bytes.length-2)throw reject();
  let i=2;const raw=new Uint8Array(64);
  for(const offset of [0,32]){
    if(bytes[i++]!==2)throw reject();
    const n=bytes[i++];
    if(!n||n>33||i+n>bytes.length)throw reject();
    let part=bytes.subarray(i,i+n);i+=n;
    if(part[0]&0x80)throw reject();
    if(part[0]===0){
      if(part.length<2||!(part[1]&0x80))throw reject();
      part=part.subarray(1);
    }
    if(part.length>32||part.every(v=>v===0))throw reject();
    raw.set(part,offset+32-part.length);
  }
  if(i!==bytes.length)throw reject();
  return raw;
}
export async function importMonoPublicKey(merchantKeyB64){
  // Merchant pubkey endpoint wraps an SPKI PEM in base64. Only trusted server
  // configuration may supply this key; never take a key from a webhook.
  let pem;
  try{pem=decoder.decode(b64(merchantKeyB64,2048));}catch{throw reject();}
  const m=pem.trim().match(/^-----BEGIN PUBLIC KEY-----\r?\n([A-Za-z0-9+/=\r\n]+)\r?\n-----END PUBLIC KEY-----$/);
  if(!m)throw reject();
  return crypto.subtle.importKey('spki',b64(m[1].replace(/[\r\n]/g,''),512),
    {name:'ECDSA',namedCurve:'P-256'},false,['verify']);
}
export async function verifyMonoWebhook(rawBody,signature,publicKey){
  if(!(rawBody instanceof Uint8Array)||!rawBody.length||rawBody.length>32768||
     publicKey?.type!=='public'||publicKey.algorithm?.name!=='ECDSA'||
     publicKey.algorithm.namedCurve!=='P-256'||!publicKey.usages.includes('verify'))throw reject();
  const bytes=rawBody.slice();
  if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},publicKey,monoDerToRaw(signature),bytes))throw reject();
  let event;try{event=JSON.parse(decoder.decode(bytes));}catch{throw reject();}
  if(!event||typeof event!=='object'||Array.isArray(event)||!id(event.invoiceId)||
    !id(event.reference)||!positive(event.amount)||!Number.isSafeInteger(event.ccy)||
    typeof event.status!=='string'||typeof event.modifiedDate!=='string'||
    !Number.isFinite(Date.parse(event.modifiedDate)))throw reject();
  return event;
}
function match(event,order){
  return event?.invoiceId===order.invoiceId&&event.reference===order.reference&&
    event.amount===order.amountMinor&&event.ccy===order.ccy;
}
function paid(event,order){
  return match(event,order)&&event.status==='success'&&event.finalAmount===order.amountMinor&&
    (!Object.hasOwn(event,'cancelList')||(Array.isArray(event.cancelList)&&event.cancelList.length===0));
}
// The status snapshot must come from an authenticated server-side invoice GET,
// not from the client. No provider call is made here; the tests use fixtures.
export async function prepareMonoSettlement({rawBody,signature,publicKey,order,statusSnapshot}){
  if(!order||![order.invoiceId,order.reference,order.userId,order.plan].every(id)||
     !positive(order.amountMinor)||!positive(order.credits)||order.ccy!==980||order.provider!=='mono-test')throw reject();
  const event=await verifyMonoWebhook(rawBody,signature,publicKey);
  if(!match(event,order))throw reject();
  if(event.status!=='success')return {state:'review_required'};
  if(!paid(event,order)||!paid(statusSnapshot,order)||
      typeof statusSnapshot.modifiedDate!=='string'||!Number.isFinite(Date.parse(statusSnapshot.modifiedDate))||
      Date.parse(statusSnapshot.modifiedDate)<Date.parse(event.modifiedDate))return {state:'review_required'};
  // Stable invoice idempotency key: downstream must use one atomic ledger
  // transaction and separately handle confirmed refunds/chargebacks.
  return {state:'verified_test_only',idempotencyKey:'mono-test:invoice:'+order.invoiceId,
    userId:order.userId,plan:order.plan,credits:order.credits,amountMinor:order.amountMinor,ccy:980};
}

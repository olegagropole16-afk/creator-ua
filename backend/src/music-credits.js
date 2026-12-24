// Internal only. userId comes from the verified session and cost from a server price list.
// Inactive music ledger foundation: no Worker import, public route, price or provider call. The existing ledger trigger maintains the balance.
export async function reserveMusic(db, userId, requestId, cost) {
  if (typeof userId !== "string" || !userId ||
      typeof requestId !== "string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(requestId) ||
      !Number.isSafeInteger(cost) || cost < 1) throw new TypeError("Invalid reservation");

  const jobId = crypto.randomUUID();
  const key = "music-charge:" + JSON.stringify([userId,requestId]);
  const [created,,lookup] = await db.batch([
    db.prepare(`INSERT INTO generation_jobs
      (id,user_id,modality,status,provider,model,reserved_credits,idempotency_key,created_at,updated_at)
      SELECT ?,user_id,'music','processing','mureka','mureka-9.6',?,?,datetime('now'),datetime('now')
      FROM credit_accounts WHERE user_id=? AND balance>=?
      ON CONFLICT(idempotency_key) DO NOTHING`).bind(jobId,cost,key,userId,cost),
    db.prepare(`INSERT INTO credit_ledger
      (id,user_id,amount,entry_type,idempotency_key,reference_id,description,created_at)
      SELECT ?,user_id,-reserved_credits,'reservation','hold:'||id,id,'Резерв за генерацію музики',datetime('now')
      FROM generation_jobs WHERE id=? AND user_id=?`).bind(crypto.randomUUID(),jobId,userId),
    db.prepare("SELECT id,status FROM generation_jobs WHERE user_id=? AND idempotency_key=?").bind(userId,key)
  ]);
  // Only the caller receiving 'reserved' may start a new provider request.
  if (created.meta.changes === 1) return {state:"reserved",jobId};
  const prior=lookup.results[0];
  return prior ? {state:"duplicate",jobId:prior.id,status:prior.status} : {state:"insufficient"};
}

const active = `id=? AND user_id=? AND status='processing' AND modality='music'
  AND reserved_credits>0 AND charged_credits=0 AND idempotency_key GLOB 'music-charge:*'
  AND EXISTS (SELECT 1 FROM credit_ledger l WHERE l.reference_id=generation_jobs.id
    AND l.user_id=generation_jobs.user_id AND l.entry_type='reservation'
    AND l.amount=-generation_jobs.reserved_credits AND l.idempotency_key='hold:'||generation_jobs.id)`;

// The reservation already reduced available funds. Success must never debit again.
// Call only on a confirmed terminal outcome, never on a client timeout alone.
// The caller must check provider success and verified private R2 storage first;
// use the deterministic asset ID equal to the job ID.
export async function settleMusic(db,userId,jobId,outcome,assetId=null) {
  if (!["succeeded","failed","cancelled"].includes(outcome)) throw new TypeError("Invalid outcome");
  if(outcome==="succeeded"&&(typeof assetId!=="string"||!assetId||assetId!==jobId))throw new TypeError("Verified asset required");
  const statements=[];
  if(outcome!=="succeeded") {
    statements.push(db.prepare(`INSERT INTO credit_ledger
      (id,user_id,amount,entry_type,idempotency_key,reference_id,description,created_at)
      SELECT ?,user_id,reserved_credits,'refund','refund:'||id,id,'Повернення за генерацію музики',datetime('now')
      FROM generation_jobs WHERE ${active}`).bind(crypto.randomUUID(),jobId,userId));
  }
  statements.push(db.prepare(`UPDATE generation_jobs SET status=?,
    charged_credits=CASE WHEN ?='succeeded' THEN reserved_credits ELSE 0 END,
    reserved_credits=0,result_asset_id=CASE WHEN ?='succeeded' THEN ? ELSE NULL END,updated_at=datetime('now') WHERE ${active}
      AND (?<>'succeeded' OR EXISTS(SELECT 1 FROM assets a WHERE a.id=? AND a.user_id=generation_jobs.user_id AND a.media_type LIKE 'audio/%' AND a.byte_size>0))`).bind(outcome,outcome,outcome,assetId,jobId,userId,outcome,assetId));
  const result=await db.batch(statements);
  return result.at(-1).meta.changes===1;
}

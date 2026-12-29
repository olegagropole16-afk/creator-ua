import {aceOwner,acePilotProfile,aceRequestBody,startAcePilot,checkAcePilot} from "./ace-music-pilot.js";
import {runAudioCheck} from "./audio-probe.js";
import {musicLibrary} from "./music-jobs.js";
import {trackFile} from "./track-file.js";
import {ownerWorksAllowed,savedWorks} from "./saved-works.js";
import {mediaOwner,mediaProfile,mediaProbe} from "./media-probe.js";
import {videoOwner,videoProfile,startPilot,checkPilot,readPilotVideo,videoRequestBody} from "./video-pilot.js";
import {generateText, textInput, PreviewFailure} from "./text-provider.js";

import {imageInput,createImage,imageModel,ImageFailure} from "./image-provider.js";

// One explicit permission retry across this deployment. Never recycle the original job.
const retryMode="retry-403-once";
const retryKey="private-image-retry-403-v1";
const retryEligible=`EXISTS (SELECT 1 FROM generation_jobs
  WHERE user_id=? AND modality='image' AND provider='openai'
    AND idempotency_key=? AND status='failed' AND error_code='permission')`;
const retryBindings=uid=>[uid,"private-image-v1:generate:"+uid];

function imageEnabled(env,action){
  if(env.OWNER_IMAGE_TEST===retryMode)return action==="generate";
  return env.OWNER_IMAGE_TEST==="both-once"||(env.OWNER_IMAGE_TEST==="generate-once"&&action==="generate");
}
async function imagePilotStatus(env,uid){
  if(env.OWNER_IMAGE_TEST===retryMode){
    const row=await env.DB.prepare(`SELECT COALESCE(
      (SELECT CASE WHEN user_id=? THEN status ELSE 'disabled' END FROM generation_jobs WHERE idempotency_key=?),
      CASE WHEN ${retryEligible} THEN 'ready' ELSE 'disabled' END) AS state`)
      .bind(uid,retryKey,...retryBindings(uid)).first();
    return {generate:row?.state||"disabled",edit:"disabled"};
  }
  const rows=await env.DB.prepare("SELECT idempotency_key,status FROM generation_jobs WHERE user_id=? AND modality='image' AND idempotency_key GLOB 'private-image-v1:*'").bind(uid).all();
  return Object.fromEntries(["generate","edit"].map(action=>{
    const prior=rows.results.find(row=>row.idempotency_key==="private-image-v1:"+action+":"+uid);
    return [action,prior?.status||(imageEnabled(env,action)?"ready":"disabled")];
  }));
}
async function imagePilot(request,env,origin){
  const reply=(status,state,data)=>json({state,...data},status,origin);
  if(!imageEnabled(env,"generate"))return reply(403,"disabled");
  const auth=await requireUser(request,env);
  if(auth.error)return reply(auth.status,"auth");
  if(!await canPreview(env,auth.user))return reply(403,"disabled");
  if(!request.headers.get("content-type")?.startsWith("application/json"))return reply(415,"invalid");
  let input;
  try{
    const length=Number(request.headers.get("content-length")||0);
    if(length>1010000)return reply(413,"invalid");
    const raw=await request.text();
    if(raw.length>1010000)return reply(413,"invalid");
    input=imageInput(JSON.parse(raw));
  }catch{return reply(400,"invalid");}
  if(!imageEnabled(env,input.action))return reply(403,"disabled");
  const id=crypto.randomUUID(),uid=auth.user.id;
  // Check the original failure and claim the unique slot in the same D1 statement.
  const claim=env.OWNER_IMAGE_TEST===retryMode
    ? await env.DB.prepare(`INSERT INTO generation_jobs
      (id,user_id,modality,status,provider,model,idempotency_key,created_at,updated_at)
      SELECT ?,?,'image','processing','openai',?,?,datetime('now'),datetime('now')
      WHERE ${retryEligible} ON CONFLICT(idempotency_key) DO NOTHING`)
      .bind(id,uid,imageModel,retryKey,...retryBindings(uid)).run()
    : await env.DB.prepare(`INSERT INTO generation_jobs
    (id,user_id,modality,status,provider,model,idempotency_key,created_at,updated_at)
    VALUES (?,?,'image','processing','openai',?,?,datetime('now'),datetime('now'))
    ON CONFLICT(idempotency_key) DO NOTHING`).bind(id,uid,imageModel,"private-image-v1:"+input.action+":"+uid).run();
  if(claim.meta.changes!==1)return reply(409,"duplicate");
  let image;
  try{image=await createImage(env,input);}
  catch(error){
    if(!(error instanceof ImageFailure))return reply(202,"pending");
    await env.DB.prepare("UPDATE generation_jobs SET status='failed',error_code=?,updated_at=datetime('now') WHERE id=? AND user_id=?").bind(error.message,id,uid).run();
    return reply(502,"failed",{code:error.message});
  }
  await env.DB.prepare("UPDATE generation_jobs SET status='succeeded',updated_at=datetime('now') WHERE id=? AND user_id=?").bind(id,uid).run();
  return reply(200,"succeeded",{image});
}

import {reserveText,settleText} from "./text-credits.js";

// Private one-shot pilot. Client input cannot set the user, price or number of calls.
const pilotKey="owner-credit-v1";
async function creditedPilot(request,env,origin){
  const reply=(status,state,text)=>json({state,text},status,origin);
  if(env.OWNER_CREDIT_TEST!=="one-shot-v1")return reply(403,"disabled");
  const auth=await requireUser(request,env);
  if(auth.error)return reply(auth.status,"auth");
  if(!await canPreview(env,auth.user))return reply(403,"disabled");
  const size=Number(request.headers.get("content-length"));
  if(!request.headers.get("content-type")?.startsWith("application/json")||!size||size>8000)return reply(400,"invalid");
  const uid=auth.user.id;
  let body,input;
  try{body=await request.json();}catch{return reply(400,"invalid");}
  if(body?.action==="grant"){
      const result=await env.DB.prepare(`INSERT INTO credit_ledger
        (id,user_id,amount,entry_type,idempotency_key,description,created_at)
        VALUES (?,?,1,'grant',?,'Приватний тест AI',datetime('now'))
        ON CONFLICT(idempotency_key) DO NOTHING`).bind(crypto.randomUUID(),uid,pilotKey+":"+uid).run();
      return reply(200,result.meta.changes===1?"granted":"already_granted");
    }
  try{
    if(body.action!=="generate"||body.confirmApiCost!==true||typeof body.language!=="string"||
       body.prompt.length>1000)return reply(400,"invalid");
    input=textInput({prompt:body.prompt,language:body.language});
  }catch{return reply(400,"invalid");}
  const grant=await env.DB.prepare("SELECT id FROM credit_ledger WHERE user_id=? AND idempotency_key=?").bind(uid,pilotKey+":"+uid).first();
  if(!grant)return reply(409,"grant_required");
  const hold=await reserveText(env.DB,uid,pilotKey,1);
  if(hold.state!=="reserved")return reply(409,hold.state);
  let output;
  try{output=await generateText(env,input);}
  catch(error){
    // Transport failures have unknown outcomes. Leave the hold for reconciliation.
    if(!(error instanceof PreviewFailure)||error.message==="provider_failure")return reply(202,"pending");
  }
  const ok=!!output?.text&&!output.partial;
  if(!await settleText(env.DB,uid,hold.jobId,ok?"succeeded":"failed"))return reply(202,"pending");
  return ok?reply(200,"succeeded",output.text):reply(502,"refunded");
}

async function canPreview(env,user) {
  if (!user.id || !env.OPENAI_API_KEY || !env.OPENAI_TEXT_MODEL || !env.TEXT_PREVIEW_ID_HASH) return false;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(user.id));
  const hex = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,"0")).join("");
  return hex === env.TEXT_PREVIEW_ID_HASH;
}

// Replace each failed original slot once. Retry failures never earn more slots.
const limitSQL = `(3 + count(CASE WHEN status='failed' AND idempotency_key IN
  ('private-text:0','private-text:1','private-text:2') THEN 1 END))`;
async function attemptsLeft(env) {
  const row = await env.DB.prepare(`SELECT ${limitSQL} - count(*) AS remaining FROM generation_jobs WHERE idempotency_key GLOB ?`).bind("private-text:*").first();
  return Math.max(0, row.remaining);
}

async function photoLeft(env) {
  const row=await env.DB.prepare("SELECT count(*) AS used FROM generation_jobs WHERE idempotency_key=?").bind("private-photo:0").first();
  return row.used ? 0 : 1;
}

// One separate manual photo request, with explicit consent, for the same owner.
// One private pilot, three original attempts and at most three manual retries.
// Claim before calling the provider. No prompt, output or token is logged.
async function preview(request,env,origin) {
  const fail = status => json({error:"Text preview unavailable"},status,origin);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return fail(415);
  const size = Number(request.headers.get("content-length"));
  if (!size || size > 1050000) return fail(413);
  const auth = await requireUser(request,env);
  if (auth.error) return fail(auth.status);
  if (!(await canPreview(env,auth.user))) return fail(403);
  let input;
  try {
    const {prompt,language,mode="text",tone="creative",photo,photoConsent} = await request.json();
    if (typeof language !== "string" || typeof mode !== "string" || typeof tone !== "string") return fail(400);
    if(photo!==undefined && photoConsent!==true)return fail(400);
    input = textInput({prompt,language,mode,tone,photo});
  } catch { return fail(400); }
  const id = crypto.randomUUID();
  const extra=input.photo ? {photoRemaining:0} : {};
  const claim = input.photo ? await env.DB.prepare(`
    INSERT INTO generation_jobs (id,user_id,modality,status,provider,model,idempotency_key,created_at,updated_at)
    VALUES (?,?,'text','processing','openai',?,'private-photo:0',datetime('now'),datetime('now'))
    ON CONFLICT(idempotency_key) DO NOTHING
  `).bind(id,auth.user.id,env.OPENAI_TEXT_MODEL).run() : await env.DB.prepare(`
    INSERT INTO generation_jobs
      (id,user_id,modality,status,provider,model,idempotency_key,created_at,updated_at)
    SELECT ?,?,'text','processing','openai',?, 'private-text:' || count(*),datetime('now'),datetime('now')
    FROM generation_jobs WHERE idempotency_key GLOB 'private-text:*'
    HAVING count(*) < ${limitSQL} AND count(CASE WHEN status='processing' AND created_at > datetime('now','-2 minutes') THEN 1 END)=0
    ON CONFLICT(idempotency_key) DO NOTHING
  `).bind(id,auth.user.id,env.OPENAI_TEXT_MODEL).run();
  if (claim.meta.changes !== 1) return json({error:"busy_or_limit",...extra,remaining:await attemptsLeft(env)},429,origin);
  let output;
  try { output = await generateText(env,input); }
  catch (err) {
    const error=err instanceof PreviewFailure ? err.message : "provider_failure";
    await env.DB.prepare("UPDATE generation_jobs SET status='failed',error_code=?,updated_at=datetime('now') WHERE id=?").bind(error,id).run();
    return json({error,...extra,remaining:await attemptsLeft(env)},502,origin);
  }
  await env.DB.prepare("UPDATE generation_jobs SET status=?,error_code=?,updated_at=datetime('now') WHERE id=?").bind(output.partial?"failed":"succeeded",output.partial?"length_limit":null,id).run();
  return json({text:output.text,partial:output.partial,...extra,remaining:await attemptsLeft(env)},200,origin);
}

const json = (data, status = 200, origin = "*") =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "vary": "Origin",
      "access-control-allow-origin": origin,
      "access-control-allow-methods": "GET,POST,OPTIONS",
      "access-control-allow-headers": "Authorization,Content-Type,Idempotency-Key",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer"
    }
  });

function allowedOrigin(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map(v => v.trim()).filter(Boolean);
  if (!origin) return "*";
  if (origin === new URL(request.url).origin) return origin;
  if (allowed.length === 0) return null; // Fail closed for browser origins until an explicit allow-list is configured.
  return allowed.includes(origin) ? origin : null;
}

async function requireUser(request, env) {
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) {
    return { error: "Authentication is not configured.", status: 503 };
  }
  if (!env.DB) {
    return { error: "Database is not configured.", status: 503 };
  }
  const authorization = request.headers.get("Authorization") || "";
  if (!authorization.startsWith("Bearer ")) {
    return { error: "Sign in to continue.", status: 401 };
  }
  const response = await fetch(new URL("/auth/v1/user", env.SUPABASE_URL), {
    headers: {
      apikey: env.SUPABASE_ANON_KEY,
      Authorization: authorization
    }
  });
  if (!response.ok) return { error: "Your session is invalid or expired.", status: 401 };
  const authUser = await response.json();
  if (!authUser.id) return { error: "Unable to verify account.", status: 401 };

  const id = crypto.randomUUID();
  await env.DB.prepare(
    "INSERT INTO users (id, auth_subject, email, created_at) VALUES (?, ?, ?, datetime('now')) ON CONFLICT(auth_subject) DO UPDATE SET email = excluded.email"
  ).bind(id, authUser.id, authUser.email || null).run();

  const user = await env.DB.prepare(
    "SELECT id, email FROM users WHERE auth_subject = ?"
  ).bind(authUser.id).first();
  await env.DB.prepare(
    "INSERT OR IGNORE INTO credit_accounts (user_id, balance, updated_at) VALUES (?, 0, datetime('now'))"
  ).bind(user.id).run();
  return { user };
}

// Some runtimes represent an empty POST as a zero-byte stream.
async function emptyProbeBody(request){
  if(request.body===null)return true;
  const reader=request.body.getReader();
  try{
    const {done}=await reader.read();
    if(!done)await reader.cancel();
    return done;
  }finally{reader.releaseLock();}
}

async function handle(request, env) {
  const origin = allowedOrigin(request, env);
  if (origin === null) return json({ error: "Origin not allowed." }, 403, "null");
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: {
      "access-control-allow-origin": origin,
      "access-control-allow-methods": "GET,POST,OPTIONS",
      "access-control-allow-headers": "Authorization,Content-Type,Idempotency-Key",
      "access-control-max-age": "86400"
    }});
  }

  const url = new URL(request.url);
  if(url.pathname==="/api/v1/tracks"||url.pathname.startsWith("/api/v1/tracks/")){
    if(request.method!=="GET")return json({error:"method"},405,origin);
    const auth=await requireUser(request,env);
    if(auth.error)return json({error:"auth"},auth.status,origin);
    const uid=auth.user.id;
    if(url.pathname==="/api/v1/tracks"){
      return json({userId:uid,tracks:await musicLibrary(env.DB,uid)},200,origin);
    }
    const match=/^\/api\/v1\/tracks\/([a-zA-Z0-9_-]{1,128})\.(mp3|wav)$/.exec(url.pathname);
    if(!match||request.headers.get("X-Track-Owner")!==uid)return json({error:"missing"},404,origin);
    return await trackFile(env,uid,match[1],match[2])||json({error:"missing"},404,origin);
  }
  if(url.pathname==="/api/v1/owner-music-test"){
    const respond=(state,status)=>json({state},status,origin);
    if(env.ACE_MUSIC_ENABLED!=="private-pilot")return respond("disabled",403);
    if(request.method!=="POST")return respond("invalid",405);
    if(url.search||request.headers.get("Origin")!==url.origin)return respond("invalid",403);
    const auth=await requireUser(request,env);
    if(auth.error)return respond("auth",auth.status);
    const uid=auth.user.id;
    if(!await aceOwner(env,uid))return respond("disabled",403);
    const body=await aceRequestBody(request);
    if(!body)return respond("invalid",400);
    if(body.action==="profile")return respond(await acePilotProfile(env,uid),200);
    const result=body.action==="check"?await checkAcePilot(env,uid):await startAcePilot(env,uid,body);
    return respond(result.state,result.status);
  }
  if(url.pathname==="/api/v1/owner-video-test"||url.pathname==="/api/v1/owner-video-file"){
    const auth=await requireUser(request,env);
    if(auth.error)return json({state:"auth"},auth.status,origin);
    if(!await videoOwner(env,auth.user.id))return json({state:"disabled"},403,origin);
    if(url.pathname.endsWith("-file")&&request.method==="GET")return await readPilotVideo(env,auth.user.id)||json({state:"unavailable"},404,origin);
    if(!url.pathname.endsWith("-test")||request.method!=="POST")return json({state:"invalid"},405,origin);
    const body=await videoRequestBody(request);
    if(!["start","check"].includes(body?.action))return json({state:"invalid"},400,origin);
    const result=body.action==="start"?await startPilot(env,auth.user.id,body):await checkPilot(env,auth.user.id);
    return json({state:result.state},result.status,origin);
  }
  if(url.pathname==="/api/v1/owner-audio-check"&&request.method==="POST"){
    if(request.headers.get("Idempotency-Key")!=="private-audio-check-v1"||!await emptyProbeBody(request))
      return json({state:"invalid"},400,origin);
    const auth=await requireUser(request,env);
    if(auth.error)return json({state:"auth"},auth.status,origin);
    const {audioCheck}=await mediaProfile(env,auth.user.id);
    if(!audioCheck)return json({state:"disabled"},403,origin);
    if(audioCheck!=="ready")return json({state:audioCheck},409,origin);
    return runAudioCheck(env,auth.user.id);
  }
  if(url.pathname==="/api/v1/owner-media-test"&&request.method==="POST"){
    if(env.OWNER_MEDIA_TEST!=="one-shot-v1")return json({state:"disabled"},403,origin);
    const auth=await requireUser(request,env);
    if(auth.error)return json({state:"auth"},auth.status,origin);
    if(!await mediaOwner(env,auth.user.id))return json({state:"disabled"},403,origin);
    if(request.headers.get("Idempotency-Key")!=="owner-media-test-v1"||!await emptyProbeBody(request))return json({state:"invalid"},400,origin);
    const result=await mediaProbe(env,auth.user.id);
    return json({state:result.state},result.status,origin);
  }
  if(url.pathname==="/api/v1/works"){
    if(env.WORKS_CLOUD_TEST!=="on")return json({error:"disabled"},403,origin);
    const auth=await requireUser(request,env);
    if(auth.error)return json({error:"auth"},auth.status,origin);
    if(!await ownerWorksAllowed(env,auth.user.id))return json({error:"disabled"},403,origin);
    // Missing migration or database failure must never be reported as an empty library.
    try{return await savedWorks(request,env.DB,auth.user.id,(status,data)=>json(data,status,origin));}
    catch{return json({error:"storage_unavailable"},503,origin);}
  }
  if(request.method==="POST"&&url.pathname==="/api/v1/owner-image-test")return imagePilot(request,env,origin);
  if(request.method==="POST"&&url.pathname==="/api/v1/owner-credit-test")return creditedPilot(request,env,origin);
  if (request.method === "POST" && url.pathname === "/api/v1/text-preview") return preview(request,env,origin);
  if (request.method === "GET" && url.pathname === "/health") {
    return json({
      service: "creator-ua-api",
      status: "scaffold",
      textPreviewVersion: 7,
      creditHistoryVersion: 1,
      creditDemoVersion: 1,
      ownerCreditVersion: 1,
      ownerImageVersion: 1,
      ownerImageEnabled: imageEnabled(env,"generate"),
      ownerCreditEnabled: env.OWNER_CREDIT_TEST==="one-shot-v1",
      databaseConfigured: Boolean(env.DB),
      mediaStorageConfigured: Boolean(env.MEDIA),
      ownerMediaTestEnabled: env.OWNER_MEDIA_TEST==="one-shot-v1",
      ownerVideoTestEnabled: env.OWNER_VIDEO_TEST==="one-shot-v1",
      authConfigured: Boolean(env.SUPABASE_URL && env.SUPABASE_ANON_KEY),
      generationEnabled: false,
      paymentsEnabled: false
    }, 200, origin);
  }

  if (request.method === "GET" && url.pathname === "/api/v1/catalog") {
    return json({
      products: [
        { id: "text", label: "Тексти та ідеї", status: env.OPENAI_API_KEY ? "public_text_disabled" : "setup_required" },
        { id: "image", label: "Фото та зображення", status: env.OPENAI_API_KEY ? "private_image_ready_public_disabled" : "setup_required" },
        { id: "video", label: "AI-відео", status: env.RUNWAYML_API_SECRET ? "provider_key_present_backend_pending" : "setup_required" },
        { id: "music", label: "AI-музика", status: "setup_required" }
      ],
      note: "Catalog preview only. Public generation is intentionally disabled until billing, authentication, credit accounting and provider jobs pass end-to-end tests."
    }, 200, origin);
  }

  if (request.method === "GET" && (url.pathname === "/api/v1/me" || url.pathname === "/api/v1/credits")) {
    const auth = await requireUser(request, env);
    if (auth.error) return json({ error: auth.error }, auth.status, origin);
    if (url.pathname === "/api/v1/me") {
      const account = await env.DB.prepare(
        "SELECT balance, updated_at FROM credit_accounts WHERE user_id = ?"
      ).bind(auth.user.id).first();
      const textPreview=await canPreview(env,auth.user);
      return json({ user: auth.user, credits: account?.balance ?? 0, textPreview,
        worksCloudTest:await ownerWorksAllowed(env,auth.user.id),
        ownerCreditTest:textPreview&&env.OWNER_CREDIT_TEST==="one-shot-v1",
        ...await mediaProfile(env,auth.user.id),
        videoPilot:await videoOwner(env,auth.user.id)?await videoProfile(env,auth.user.id):undefined,
        imagePilot:textPreview ? await imagePilotStatus(env,auth.user.id) : undefined,
        photoRemaining:textPreview ? await photoLeft(env) : undefined,
        remaining:textPreview ? await attemptsLeft(env) : undefined }, 200, origin);
    }
    // Read balance and transactions from the same snapshot, including empty accounts.
    const ledger = await env.DB.prepare(`
      SELECT a.balance, l.id, l.amount, l.entry_type, l.created_at,
        CASE WHEN l.entry_type='reservation' AND j.status='succeeded'
          THEN 'capture' ELSE l.entry_type END AS display_type
      FROM credit_accounts a LEFT JOIN credit_ledger l ON l.user_id=a.user_id
      LEFT JOIN generation_jobs j ON j.id=l.reference_id AND j.user_id=a.user_id
      WHERE a.user_id=? ORDER BY l.created_at DESC, l.rowid DESC LIMIT 100
    `).bind(auth.user.id).all();
    const rows=ledger.results;
    if(!rows?.length)return json({error:"Account unavailable"},503,origin);
    const entries=rows.filter(row=>row.id).map(({id,amount,entry_type,display_type,created_at})=>
      ({id,amount,entry_type,display_type,created_at}));
    return json({userId:auth.user.id,balance:rows[0].balance,entries},200,origin);
  }

  if (request.method === "POST" && url.pathname === "/api/v1/generations/validate") {
    if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
      return json({ error: "Content-Type must be application/json." }, 415, origin);
    }
    const declaredLength = Number(request.headers.get("content-length") || 0);
    if (declaredLength > 16384) {
      return json({ error: "Request is too large. Maximum size is 16 KB." }, 413, origin);
    }
    const rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).byteLength > 16384) {
      return json({ error: "Request is too large. Maximum size is 16 KB." }, 413, origin);
    }
    let input;
    try {
      input = JSON.parse(rawBody);
    } catch {
      return json({ error: "Request body must be valid JSON." }, 400, origin);
    }
    const allowedTypes = ["text", "image", "video", "music"];
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      return json({ error: "Request body must be a JSON object." }, 400, origin);
    }
    if (!allowedTypes.includes(input.type)) {
      return json({ error: "Unsupported generation type." , allowedTypes }, 400, origin);
    }
    if (typeof input.prompt !== "string" || input.prompt.trim().length < 3) {
      return json({ error: "Prompt must contain at least 3 characters." }, 400, origin);
    }
    if (input.prompt.length > 4000) {
      return json({ error: "Prompt must not exceed 4000 characters." }, 400, origin);
    }
    return json({
      valid: true,
      type: input.type,
      promptLength: input.prompt.trim().length,
      generationEnabled: false,
      estimatedCredits: null,
      message: "Request format is valid. Live generation remains disabled until billing and provider safeguards are complete."
    }, 200, origin);
  }

  if (request.method === "POST" && url.pathname === "/api/v1/generations") {
    return json({
      error: "Generation is not enabled yet.",
      message: "The production job queue, provider adapters, credit reservation and refund tests must be completed before accepting paid requests."
    }, 503, origin);
  }

  return json({ error: "Not found." }, 404, origin);
}

export default {
  async fetch(request, env) {
    try {
      return await handle(request, env);
    } catch (error) {
      // Never return provider keys, tokens, or stack traces to clients.
      return json({ error: "Internal server error." }, 500);
    }
  }
};

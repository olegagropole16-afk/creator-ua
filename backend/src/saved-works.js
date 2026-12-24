// Private pilot: explicit save only. All database keys are server-derived.
const limit = 30;
const modes = new Set(["text","social","idea","image","video","music"]);
const kinds = new Set(["demo","ai"]);
const idPattern = /^[a-f0-9]{64}$/;
const encoder = new TextEncoder();

async function digest(value) {
  const bytes = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2,"0")).join("");
}

export async function ownerWorksAllowed(env, uid) {
  return env.WORKS_CLOUD_TEST === "on" && !!env.TEXT_PREVIEW_ID_HASH &&
    await digest(uid) === env.TEXT_PREVIEW_ID_HASH;
}

async function boundedJSON(request) {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return null;
  const max = 240000;
  if (Number(request.headers.get("content-length") || 0) > max) return null;
  if (!request.body) return null;
  const reader = request.body.getReader(), decoder = new TextDecoder("utf-8",{fatal:true});
  let bytes=0,raw="";
  try {
    for (;;) {
      const {done,value}=await reader.read();
      if (done) break;
      bytes+=value.byteLength;
      if(bytes>max){await reader.cancel();return null;}
      raw+=decoder.decode(value,{stream:true});
    }
    raw+=decoder.decode();
    return JSON.parse(raw);
  } catch { return null; }
}

export async function savedWorks(request, db, uid, reply) {
  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  if (request.method==="GET") {
    if(id!==null){
      if(!idPattern.test(id)) return reply(400,{error:"invalid"});
      const work=await db.prepare("SELECT id,mode,kind,prompt,body AS text,created_at AS date FROM saved_works WHERE user_id=? AND id=?")
        .bind(uid,id).first();
      return work?reply(200,{work}):reply(404,{error:"not_found"});
    }
    const rows=await db.prepare("SELECT id,mode,kind,prompt,substr(body,1,160) AS preview,created_at AS date FROM saved_works WHERE user_id=? ORDER BY created_at DESC,id DESC LIMIT 30")
      .bind(uid).all();
    return reply(200,{works:rows.results,limit});
  }
  if(request.method!=="POST") return reply(405,{error:"method"});
  const input=await boundedJSON(request);
  if(!input||typeof input!=="object"||Array.isArray(input)) return reply(400,{error:"invalid"});
  if(input.action==="delete"){
    if(typeof input.id!=="string"||!idPattern.test(input.id))return reply(400,{error:"invalid"});
    await db.prepare("DELETE FROM saved_works WHERE user_id=? AND id=?").bind(uid,input.id).run();
    return reply(200,{state:"deleted"});
  }
  if(input.action!=="save"||!modes.has(input.mode)||!kinds.has(input.kind)||
     typeof input.prompt!=="string"||input.prompt.length>4000||
     typeof input.text!=="string"||!input.text.trim()||input.text.length>30000||
     /[\u0000]/.test(input.prompt+input.text)) return reply(400,{error:"invalid"});
  // An unambiguous digest makes repeated saves idempotent. Never trust a client ID or account.
  const key=await digest(JSON.stringify([input.mode,input.kind,input.prompt,input.text]));
  const inserted=await db.prepare(`INSERT INTO saved_works (user_id,id,mode,kind,prompt,body,created_at)
    SELECT ?,?,?,?,?,?,? WHERE (SELECT count(*) FROM saved_works WHERE user_id=?) < 30
    ON CONFLICT(user_id,id) DO NOTHING`).bind(uid,key,input.mode,input.kind,input.prompt,input.text,Date.now(),uid).run();
  if(inserted.meta.changes===1)return reply(201,{state:"saved",id:key});
  const prior=await db.prepare("SELECT id FROM saved_works WHERE user_id=? AND id=?").bind(uid,key).first();
  if(prior)return reply(200,{state:"already_saved",id:key});
  return reply(409,{error:"limit",limit});
}

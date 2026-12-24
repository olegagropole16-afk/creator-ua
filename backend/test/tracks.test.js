import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import api from '../src/index.js';
const sqlite=await import('node:sqlite').catch(()=>null);

test('private library and original files require verified ownership',{skip:!sqlite},async t=>{
  const db=new sqlite.DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec(readFileSync(new URL('../migrations/0001_init.sql',import.meta.url),'utf8'));
  t.mock.method(globalThis,'fetch',async (url,opt)=>{
    assert.equal(url.pathname,'/auth/v1/user');
    return Response.json({id:opt.headers.Authorization});
  });
  let size=3,reads=0;
  const env={SUPABASE_URL:'https://auth.example',SUPABASE_ANON_KEY:'test',
    DB:{prepare(sql){
      const q=db.prepare(sql);
      return {bind:(...args)=>({first:()=>q.get(...args),all:()=>({results:q.all(...args)}),run:()=>q.run(...args)})};
    },batch:async items=>items.map(item=>item.all())},
    MEDIA:{get:async key=>{
      reads++;
      return {body:new Uint8Array(3),size,httpMetadata:{contentType:key.endsWith('.wav')?'audio/wav':'audio/mpeg'}};
    }}};
  const get=(token,path='',owner='')=>api.fetch(new Request('https://example.org/api/v1/tracks'+path,
    {headers:{Authorization:token?'Bearer '+token:'','X-Track-Owner':owner}}),env);
  assert.equal((await get()).status,401);
  const {userId:id}=await (await get('alice')).json();
  assert.ok(id);
  db.prepare("INSERT INTO generation_jobs(id,user_id,modality,status,result_asset_id,idempotency_key,created_at,updated_at) VALUES('song',?,'music','succeeded','song','k','now','now')").run(id);
  db.prepare("INSERT INTO assets VALUES('song',?,'private-music/song.mp3','audio/mpeg',3,'now')").run(id);
  const bob=await (await get('bob')).json();
  assert.deepEqual(bob.tracks,[]);
  for(const owner of [id,bob.userId])assert.equal((await get('bob','/song.mp3',owner)).status,404);
  assert.equal((await get('alice','/song.wav',id)).status,404);
  assert.equal(reads,0);
  db.prepare("INSERT INTO assets VALUES('song:wav',?,'private-music/song.wav','audio/wav',3,'now')").run(id);
  const library=await (await get('alice')).json();
  assert.deepEqual(library.tracks[0].formats.map(f=>f.format),['mp3','wav']);
  assert.ok(!JSON.stringify(library).includes('private-music'));
  for(const ext of ['wav','mp3']){
    const response=await get('alice','/song.'+ext,id);
    assert.equal(response.status,200);
    assert.match(response.headers.get('Cache-Control'),/no-store/);
  }
  size=4;
  assert.equal((await get('alice','/song.mp3',id)).status,404);
});

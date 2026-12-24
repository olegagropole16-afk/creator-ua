import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=ext=>readFileSync(new URL('../../public/account.'+ext,import.meta.url),'utf8');
async function open(owner){
  const els=Object.fromEntries([...read('html').matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],{classList:{toggle(){}},setAttribute(){}}]));
  let callback;
  const timers=[],requests=[];
  const auth={onAuthStateChange(fn){callback=fn},getSession:async()=>({data:{session:{access_token:"mock"}}}),getUser:async()=>({data:{user:{}}})};
  runInNewContext(read('js'),{
    document:{documentElement:{},getElementById:id=>els[id],querySelectorAll:()=>[]},
    navigator:{language:"uk"},location:{origin:'https://example.org',hash:''},URLSearchParams,
    setTimeout:fn=>timers.push(fn),window:{supabase:{createClient:()=>({auth})}},
    fetch:async url=>{requests.push(url);return Response.json({user:{id:"mine"},credits:7,textPreview:owner,remaining:0})}
  });
  await new Promise(resolve=>setImmediate(resolve));
  return {els,requests,finish:()=>timers.shift()(),logout:()=>callback('SIGNED_OUT')};
}
test("credit rehearsal is local, bounded and reset on sign out",async()=>{
  const {els:e,requests,finish,logout}=await open(true);
  assert.equal(e.trialCredits.hidden,false);
  assert.match(e.trialTotal.textContent,/10$/);
  e.trialCreate.onclick();e.trialCreate.onclick();finish();
  assert.match(e.trialTotal.textContent,/ 9$/);
  assert.match(e.trialOutput.textContent,/Мій перший бізнес/);
  e.trialError.onclick();finish();
  assert.match(e.trialTotal.textContent,/ 9$/);
  assert.match(e.trialLog.textContent,/Повернення/);
  for(let i=0;i<9;i++){e.trialCreate.onclick();finish();}
  e.trialCreate.onclick();
  assert.match(e.trialTotal.textContent,/ 0$/);
  assert.equal(e.balance.textContent,"7");
  e.trialReset.onclick();e.trialError.onclick();logout();finish();
  assert.equal(e.trialCredits.hidden,true);
  assert.equal(e.trialOutput.textContent,"");
  assert.deepEqual(requests,["/api/v1/me"]);
});
test("regular accounts have no credit rehearsal",async()=>{
  const {els}=await open(false);
  assert.equal(els.trialCredits.hidden,true);
});

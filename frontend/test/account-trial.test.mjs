import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=ext=>readFileSync(new URL('../../public/account.'+ext,import.meta.url),'utf8');
async function open(owner,imagePilot={generate:'disabled',edit:'disabled'},mediaProbe,videoPilot,probeReply,mediaReadOnly,hash="",audioCheck){
  const els=Object.fromEntries([...read('html').matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],{classList:{toggle(){}},setAttribute(){}}]));
  let callback;
  const timers=[],requests=[],posted=[];
  const auth={onAuthStateChange(fn){callback=fn},getSession:async()=>({data:{session:{access_token:"mock"}}}),getUser:async()=>({data:{user:{}}})};
  runInNewContext(read('js'),{
    document:{documentElement:{},getElementById:id=>els[id],querySelectorAll:()=>[]},
    navigator:{language:"uk"},location:{origin:'https://example.org',hash},URLSearchParams,URL,
    setTimeout:fn=>timers.push(fn),window:{supabase:{createClient:()=>({auth})}},
    fetch:async (url,options)=>{requests.push(url);if(url==="/api/v1/owner-audio-check")return new Response(new Uint8Array(32044),{headers:{"Content-Type":"audio/wav"}});if(url==="/api/v1/owner-image-test"){posted.push(JSON.parse(options.body));return Response.json({state:"succeeded",image:"/9j/test"});}if(url==="/api/v1/owner-media-test"){posted.push(options);if(probeReply)return probeReply();return Response.json({state:"succeeded"});}if(url==="/api/v1/owner-video-test"){posted.push(JSON.parse(options.body));return Response.json({state:"processing"},{status:202});}return Response.json({user:{id:"mine"},credits:7,textPreview:owner,remaining:0,imagePilot,mediaProbe,videoPilot,mediaReadOnly,audioCheck})}
  });
  await new Promise(resolve=>setImmediate(resolve));
  return {els,requests,posted,finish:()=>timers.shift()(),logout:()=>callback('SIGNED_OUT')};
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

test("private image pilot is visible only to the owner and cannot send when disabled",async()=>{
  const {els:e,requests,logout}=await open(true);
  assert.equal(e.imagePilot.hidden,false);
  e.imageAction.value="generate";e.imagePrompt.value="A blue flower";
  e.imageConsent.checked=true;e.imageConsent.onchange();
  assert.equal(e.imageSend.disabled,true);
  await e.imageForm.onsubmit({preventDefault(){}});
  assert.deepEqual(requests,["/api/v1/me"]);
  logout();
  assert.equal(e.imagePilot.hidden,true);
  assert.equal(e.imagePrompt.value,"");
  const {els:other}=await open(false,{generate:"ready"});
  assert.equal(other.imagePilot.hidden,true);
});
test("enabled image pilot requires consent and sends a single request",async()=>{
  const {els:e,posted}=await open(true,{generate:"ready",edit:"disabled"});
  e.imageAction.value="generate";e.imageAction.onchange();e.imagePrompt.value="A blue flower";
  await e.imageForm.onsubmit({preventDefault(){}});
  assert.equal(posted.length,0);
  e.imageConsent.checked=true;e.imageConsent.onchange();
  assert.equal(e.imageSend.disabled,false);
  await Promise.all([e.imageForm.onsubmit({preventDefault(){}}),e.imageForm.onsubmit({preventDefault(){}})]);
  assert.equal(posted.length,1);
  assert.equal(posted[0].confirmApiCost,true);
  assert.equal(e.imageResult.hidden,false);
  assert.equal(e.imageSave.hidden,false);
  assert.equal(e.imageSend.disabled,true);
  e.imageAction.value="edit";e.imageAction.onchange();
  assert.equal(e.imageFileLabel.hidden,false);
  assert.equal(e.imageSend.disabled,true);
});

test("media test requires confirmed consent, submits once, and hides on logout",async()=>{
  const {els:e,posted,logout}=await open(true,undefined,'ready');
  assert.equal(e.mediaPilot.hidden,false);
  await e.mediaForm.onsubmit({preventDefault(){}});assert.equal(posted.length,0);
  e.mediaConsent.checked=true;e.mediaConsent.onchange();assert.equal(e.mediaSend.disabled,false);
  await Promise.all([e.mediaForm.onsubmit({preventDefault(){}}),e.mediaForm.onsubmit({preventDefault(){}})]);
  assert.equal(posted.length,1);assert.equal(posted[0].headers['Idempotency-Key'],'owner-media-test-v1');assert.equal(posted[0].body,undefined);
  assert.match(e.mediaStatus.textContent,/Успішно/);assert.equal(e.mediaSend.disabled,true);
  logout();assert.equal(e.mediaPilot.hidden,true);assert.equal(e.mediaStatus.textContent,'');
  const other=await open(false);assert.equal(other.els.mediaPilot.hidden,true);
});

test("private video starts only on explicit consent when enabled, never twice, no immediate poll",async()=>{
  const disabled=await open(true,undefined,undefined,'disabled');
  disabled.els.videoPrompt.value='sunrise';disabled.els.videoConsent.checked=true;
  await disabled.els.videoForm.onsubmit({preventDefault(){}});assert.equal(disabled.posted.length,0);
  const {els:e,posted,logout}=await open(true,undefined,undefined,'ready');
  e.videoPrompt.value='sunrise';await e.videoForm.onsubmit({preventDefault(){}});assert.equal(posted.length,0);
  e.videoConsent.checked=true;e.videoConsent.onchange();
  await Promise.all([e.videoForm.onsubmit({preventDefault(){}}),e.videoForm.onsubmit({preventDefault(){}})]);
  assert.equal(posted.length,1);assert.equal(posted[0].confirmApiCost,true);assert.equal(e.videoStart.disabled,true);
  await e.videoCheck.onclick();assert.equal(posted.length,1);
  logout();assert.equal(e.videoPilot.hidden,true);
  const other=await open(false);assert.equal(other.els.videoPilot.hidden,true);
});

test("media status is never optimistic and refresh never sends another probe",async()=>{
 for(const [reply,expected] of [
  [()=>{throw Error('offline')},/не підтвердив/],
  [()=>Response.json({error:'unknown'},{status:500}),/не підтвердив/],
  [()=>Response.json({state:'invalid'},{status:400}),/відхилив/],
  [()=>Response.json({state:'processing'},{status:202}),/Запис про тест є/],
  [()=>Response.json({error:'auth'},{status:401}),/Увійди/]
 ]){
  const {els:e,posted,requests}=await open(true,undefined,'ready',undefined,reply);
  e.mediaConsent.checked=true;
  const pending=e.mediaForm.onsubmit({preventDefault(){}});
  assert.match(e.mediaStatus.textContent,/Надсилаємо/);
  await pending;
  assert.match(e.mediaStatus.textContent,expected);
  assert.equal(e.mediaSend.disabled,true);
  await e.mediaRefresh.onclick();
  assert.equal(requests.at(-1),'/api/v1/me');
  assert.equal(posted.length,1);
  assert.match(e.mediaStatus.textContent,/Запису про запуск немає/);
  assert.equal(e.mediaSend.disabled,true);
 }
});

test('direct storage link opens owner read-only status with no launch controls',async()=>{
 const {els:e,posted}=await open(false,undefined,undefined,undefined,undefined,'inactive','#mediaPilot');
 assert.equal(e.mediaPilot.hidden,false);
 assert.equal(e.mediaPilot.open,true);
 assert.equal(e.mediaActions.hidden,true);
 assert.match(e.mediaStatus.textContent,/Тест вимкнено/);
 await e.mediaRefresh.onclick();
 assert.equal(e.mediaActions.hidden,true);
 assert.equal(posted.length,0);
});

test('audio diagnostic only starts on click, no duplicate, clears player on logout',async()=>{
 const {els:e,requests,logout}=await open(false,undefined,undefined,undefined,undefined,'succeeded','#mediaPilot','ready');
 const count=()=>requests.filter(path=>path==='/api/v1/owner-audio-check').length;
 assert.equal(count(),0);
 assert.equal(e.audioActions.hidden,false);
 Object.assign(e.audioPlayer,{pause(){},removeAttribute(){},load(){}});
 await Promise.all([e.audioStart.onclick(),e.audioStart.onclick()]);
 assert.equal(count(),1);
 assert.equal(e.audioPlayer.hidden,false);
 assert.match(e.audioPlayer.src,/^blob:/);
 logout();
 assert.equal(e.audioPlayer.hidden,true);
 assert.equal(e.audioCheck.hidden,true);
});

test('direct audio link keeps controls inside owner tools or explains missing access without posting',async()=>{
 const html=read('html');
 assert.match(html, /<details id="ownerTools" hidden>[\s\S]*?<section id="audioCheck" hidden>/);
 for(const ready of [true,false]){
   const {els:e,posted}=await open(false,undefined,undefined,undefined,undefined,ready?'succeeded':undefined,'#audioCheck',ready?'ready':undefined);
   assert.equal(e.soundLogin.hidden,false);
   assert.equal(e.soundHelp.hidden,ready);
   assert.equal(e.audioCheck.hidden,!ready);
   assert.equal(posted.length,0);
 }
});

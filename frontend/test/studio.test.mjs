import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../../public/studio.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../../public/index.html',import.meta.url),'utf8');
const node=()=>({children:[],replaceChildren(){this.children=[]},append(x){this.children.push(x)},addEventListener(){},scrollIntoView(){},click(){}});
async function openStudio(authenticated,owner,remaining=1,photoRemaining=0,initialSignIn=false,cloudEnabled=false){
 const elements=Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],node()]));
 const $=id=>elements[id];
 $('privateTools').hidden=true;
 $('prompt').value="Новий текст";
 $('tone').selectedIndex=2;
 const session=authenticated?{user:{id:"auth"},access_token:"mock"}:null;
 const storage=new Map();
 const tracks=[],requests=[],scopes=[],works=[],cloud=[];
 const auth={onAuthStateChange(fn){this.change=fn},getSession:async()=>{if(initialSignIn)auth.change("SIGNED_IN",session);return {data:{session}}}};
 const context={window:{creatorTracks:{connect:(lang,id,token)=>tracks.push({lang,id,token}),reset:()=>tracks.push(null)},creatorLibrary:{setScope:s=>scopes.push(s),setResult:w=>works.push(w),setCloudAccess:(uid,send)=>cloud.push({uid,send})},creatorCapture:photoRemaining?{
   hasPhoto:()=>true,lock(){},clear(){},
   selection:()=>$("sendPhoto").checked?{photo:"mock",photoConsent:true}:{blocked:"Підтвердь фото"}
 }:undefined,supabase:{createClient:()=>({auth})}},document:{getElementById:$,querySelector:node,createElement:node},
   $,mode:"social",hasResult:false,currentLang:()=>"uk",
   sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
   fetch:async(url,opts)=>{
     if(url==="/api/v1/me")return Response.json({textPreview:owner,user:{id:"owner"},remaining,photoRemaining,worksCloudTest:cloudEnabled});
     if(url.startsWith("/api/v1/works")){requests.push({url,opts});return Response.json({works:[]});}
     requests.push(JSON.parse(opts.body));
     return Response.json({text:"Тест",remaining:0,photoRemaining:0});
   }};
 await runInNewContext(source,context);
 return {$,requests,storage,auth,scopes,works,cloud,tracks};
}
test("demo visitors do not get a private button",async()=>{
 for(const signedIn of [false,true]){
   const {$,requests}=await openStudio(signedIn,false);
   assert.equal($("privateTools").hidden,true);
   assert.equal(requests.length,0);
 }
});
test("one owner request, no extra generation on history, limit or logout",async()=>{
 const {$,requests,storage,auth,scopes,works}=await openStudio(true,true);
 assert.equal(scopes.at(-1),"owner");
 assert.equal($("privateTools").hidden,false);
 await Promise.all([$("aiRun").onclick(),$("aiRun").onclick()]);
 assert.deepEqual(requests,[{prompt:"Новий текст",language:"uk",tone:"friendly",mode:"social"}]);
 assert.equal($("output").textContent,"Тест");
 assert.equal(works.at(-1).kind,"ai");
 assert.equal(works.at(-1).mode,"social");
 assert.equal($("aiRun").disabled,true);
 $("output").textContent="";
 $("aiList").children[0].onclick();
 assert.equal($("output").textContent,"Тест");
 await $("aiRun").onclick();
 assert.equal(requests.length,1);
 assert.equal(storage.size,1);
 auth.change("SIGNED_OUT",null);
 assert.equal(storage.size,0);
 assert.equal(scopes.at(-1),"guest");
 assert.equal($("privateTools").hidden,true);
});

test("photo test stays available at zero text attempts and waits for consent",async()=>{
 const {$,requests}=await openStudio(true,true,0,1);
 assert.equal($("aiRun").textContent,"Проаналізувати фото з AI");
 assert.equal($("aiRun").disabled,false);
 await $("aiRun").onclick();
 assert.equal(requests.length,0);
 $("sendPhoto").checked=true;
 await $("aiRun").onclick();
 assert.equal(requests.length,1);
 assert.equal(requests[0].photoConsent,true);
 assert.equal($("aiRun").disabled,true);
 assert.equal($("aiRun").textContent,"Спроб для фото не залишилося");
});

test("startup SIGNED_IN event does not lock library awaiting account verification",async()=>{
 const {scopes,$}=await openStudio(true,true,1,0,true);
 assert.equal(scopes.at(-1),"owner");
 assert.equal($("privateTools").hidden,false);
});


test("cloud authorization is independent of AI attempts; requests use current verified session",async()=>{
  const {cloud,requests,auth}=await openStudio(true,false,0,0,false,true);
  assert.equal(cloud.length,1);
  assert.equal(cloud[0].uid,"owner");
  assert.equal(requests.length,0);
  await cloud[0].send("",null);
  assert.equal(requests[0].url,"/api/v1/works");
  assert.equal(requests[0].opts.headers.Authorization,"Bearer mock");
  auth.change("SIGNED_OUT",null);
  await assert.rejects(cloud[0].send("",null),/session/);
  assert.equal(requests.length,1);
});
test('studio tracks are tied to a verified account independently of text preview',async()=>{
 assert.match(html,/id="musicPrep"[^>]*>[\s\S]*?id="myTracks" hidden/);
 assert.ok(html.indexOf('/my-tracks.js')>=0&&html.indexOf('/my-tracks.js')<html.indexOf('/studio.js'));
 assert.deepEqual((await openStudio(false,false)).tracks,[]);
 const {tracks,auth}=await openStudio(true,false);
 assert.equal(tracks[0].id,'owner');
 assert.equal(await tracks[0].token(),'mock');
 auth.change('SIGNED_OUT',null);
 assert.equal(tracks.at(-1),null);
 await assert.rejects(tracks[0].token(),/session/);
});

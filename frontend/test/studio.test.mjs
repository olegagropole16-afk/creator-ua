import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../../public/studio.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../../public/index.html',import.meta.url),'utf8');
const node=()=>({children:[],replaceChildren(){this.children=[]},append(x){this.children.push(x)},addEventListener(){},scrollIntoView(){},click(){}});
async function openStudio(authenticated,owner,remaining=1){
 const elements=Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],node()]));
 const $=id=>elements[id];
 $('privateTools').hidden=true;
 $('prompt').value="Новий текст";
 $('tone').selectedIndex=2;
 const session=authenticated?{user:{id:"auth"},access_token:"mock"}:null;
 const storage=new Map();
 const requests=[];
 const auth={onAuthStateChange(fn){this.change=fn},getSession:async()=>({data:{session}})};
 const context={window:{supabase:{createClient:()=>({auth})}},document:{getElementById:$,querySelector:node,createElement:node},
   $,mode:"social",hasResult:false,currentLang:()=>"uk",
   sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
   fetch:async(url,opts)=>{
     if(url==="/api/v1/me")return Response.json({textPreview:owner,user:{id:"owner"},remaining});
     requests.push(JSON.parse(opts.body));
     return Response.json({text:"Тест",remaining:0});
   }};
 await runInNewContext(source,context);
 return {$,requests,storage,auth};
}
test("demo visitors do not get a private button",async()=>{
 for(const signedIn of [false,true]){
   const {$,requests}=await openStudio(signedIn,false);
   assert.equal($("privateTools").hidden,true);
   assert.equal(requests.length,0);
 }
});
test("one owner request, no extra generation on history, limit or logout",async()=>{
 const {$,requests,storage,auth}=await openStudio(true,true);
 assert.equal($("privateTools").hidden,false);
 await Promise.all([$("aiRun").onclick(),$("aiRun").onclick()]);
 assert.deepEqual(requests,[{prompt:"Новий текст",language:"uk",tone:"friendly",mode:"social"}]);
 assert.equal($("output").textContent,"Тест");
 assert.equal($("aiRun").disabled,true);
 $("output").textContent="";
 $("aiList").children[0].onclick();
 assert.equal($("output").textContent,"Тест");
 await $("aiRun").onclick();
 assert.equal(requests.length,1);
 assert.equal(storage.size,1);
 auth.change("SIGNED_OUT",null);
 assert.equal(storage.size,0);
 assert.equal($("privateTools").hidden,true);
});

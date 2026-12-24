import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
const source=readFileSync(new URL("../../public/brand-profile.js",import.meta.url),"utf8");
const html=readFileSync(new URL("../../public/index.html",import.meta.url),"utf8");
const studio=readFileSync(new URL("../../public/studio.js",import.meta.url),"utf8");
function open(storage=new Map(),lang="uk",blocked=false){
  const nodes={};
  const $=id=>nodes[id]??={value:"",textContent:"",hidden:false,disabled:false,focus(){this.focused=true},addEventListener(k,fn){this[k]=fn}};
  const events={};
  const document={documentElement:{lang},getElementById:$};
  const localStorage={
    getItem(k){if(blocked)throw Error("blocked");return storage.get(k)??null},
    setItem(k,v){if(blocked)throw Error("blocked");storage.set(k,v)},
    removeItem(k){if(blocked)throw Error("blocked");storage.delete(k)}
  };
  const window={confirm:()=>true,addEventListener:(k,fn)=>events[k]=fn};
  runInNewContext(source,{document,window,localStorage,fetch(){throw Error("unexpected network")}});
  return {$,brand:window.creatorBrand,document,storage,events,window};
}
test("explicit local save, insert, no repeat and no automatic submission",()=>{
  const { $,brand,storage }=open();
  assert.equal($("brandSave").disabled,true);
  brand.setScope("guest");
  $("brandName").value="Майстерня";
  $("brandOffer").value="Ремонт велосипедів";
  $("brandAudience").value="Велосипедисти";
  $("prompt").value="Напиши пост";
  assert.equal(storage.size,0);
  $("brandInsert").onclick();
  assert.match($("prompt").value,/Напиши пост\n\nКонтекст бренду:\nНазва: Майстерня/);
  assert.equal(storage.size,0);
  const inserted=$("prompt").value;
  $("brandInsert").onclick();
  assert.equal($("prompt").value,inserted);
  $("brandSave").onclick();
  assert.equal(storage.size,1);
  assert.equal($("brandStatus").textContent,"Профіль збережено.");
});
test("reload, guest/account isolation and sign-out clear profile fields",()=>{
  const first=open();first.brand.setScope("guest");
  first.$("brandName").value="Guest";first.$("brandSave").onclick();
  first.brand.setScope("user-a");
  assert.equal(first.$("brandName").value,"");
  first.$("brandName").value="Account A";first.$("brandSave").onclick();
  first.brand.setScope("user-b");
  assert.equal(first.$("brandName").value,"");
  const second=open(first.storage);second.brand.setScope("user-a");
  assert.equal(second.$("brandName").value,"Account A");
  second.brand.setScope(null);
  assert.equal(second.$("brandName").value,"");
  second.brand.setScope("guest");
  assert.equal(second.$("brandName").value,"Guest");
  second.$("prompt").value="existing draft";
  second.$("brandClear").onclick();
  assert.equal(second.$("brandName").value,"");
  assert.equal(second.$("prompt").value,"existing draft");
  assert.equal(second.storage.size,1);
});
test("storage failure and prompt limits never claim success or truncate draft",()=>{
  const {$,brand}=open(new Map(),"uk",true);brand.setScope("guest");
  $("brandName").value="Brand";
  $("brandSave").onclick();assert.match($("brandStatus").textContent,/недоступне/);
  $("prompt").value="a".repeat(3999);$("brandInsert").onclick();
  assert.equal($("prompt").value.length,3999);assert.match($("brandStatus").textContent,/4000/);
});
test("six locale labels and implementation connected to existing auth scope",()=>{
  const titles=[];
  const {$,document}=open();
  for(const lang of ["uk","en","pl","es","de","fr"]){document.documentElement.lang=lang;$("lang").change();titles.push($("brandTitle").textContent);assert.ok($("brandNotice").textContent);}
  assert.equal(new Set(titles).size,6);
  assert.match(html,/brand-profile\.js\?v=1/);
  assert.match(studio,/window\.creatorBrand\?\.setScope\(id\)/);
});

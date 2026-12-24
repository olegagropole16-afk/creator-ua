import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import {trialPlans} from "../../backend/src/billing-sandbox.js";

const html=readFileSync(new URL("../../public/index.html",import.meta.url),"utf8");
const packs=[...html.matchAll(/data-plan="(\w+)" data-credits="(\d+)" data-cents="(\d+)"/g)];
test("displayed packages agree with sandbox and FREE cannot be purchased",()=>{
  const catalog=Object.fromEntries(packs.map(([,id,n,c])=>[id,{credits:+n,usdCents:+c}]));
  assert.equal(packs.length,5);
  assert.deepEqual(catalog,{free:{credits:5,usdCents:0},...trialPlans});
  assert.equal(trialPlans.free,undefined);
});
test("preview, confirmation and reopening stay local for every language and pack",()=>{
  const code=html.slice(html.indexOf("const packLabels="),html.indexOf("function applyLocale("));
  const nodes={};
  const get=id=>nodes[id]??={focus(){},showModal(){this.open=true},close(){this.open=false}};
  const cards=packs.map(([,plan,credits,cents])=>({dataset:{plan,credits,cents},
    querySelector:key=>get(plan+key)}));
  for(const card of cards)card.querySelector("button").setAttribute=()=>{};
  const document={getElementById:get,querySelector:get,querySelectorAll:()=>cards};
  for(const lang of ["uk","en","pl","fr","de","es"]){
    runInNewContext(code+"\nrenderPackStore(lang)",{document,lang});
    for(const card of cards){
      card.querySelector("button").onclick();
      assert.equal(get("packDialog").open,true);
      assert.equal(get("packConfirm").hidden,false);
      assert.ok(get("packName").textContent.startsWith(card.dataset.plan.toUpperCase()));
      assert.equal(get("packPrice").textContent,card.querySelector(".price").textContent);
      const note=get("packNote").textContent;
      get("packConfirm").onclick();
      assert.notEqual(get("packNote").textContent,note);
      assert.equal(get("packStudio").hidden,false);
      get("packClose").onclick();
      assert.equal(get("packDialog").open,false);
    }
  }
});

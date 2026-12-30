import {readFileSync} from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";

const read=name=>readFileSync(new URL("../../public/"+name,import.meta.url),"utf8");
const home=read("index.html"), account=read("account.html"), css=read("studio-refresh.css"), accountJs=read("account.js");
const markup=html=>html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,"");
const ids=html=>[...markup(html).matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
test("studio retains all six modes with accessible pressed states",()=>{
  const buttons=[...markup(home).matchAll(/<button\b[^>]*\bdata-mode="([^"]+)"[^>]*>/g)];
  assert.deepEqual(buttons.map(m=>m[1]),["video","image","music","text","social","idea"]);
  for(const [tag] of buttons) assert.match(tag,/aria-pressed="(?:true|false)"/);
  assert.equal(buttons.filter(([tag])=>tag.includes('aria-pressed="true"')).length,1);
  assert.match(home,/mode-label/);
  assert.match(home,/x\.setAttribute\("aria-pressed",String\(x\.dataset\.mode===mode\)\)/);
});
test("mobile navigation and secondary tools reference existing controls",()=>{
  for(const id of ["studio","workLibrary","plans","dockStudio","dockWorks","dockCredits","dockAccount","studioExtras","prompt","generate","output","copyoutput","downloadoutput","clearoutput","musicPrep","photoFormat","coverEditor","deviceTools","localTrack","contentTemplates","brandProfile","cloudWorks"]) assert.ok(ids(home).includes(id),id);
  assert.match(home,/href="#workLibrary" id="dockWorks"/);
  assert.match(home,/href="\/account" id="dockAccount"/);
  assert.match(home,/id="studioExtras"/);
  assert.match(home,/studio-refresh\.css\?v=4/);
  assert.match(css,/\.side\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(css,/\.side button\{min-height:84px/);
  const labels=home.match(/const refreshLabels=([^;]+);/);
  assert.ok(labels);
  const obj=vm.runInNewContext("("+labels[1].replace(/\[lang\].*$/,"")+")");
  for(const lang of ["uk","en","pl","es","de","fr"]) assert.equal(obj[lang].length,6);
});
test("account owner tools stay hidden by default and retain private pilot controls",()=>{
  assert.match(account,/<details id="ownerTools" hidden>/);
  for(const id of ["pilot","mediaPilot","videoPilot","audioCheck","videoConsent","videoStart","videoResult","videoDownload","balance","shopLink","creditHistory","myTracks","authForm","profile"]) assert.ok(ids(account).includes(id),id);
  assert.match(accountJs,/\$\("ownerTools"\)\.hidden=true/);
  assert.match(accountJs,/profile\.textPreview===true\|\|profile\.ownerCreditTest===true/);
});
test("HTML IDs are unique and inline scripts parse",()=>{
  for(const html of [home,account]){
    const names=ids(html);assert.equal(new Set(names).size,names.length);
    for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
      if(!/\bsrc=/.test(m[1])&&!/type="(?:module|application\/json|application\/ld\+json)"/.test(m[1])&&m[2].trim())new vm.Script(m[2]);
    }
  }
  new vm.Script(accountJs);
});

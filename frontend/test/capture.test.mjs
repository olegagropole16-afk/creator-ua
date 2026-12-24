import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
const source=readFileSync(new URL("../../public/capture.js",import.meta.url),"utf8");
const html=readFileSync(new URL("../../public/index.html",import.meta.url),"utf8");
function init(voice=true){
  const node=()=>Object.assign(new EventTarget(),{value:"",focus(){this.focused=true},setAttribute(){},removeAttribute(){}});
  const elements=Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],node()]));
  const $=id=>elements[id];
  const window=new EventTarget();
  let speech;
  if(voice)window.SpeechRecognition=class{start(){speech=this}abort(){}};
  const document=Object.assign(new EventTarget(),{createElement:()=>({
    getContext:()=>({fillRect(){},drawImage(){}}),toDataURL:()=>"data:image/jpeg;base64,preview"
  })});
  runInNewContext(source,{$,window,document,currentLang:()=>"uk",navigator:{},Event,
    URL:{createObjectURL:()=>"blob:local",revokeObjectURL(){}},
    Image:class{async decode(){this.naturalWidth=100;this.naturalHeight=80}},
    MutationObserver:class{observe(){}}
  });
  return {$,capture:window.creatorCapture,voice:()=>speech};
}
test("dictation appends editable Ukrainian words and never submits",()=>{
  const {$,capture,voice}=init();
  $("prompt").value="Мій";
  $("dictate").onclick();
  assert.equal(voice().lang,"uk-UA");
  assert.ok(capture.selection().blocked);
  voice().onresult({results:[{isFinal:true,0:{transcript:"запит"}}]});
  voice().onend();
  assert.equal($("prompt").value,"Мій запит");
  assert.equal(capture.selection().blocked,undefined);
});
test("unsupported browser opens the keyboard",()=>{
  const {$}=init(false);
  $("dictate").onclick();
  assert.equal($("prompt").focused,true);
});
test("gallery photo requires explicit consent, resets on removal and after a request",async()=>{
  const {$,capture}=init();
  $("galleryFile").files=[{type:"image/jpeg",size:128}];
  $("galleryFile").onchange();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(capture.hasPhoto(),true);
  assert.ok(capture.selection().blocked);
  $("sendPhoto").checked=true;
  assert.equal(capture.selection().photoConsent,true);
  capture.lock(true);capture.lock(false);
  assert.ok(capture.selection().blocked);
  $("removePhoto").onclick();
  assert.equal(capture.hasPhoto(),false);
  assert.equal(capture.selection().photo,undefined);
});

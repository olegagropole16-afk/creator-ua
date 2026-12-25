import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../../public/'+name,import.meta.url),'utf8');
function setup({width=1600,height=1200,nativeShare=true,delayed=false,failed=false}={}){
 const el=()=>({value:'',addEventListener(k,f){this[k]=f},setAttribute(k,v){this[k]=v},getAttribute(k){return this[k]},removeAttribute(k){delete this[k]}});
 const n=Object.fromEntries([...read('index.html').matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],el()]));
 const tab=el(),draws=[],revoked=[],shared=[],noop=()=>{};let seq=0,finish;
 const jpeg=new Blob([new Uint8Array([255,216,255,217])],{type:'image/jpeg'});
 Object.assign(n.photoFormatCanvas,{getContext:()=>({fillRect:noop,drawImage(...a){draws.push(a.slice(1));}}),toBlob(cb,type,quality){
  assert.equal(type,'image/jpeg');assert.equal(quality,.92);finish=()=>cb(failed?null:jpeg);if(!delayed)finish();
 }});
 n.photoFormatSize.value='square';n.photoFormatPan.value='50';
 const ctx={window:{addEventListener:noop},$:id=>n[id],currentLang:()=>'uk',mode:'image',document:{querySelectorAll:()=>[tab]},
  URL:{createObjectURL:()=> 'blob:test-'+(++seq),revokeObjectURL:u=>revoked.push(u)},
  Image:class{naturalWidth=width;naturalHeight=height;async decode(){}},File,setTimeout,clearTimeout,
  navigator:nativeShare?{canShare:({files})=>files[0].type==='image/jpeg',share:async d=>shared.push(d)}:{}};
 vm.runInNewContext(read('photo-format.js'),ctx);n.photoFormat.open=true;
 const select=async(type='image/jpeg',size=100)=>{n.photoFormatFile.files=[{size,type}];await n.photoFormatFile.onchange();};
 const choose=value=>{n.photoFormatSize.value=value;n.photoFormatSize.onchange();};
 return {n,ctx,draws,revoked,shared,select,choose,finish:()=>finish(),change:mode=>{ctx.mode=mode;tab.click()}};
}
test('photo crop scales without distortion and supports four formats',async()=>{
 const {n,select,choose,draws}=setup();assert.equal(n.photoFormatControls.hidden,true);
 await select();assert.equal(n.photoFormatControls.hidden,false);
 assert.deepEqual(draws.at(-1),[200,0,1200,1200,0,0,1080,1080]);
 choose('portrait');assert.deepEqual(draws.at(-1),[320,0,960,1200,0,0,1080,1350]);
 choose('story');assert.deepEqual(draws.at(-1),[462.5,0,675,1200,0,0,1080,1920]);
 n.photoFormatPan.value='100';n.photoFormatPan.oninput();assert.equal(draws.at(-1)[0],925);
 choose('wide');assert.deepEqual(draws.at(-1),[0,150,1600,900,0,0,1920,1080]);
});
test('native share uses a real JPG with fallback download and preview',async()=>{
 const {n,select,choose,shared,revoked}=setup();
 await select();choose('story');await n.photoFormatSave.onclick();
 assert.equal(n.photoFormatImage.hidden,false);assert.equal(n.photoFormatCanvas.hidden,true);
 assert.equal(n.photoFormatShare.hidden,false);assert.equal(n.photoFormatDownload.download,'kreator-photo-story.jpg');
 assert.equal(n.photoFormatDownload.href,n.photoFormatImage.src);assert.equal(shared.length,0);
 await n.photoFormatShare.onclick();assert.equal(shared[0].files[0].name,'kreator-photo-story.jpg');
 choose('wide');assert.equal(n.photoFormatDownload.href,undefined);assert.equal(n.photoFormatCanvas.hidden,false);assert.ok(revoked.includes('blob:test-2'));
});
test('no sharing support still gives real preview and download; mode switches preserve source only',async()=>{
 const {n,select,change}=setup({nativeShare:false});await select();await n.photoFormatSave.onclick();
 assert.equal(n.photoFormatShare.hidden,true);assert.equal(n.photoFormatActions.hidden,false);
 change('music');assert.equal(n.photoFormat.hidden,true);assert.equal(n.photoFormatImage.src,undefined);
 change('image');assert.equal(n.photoFormatControls.hidden,false);assert.equal(n.photoFormatSave.disabled,false);
});
test('source size, type and decoded pixel count validated',async()=>{
 const {n,select}=setup();await select('text/html');assert.equal(n.photoFormatControls.hidden,true);assert.match(n.photoFormatStatus.textContent,/15 МБ/);
 await select('image/jpeg',16*1024*1024);assert.equal(n.photoFormatControls.hidden,true);
 const large=setup({width:10000,height:10000});await large.select();assert.equal(large.n.photoFormatControls.hidden,true);
});
test('stale encoding cannot publish after switching formats or signing out',async()=>{
 const {n,ctx,select,choose,finish}=setup({delayed:true});await select();
 const old=n.photoFormatSave.onclick();choose('story');finish();await old;
 assert.equal(n.photoFormatImage.hidden,true);assert.equal(n.photoFormatSave.disabled,false);
 const old2=n.photoFormatSave.onclick();ctx.window.creatorPhotoFormat.clear();finish();await old2;
 assert.equal(n.photoFormatControls.hidden,true);assert.equal(n.photoFormatDownload.href,undefined);
});
test('encoding error gives retry without claiming save; clearing removes source and export',async()=>{
 const {n,select}=setup({failed:true});await select();await n.photoFormatSave.onclick();
 assert.match(n.photoFormatStatus.textContent,/Не вдалося/);assert.equal(n.photoFormatSave.disabled,false);
 n.clearoutput.click();assert.equal(n.photoFormatControls.hidden,true);assert.equal(n.photoFormatCanvas.width,1);
});

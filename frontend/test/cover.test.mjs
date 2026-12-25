import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../../public/'+name,import.meta.url),'utf8');
function setup({nativeShare=true, delayed=false, encodeFailure=false, shareError=null}={}){
 const el=()=>({value:'',addEventListener(k,f){this[k]=f},setAttribute(k,v){this[k]=v},getAttribute(k){return this[k]},removeAttribute(k){delete this[k]}});
 const n=Object.fromEntries([...read('index.html').matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],el()]));
 const tab=el(),ops=[],revoked=[],shared=[],noop=()=>{},gradient=()=>({addColorStop:noop});
 const canvas={fillRect:noop,stroke:noop,beginPath:noop,ellipse:noop,createRadialGradient:gradient,createLinearGradient:gradient,drawImage(...a){ops.push(a.slice(1))},measureText:t=>({width:t.length*40}),fillText(t){ops.push(t)}};
 let finish;
 const jpeg=new Blob([new Uint8Array([255,216,255,217])],{type:'image/jpeg'});
 Object.assign(n.coverCanvas,{width:1500,getContext:()=>canvas,toBlob:(cb,type,quality)=>{
  assert.equal(type,'image/jpeg');assert.equal(quality,.92);
  finish=()=>cb(encodeFailure?null:jpeg);if(!delayed)finish();
 }});
 let seq=0;
 const ctx={window:{addEventListener:noop},$:id=>n[id],currentLang:()=>'uk',mode:'music',document:{querySelectorAll:()=>[tab]},
  URL:{createObjectURL:()=> 'blob:test-'+(++seq),revokeObjectURL:url=>revoked.push(url)},
  Image:class{naturalWidth=900;naturalHeight=600;async decode(){}},File,setTimeout,clearTimeout,
  navigator:nativeShare?{canShare:({files})=>files[0].type==='image/jpeg',share:async data=>{shared.push(data);if(shareError)throw shareError;}}:{}};
 vm.runInNewContext(read('cover.js'),ctx);n.coverEditor.open=true;
 return {n,ops,ctx,shared,revoked,finish:()=>finish(),change:m=>{ctx.mode=m;tab.click()}};
}
test('cover keeps changes between modes, prepares JPG and uses explicit native file share',async()=>{
 const {n,ops,ctx,change,shared,revoked}=setup();n.coverSong.value='Умань';n.coverArtist.value='Олег';
 change('video');assert.ok(n.coverEditor.hidden);change('music');
 await n.coverExport.onclick();
 assert.deepEqual(ops.slice(-2),['Умань','Олег']);
 assert.equal(n.coverImage.src,'blob:test-1');assert.equal(n.coverDownload.href,n.coverImage.src);
 assert.equal(n.coverImage.hidden,false);assert.equal(n.coverCanvas.hidden,true);
 assert.equal(n.coverShare.hidden,false);assert.equal(shared.length,0);
 await n.coverShare.onclick();assert.equal(shared[0].files[0].name,'kreator-cover.jpg');
 assert.equal(shared[0].files[0].size,4);
 ctx.window.creatorCover.clear();assert.equal(n.coverSong.value,'');assert.equal(n.coverArtist.value,'');
 assert.equal(n.coverImage.hidden,true);assert.equal(n.coverDownload.href,undefined);assert.deepEqual(revoked,['blob:test-1']);
});
test('square crop follows the slider and rejects a non-photo',async()=>{
 const {n,ops}=setup();n.coverFile.files=[{size:10,type:'image/jpeg'}];await n.coverFile.onchange();
 assert.deepEqual(ops.at(-1),[150,0,600,600,0,0,1500,1500]);
 n.coverPan.value='100';n.coverPan.oninput();assert.equal(ops.at(-1)[0],300);
 n.coverFile.files=[{size:10,type:'text/html'}];await n.coverFile.onchange();assert.match(n.coverStatus.textContent,/JPG/);
});
test('unsupported file share still shows a real image and manual download',async()=>{
 const {n,revoked}=setup({nativeShare:false});
 await n.coverExport.onclick();
 assert.equal(n.coverShare.hidden,true);assert.equal(n.coverActions.hidden,false);
 assert.match(n.coverStatus.textContent,/Утримуй зображення/);
 n.coverSong.value='Нова назва';n.coverSong.oninput();
 assert.equal(n.coverImage.hidden,true);assert.equal(n.coverExport.hidden,false);
 assert.equal(n.coverDownload.href,undefined);assert.deepEqual(revoked,['blob:test-1']);
});
test('late encoding cannot publish a stale cover after editing or signing out',async()=>{
 const {n,ctx,finish}=setup({delayed:true});
 const pending=n.coverExport.onclick();assert.equal(n.coverExport.disabled,true);
 n.coverSong.value='Інша назва';n.coverSong.oninput();finish();await pending;
 assert.equal(n.coverImage.hidden,true);assert.equal(n.coverExport.disabled,false);
 const pending2=n.coverExport.onclick();ctx.window.creatorCover.clear();finish();await pending2;
 assert.equal(n.coverImage.src,undefined);assert.equal(n.coverActions.hidden,true);
});
test('failed encoding permits retry and share failure preserves the preview',async()=>{
 const {n}=setup({encodeFailure:true});await n.coverExport.onclick();
 assert.equal(n.coverExport.disabled,false);assert.match(n.coverStatus.textContent,/Не вдалося зберегти/);
 const another=setup({shareError:new Error('denied')});
 await another.n.coverExport.onclick();await another.n.coverShare.onclick();
 assert.match(another.n.coverStatus.textContent,/Не вдалося відкрити/);
 assert.equal(another.n.coverImage.hidden,false);
});

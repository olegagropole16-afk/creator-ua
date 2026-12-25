import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../../public/'+name,import.meta.url),'utf8');
function setup(){
 const el=()=>({value:'',addEventListener(k,f){this[k]=f},setAttribute(k,v){this[k]=v}});
 const n=Object.fromEntries([...read('index.html').matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],el()]));
 const tab=el(),ops=[],noop=()=>{},gradient=()=>({addColorStop:noop});
 const canvas={fillRect:noop,stroke:noop,beginPath:noop,ellipse:noop,createRadialGradient:gradient,createLinearGradient:gradient,drawImage(...a){ops.push(a.slice(1))},measureText:t=>({width:t.length*40}),fillText(t){ops.push(t)}};
 Object.assign(n.coverCanvas,{width:1500,getContext:()=>canvas,toDataURL:type=>'data:'+type});
 const ctx={window:{},$:id=>n[id],currentLang:()=>'uk',mode:'music',document:{querySelectorAll:()=>[tab],body:{append:noop},createElement:()=>({click(){ops.push(this.download)},remove:noop})},URL:{createObjectURL:()=> 'blob:test',revokeObjectURL:noop},Image:class{naturalWidth=900;naturalHeight=600;async decode(){}}};
 vm.runInNewContext(read('cover.js'),ctx);n.coverEditor.open=true;
 return {n,ops,ctx,change:m=>{ctx.mode=m;tab.click()}};
}
test('cover keeps changes between modes, exports JPG and clears on sign-out',()=>{
 const {n,ops,ctx,change}=setup();n.coverSong.value='Умань';n.coverArtist.value='Олег';
 change('video');assert.ok(n.coverEditor.hidden);change('music');
 n.coverExport.onclick();assert.deepEqual(ops.slice(-3),['Умань','Олег','kreator-cover.jpg']);
 ctx.window.creatorCover.clear();assert.equal(n.coverSong.value,'');assert.equal(n.coverArtist.value,'');
});
test('square crop follows the slider and rejects a non-photo',async()=>{
 const {n,ops}=setup();n.coverFile.files=[{size:10,type:'image/jpeg'}];await n.coverFile.onchange();
 assert.deepEqual(ops.at(-1),[150,0,600,600,0,0,1500,1500]);
 n.coverPan.value='100';n.coverPan.oninput();assert.equal(ops.at(-1)[0],300);
 n.coverFile.files=[{size:10,type:'text/html'}];await n.coverFile.onchange();assert.match(n.coverStatus.textContent,/JPG/);
});

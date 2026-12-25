import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=name=>readFileSync(new URL('../../public/'+name,import.meta.url),'utf8');
const source=read('local-track.js');
function studio(){
  const node=()=>({addEventListener(k,f){this[k]=f},setAttribute(k,v){this[k]=v},focus(){},append(a){this.child=a}});
  const nodes=Object.fromEntries([...read('index.html').matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],node()]));
  const tab=node(),urls=[],window=node(),document={...node(),querySelectorAll:()=>[tab],
    createElement:()=>({...node(),pause(){this.paused=true},load(){},removeAttribute(){},remove(){this.removed=true}})};
  const ctx={window,document,mode:'text',$:id=>nodes[id],currentLang:()=>ctx.lang||'uk',
    URL:{createObjectURL:f=>'blob:'+f.name,revokeObjectURL:url=>urls.push(url)}};
  vm.runInNewContext(source,ctx);
  assert.ok(nodes.localTrack.hidden);
  ctx.mode='music';tab.click();
  function select(name,size=42){
    nodes.trackFile.files=name?[{name,size}]:[];nodes.trackFile.onchange();
    return nodes.localTrackPlayer.child;
  }
  return {nodes,urls,ctx,select,tab};
}
test('local MP3/WAV use native controls, repeat, cancel and replace without uploading',()=>{
  const {nodes:n,urls,select,ctx}=studio();
  assert.equal(n.localTrack.hidden,false);
  const a=select('Мій трек.MP3');assert.ok(a.controls);assert.ok(!a.autoplay);
  n.loopTrack.onclick();assert.ok(a.loop);assert.equal(n.loopTrack['aria-pressed'],'true');
  select(null);assert.equal(urls.length,0);
  const b=select('test.wav');assert.ok(a.removed&&a.paused);assert.ok(!b.loop);
  ctx.lang='en';n.lang.change();assert.equal(n.pickTrack.textContent,'Choose another track');
  n.closeTrack.onclick();assert.deepEqual(urls,[a.src,b.src]);assert.ok(n.localTrackActions.hidden);
  assert.doesNotMatch(source,/fetch\(|XMLHttpRequest|localStorage|sessionStorage/);
});
test('invalid, empty or undecodable files show an error and release resources',()=>{
  const {nodes:n,urls,select}=studio();
  select('test.jpg');select('empty.wav',0);assert.equal(urls.length,0);
  const a=select('bad.mp3');a.onerror();assert.ok(a.removed);assert.match(n.localTrackStatus.textContent,/Не вдалося/);
  assert.deepEqual(urls,[a.src]);
});
test('switching tools, resetting an account and leaving the page stop playback',()=>{
  const {ctx,tab,select,urls}=studio();
  const a=select('track.wav');ctx.mode='text';tab.click();assert.ok(a.paused);
  ctx.mode='music';tab.click();select('two.mp3');ctx.window.creatorLocalTrack.clear();
  select('three.mp3');ctx.window.pagehide();assert.equal(urls.length,3);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../../public/device-tools.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../../public/index.html',import.meta.url),'utf8');
function setup(){
 const node=()=>({value:'',files:[],addEventListener(k,f){this[k]=f},setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]},dispatchEvent(e){this.last=e.type},scrollIntoView(){},append(p){this.child=p},load(){},remove(){},pause(){this.paused=true}});
 const n=Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],node()]));
 const tab=node(),window={...node(),confirm:()=>false},stream={getTracks:()=>[{stop(){stream.closed=true}}]};
 const document={...node(),querySelectorAll:q=>q==='[data-mode]'?[tab]:[],createElement:node};
 class Recorder{
  mimeType='audio/mp4';
  start(){}
  stop(){this.ondataavailable({data:new Blob(['test'])});this.onstop();}
 }
 window.MediaRecorder=Recorder;
 const urls=[],ctx={window,document,MediaRecorder:Recorder,Blob,TextDecoder,Event,mode:'music',currentLang:()=>'uk',$:id=>n[id],setInterval(){},clearInterval(){},
 navigator:{mediaDevices:{getUserMedia:async()=>stream}},URL:{createObjectURL:()=> 'blob:local',revokeObjectURL:u=>urls.push(u)}};
 vm.runInNewContext(source,ctx);
 return {ctx,n,stream,urls,change:m=>{ctx.mode=m;tab.click()},txt:async text=>{
 const data=new TextEncoder().encode(text);n.lyricsInput.files=[{name:'test.txt',size:data.length,arrayBuffer:async()=>data.buffer}];await n.lyricsInput.onchange();
 }};
}
test('voice recording stops when leaving Music and remains downloadable on return',async()=>{
 const {ctx,n,change,stream,urls}=setup();
 assert.ok(!stream.closed);await n.voiceRecord.onclick();assert.ok(ctx.window.creatorDevice.recording());
 change('text');assert.ok(stream.closed);assert.ok(n.deviceTools.hidden);
 change('music');assert.match(n.deviceSave.download,/\.m4a$/);assert.ok(n.devicePlayer.child.controls);
 n.deviceRemove.onclick();assert.equal(urls.length,0);
 ctx.window.creatorDevice.clear();assert.equal(urls.length,1);assert.ok(n.deviceResult.hidden);
});
test('permission arriving after navigation cannot start a recording',async()=>{
 const {ctx,n,change,stream}=setup();
 const pending=n.voiceRecord.onclick();change('video');await pending;
 assert.ok(stream.closed);assert.equal(ctx.window.creatorDevice.recording(),false);
 assert.ok(n.deviceResult.hidden);
});
test('denied microphone access resets recording state',async()=>{
 const {ctx,n}=setup();ctx.navigator.mediaDevices.getUserMedia=async()=>{throw Error()};
 await n.voiceRecord.onclick();assert.match(n.deviceStatus.textContent,/мікрофона/);assert.ok(!n.voiceRecord.disabled);
});
test('TXT requires valid content and consent for replacement, ignores late read',async()=>{
 const {ctx,n,txt,change}=setup();n.musicLyrics.value='чернетка';await txt('новий');assert.equal(n.musicLyrics.value,'чернетка');
 ctx.window.confirm=()=>true;await txt('x'.repeat(5001));assert.equal(n.musicLyrics.value,'чернетка');
 await txt('Куплет\r\nПриспів');assert.equal(n.musicLyrics.value,'Куплет\nПриспів');assert.equal(n.musicLyrics.last,'input');
 const pending=txt('old');change('video');await pending;assert.equal(n.musicLyrics.value,'Куплет\nПриспів');
});
test('video camera and gallery use local preview with native controls and no upload',()=>{
 for(const id of ['videoCamera','videoInput']){
 const {ctx,n,change,urls}=setup();change('video');n[id].files=[{name:'clip.mov',type:'video/quicktime',size:90}];n[id].onchange();
 assert.ok(n.devicePlayer.child.playsInline);assert.equal(n.deviceSave.download,'clip.mov');
 change('music');assert.ok(n.devicePlayer.child.paused);assert.ok(n.devicePlayer.child.hidden);
 ctx.window.pagehide();assert.equal(urls.length,1);
 }
 assert.doesNotMatch(source,/fetch\(|XMLHttpRequest|localStorage|sessionStorage/);
});

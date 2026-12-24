import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../../public/music-prep.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../../public/index.html',import.meta.url),'utf8');
function open(lang='uk',mode='text'){
 const nodes={};
 for(const [,id] of html.matchAll(/ id="([^"]+)"/g))nodes[id]={value:"",options:[],addEventListener(n,fn){this[n]=fn}};
 for(const [id,values] of Object.entries({musicType:['song','instrumental'],musicDuration:['','120','180','240','300'],musicVoice:['','female','male']})){
   nodes[id].options=values.map(value=>({value}));nodes[id].value=values[0];
 }
 let confirm=true,asked=0;
 const window={confirm:()=>{asked++;return confirm}};
 const context={window,$:id=>nodes[id],currentLang:()=>lang,mode,document:{querySelector:()=>({click(){context.mode="music";window.creatorMusic.render();}})}};
 runInNewContext(source,context);
 return {nodes,api:window.creatorMusic,context,allow:b=>confirm=b,asked:()=>asked};
}
test('music settings stay hidden outside music; all six locales work',()=>{
 for(const lang of ['uk','en','pl','es','de','fr']){
  const {nodes,api,context}=open(lang);
  assert.equal(nodes.musicPrep.hidden,true);context.mode='music';api.render();
  assert.equal(nodes.musicPrep.hidden,false);assert.ok(nodes.musicTitle.textContent.includes('Mureka V9.6'));
  assert.equal(api.prepare('pop').ok,true);context.mode='text';api.render();assert.equal(nodes.musicPrep.hidden,true);
 }
});
test('song brief uses supplied words, selected voice and duration; instrumental omits lyrics and voice',()=>{
 const {nodes,api}=open('en','music');
 nodes.musicLyrics.value='My own words';nodes.musicVoice.value='female';nodes.musicDuration.value='180';
 let draft=api.prepare('pop');
 assert.match(draft.text,/3 min/);assert.match(draft.text,/Female/);assert.match(draft.text,/My own words/);
 assert.match(draft.text,/Number of tracks: 1/);assert.match(draft.text,/No audio created/);
 nodes.musicType.value='instrumental';api.render();assert.equal(nodes.musicLyricsRow.hidden,true);
 draft=api.prepare('pop');assert.doesNotMatch(draft.text,/My own words|Female|Lyrics:/);
 api.clear();assert.equal(nodes.musicLyrics.value,'');
});
test('validation, incomplete song warning, no network or audio generation',()=>{
 const {nodes,api}=open('en','music');
 assert.equal(api.prepare('x'.repeat(1025)).ok,false);
 assert.match(api.prepare('pop').message,/Add lyrics/);
 nodes.musicLyrics.value='x'.repeat(5001);assert.equal(api.prepare('pop').ok,false);
 nodes.musicLyrics.value='x'.repeat(5000);assert.equal(api.prepare('x'.repeat(1024)).ok,true);
 nodes.musicDuration.value='600';assert.equal(api.prepare('pop').ok,false);
 assert.doesNotMatch(source,/\bfetch\s*\(|XMLHttpRequest|new Audio\s*\(|localStorage|sessionStorage/);
 assert.match(html,/window\.creatorMusic\.prepare\(p\)/);
 assert.match(html,/src="\/music-prep.js\?v=2"/);
});

test('explicit transfer fills music fields without sending a request or replacing unsaved edits silently',()=>{
 const {nodes,api,context,allow,asked}=open('en');
 nodes.prompt.value='Write a song';nodes.musicDuration.value='180';
 const incoming={style:'Modern rock',lyrics:'[Verse]\nMy supplied lyrics',instrumental:false,sourcePrompt:'Write a song'};
 assert.equal(api.fromStyle(incoming),true);
 assert.equal(context.mode,'music');assert.equal(nodes.prompt.value,'Modern rock');
 assert.equal(nodes.musicLyrics.value,incoming.lyrics);assert.equal(nodes.musicDuration.value,'180');
 assert.equal(asked(),0);assert.match(nodes.musicTransferStatus.textContent,/Lyrics and style/);
 nodes.prompt.value='My edited description';nodes.musicLyrics.value='Unsaved words';
 allow(false);assert.equal(api.fromStyle(incoming),false);assert.equal(asked(),1);
 assert.equal(nodes.prompt.value,'My edited description');assert.equal(nodes.musicLyrics.value,'Unsaved words');
 allow(true);assert.equal(api.fromStyle(incoming),true);assert.equal(asked(),2);assert.equal(nodes.musicLyrics.value,incoming.lyrics);
 api.clear();assert.equal(nodes.musicLyrics.value,'');assert.equal(nodes.musicTransferStatus.hidden,true);
});

test('style-only transfer preserves lyrics, instrumental hides words without deleting them, bad transfers rejected',()=>{
 const {nodes,api}=open('en','music');nodes.musicLyrics.value='My existing words';
 const value={style:'House',lyrics:null,instrumental:false,sourcePrompt:''};
 assert.equal(api.fromStyle(value),true);assert.equal(nodes.musicLyrics.value,'My existing words');
 assert.equal(api.fromStyle({...value,instrumental:true,sourcePrompt:'House'}),true);
 assert.equal(nodes.musicType.value,'instrumental');assert.equal(nodes.musicLyricsRow.hidden,true);
 assert.equal(nodes.musicLyrics.value,'My existing words');
 assert.equal(api.fromStyle({...value,lyrics:'x'.repeat(5001)}),false);
 assert.equal(api.fromStyle({...value,style:'x'.repeat(1025)}),false);
 assert.equal(api.fromStyle({...value,lyrics:'words',instrumental:true}),false);
});

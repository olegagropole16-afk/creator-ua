import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../../public/work-library.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../../public/index.html',import.meta.url),'utf8');
function open(storage=new Map(),language='uk'){
  const node=()=>({children:[],value:'',textContent:'',open:false,disabled:false,
    append(...children){this.children.push(...children)},replaceChildren(){this.children=[]},addEventListener(type,fn){this[type]=fn},scrollIntoView(){},click(){}});
  const nodes=Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],node()]));
  let confirm=true,blocked=false,serial=0;const downloads=[];let file=null;
  const context={window:{confirm:()=>confirm,addEventListener(){}},document:{createElement(tag){const el=node();if(tag==='a')el.click=()=>downloads.push({name:el.download,file});return el;},querySelector:node},
    Blob:class{constructor(parts,options){this.text=parts.join('');this.type=options.type}},URL:{createObjectURL(blob){file=blob;return 'blob:test';},revokeObjectURL(){}},setTimeout(fn){fn()},
    localStorage:{getItem(k){if(blocked)throw Error('blocked');return storage.get(k)??null;},setItem(k,v){if(blocked)throw Error('blocked');storage.set(k,v)}},
    crypto:{randomUUID:()=>String(++serial)+'-'+Math.random()},
    $:id=>nodes[id],hasResult:false,currentLang:()=>language,localeText:Object.fromEntries(['uk','en','pl','es','fr','de'].map(k=>[k,{side:['Text','Social','Idea','Image','Video','Music'],output:'placeholder'}]))};
  runInNewContext(source,context);
  const lib=context.window.creatorLibrary;
  const result=(text='Example',prompt='Prompt',kind='demo',mode='social')=>{
    nodes.output.textContent=text;context.hasResult=true;lib.setResult({text,prompt,kind,mode});
  };
  return {nodes,lib,storage,context,result,downloads,setConfirm:b=>{confirm=b},block:b=>{blocked=b}};
}
const entries=(storage,key)=>JSON.parse(storage.get('creator-ua:works:v1:'+key)||'[]');
test('explicit save, deduplication, restore after refresh, deletion with confirmation',()=>{
  const storage=new Map(),{nodes,lib,result}=open(storage);
  lib.setScope('owner');result('<img src=x onerror=alert(1)>','<b>My work</b>','ai');
  assert.equal(storage.size,0);
  nodes.saveWork.onclick();
  nodes.saveWork.onclick();
  assert.equal(entries(storage,'account:owner').length,1);
  assert.equal(entries(storage,'account:owner')[0].text,'<img src=x onerror=alert(1)>');
  const again=open(storage);again.lib.setScope('owner');
  const card=again.nodes.workLibraryList.children[0];
  assert.equal(card.children[0].textContent,'<b>My work</b>');
  card.children[3].children[0].onclick();
  assert.equal(again.nodes.output.textContent,'<img src=x onerror=alert(1)>');
  assert.equal(again.nodes.prompt.value,'<b>My work</b>');
  assert.equal(again.context.hasResult,true);
  again.setConfirm(false);card.children[3].children[1].onclick();
  assert.equal(entries(storage,'account:owner').length,1);
  again.setConfirm(true);card.children[3].children[1].onclick();
  assert.equal(entries(storage,'account:owner').length,0);
});
test('guest and account collections stay separate; logout clears visible result',()=>{
  const {nodes,lib,result,storage}=open();
  assert.equal(nodes.saveWork.disabled,true);
  lib.setScope('guest');result('guest sample');nodes.saveWork.onclick();
  lib.setScope('one');assert.equal(nodes.output.textContent,'placeholder');
  result('account sample');nodes.saveWork.onclick();
  lib.setScope('two');
  assert.equal(nodes.workLibraryTitle.textContent,'Мої роботи · 0/30');
  assert.equal(nodes.saveWork.disabled,true);
  lib.setScope('guest');
  assert.equal(entries(storage,'guest')[0].text,'guest sample');
  assert.equal(nodes.workLibraryList.children[0].children[2].textContent,'guest sample');
  assert.equal(entries(storage,'account:one')[0].text,'account sample');
});
test('bounded collection never silently evicts; storage failures or stale outputs do not save',()=>{
  const {nodes,lib,result,storage,block}=open();
  lib.setScope('guest');
  for(let i=0;i<30;i++){result('work '+i);nodes.saveWork.onclick();}
  result('extra');nodes.saveWork.onclick();
  assert.equal(entries(storage,'guest').length,30);
  assert.equal(entries(storage,'guest')[29].text,'work 0');
  lib.setScope('owner');result('stale');nodes.output.textContent='other';nodes.saveWork.onclick();
  assert.equal(entries(storage,'account:owner').length,0);
  result('blocked');block(true);nodes.saveWork.onclick();
  assert.match(nodes.workLibraryStatus.textContent,/Сховище недоступне/);
  block(false);assert.equal(entries(storage,'account:owner').length,0);
  storage.set('creator-ua:works:v1:account:owner','bad');
  lib.setScope('owner');assert.equal(nodes.saveWork.disabled,false);
  result('should not replace');nodes.saveWork.onclick();
  assert.equal(storage.get('creator-ua:works:v1:account:owner'),'bad');
});
test('six languages present local-only notice',()=>{
  const labels={uk:'Мої роботи',en:'My works',pl:'Moje prace',es:'Mis trabajos',de:'Meine Werke',fr:'Mes créations'};
  for(const [lang,title] of Object.entries(labels)){
    const {nodes,lib}=open(new Map(),lang);lib.setScope('guest');
    assert.ok(nodes.workLibraryTitle.textContent.startsWith(title));
    assert.ok(nodes.workLibraryHint.textContent.length>50);
  }
});

test('demo save works while account is unresolved; guest draft stays accessible after account resolves',()=>{
  const {nodes,lib,result,storage}=open();
  result('first draft');
  assert.equal(nodes.saveWork.disabled,false);
  nodes.saveWork.onclick();
  assert.equal(entries(storage,'guest')[0].text,'first draft');
  assert.match(nodes.workLibraryStatus.textContent,/гостьові роботи/);
  lib.setScope('owner');
  assert.equal(nodes.workLibraryTitle.textContent,'Мої роботи · 1/30');
  assert.equal(nodes.workLibrarySwitch.hidden,false);
  nodes.workLibrarySwitch.onclick();
  assert.equal(nodes.workLibraryTitle.textContent,'Мої роботи · 0/30');
  result('private AI text','private','ai');
  nodes.saveWork.onclick();
  assert.equal(entries(storage,'account:owner')[0].text,'private AI text');
  assert.equal(entries(storage,'guest').length,1);
  nodes.workLibrarySwitch.onclick();
  assert.equal(nodes.output.textContent,'placeholder');
  assert.equal(nodes.workLibraryTitle.textContent,'Мої роботи · 1/30');
});
test('pending account cannot send AI result to guest; older storage API failure remains visible',()=>{
  const {nodes,result,storage,lib,block}=open();
  result('private result','private','ai');
  nodes.saveWork.onclick();
  assert.equal(storage.size,0);
  assert.match(nodes.workLibraryStatus.textContent,/увійди/);
  result('local demo');
  block(true);nodes.saveWork.onclick();
  assert.match(nodes.workLibraryStatus.textContent,/Сховище недоступне/);
  assert.equal(nodes.saveWork.disabled,false);
  block(false);nodes.saveWork.onclick();
  assert.equal(entries(storage,'guest')[0].text,'local demo');
  lib.setScope('owner');
});

test('guest works can be opened after reload even before account verification completes',()=>{
  const storage=new Map();
  const first=open(storage);first.result('saved demo');first.nodes.saveWork.onclick();
  const second=open(storage);
  assert.equal(second.nodes.workLibrarySwitch.hidden,false);
  second.nodes.workLibrarySwitch.onclick();
  assert.equal(second.nodes.workLibraryTitle.textContent,'Мої роботи · 1/30');
  assert.equal(second.nodes.workLibraryList.children[0].children[2].textContent,'saved demo');
});


test('library initializes inline before any external deferred scripts',()=>{
  const tag='<script>\n'+source.trimEnd()+'\n</script>';
  assert.ok(html.includes(tag));
  assert.ok(html.indexOf(tag)<html.indexOf('<script defer'));
  assert.doesNotMatch(html,/<script[^>]+src="\/work-library\.js/);
});

test('cloud pilot requires verified account and explicit save; opens and deletes a cloud work without changing local storage',async()=>{
  const {nodes,lib,result,storage,setConfirm}=open();
  const id="a".repeat(64),requests=[];
  const work={id,mode:"social",kind:"demo",prompt:"Topic",text:"Draft",date:Date.now()};
  let saved=false;
  const send=async(path,body)=>{
    requests.push({path,body});
    if(body?.action==="save"){saved=true;return Response.json({state:"saved",id},{status:201});}
    if(body?.action==="delete"){saved=false;return Response.json({state:"deleted"});}
    if(path)return Response.json({work});
    return Response.json({works:saved?[{...work,preview:"Draft"}]:[]});
  };
  lib.setCloudAccess("owner",send);
  assert.equal(nodes.cloudWorks.hidden,true);
  lib.setScope("owner");lib.setCloudAccess("owner",send);
  assert.equal(nodes.cloudWorks.hidden,false);assert.equal(nodes.saveCloudWork.disabled,true);
  result("Draft","Topic","demo","social");
  assert.equal(nodes.saveCloudWork.disabled,false);assert.equal(requests.length,0);
  await nodes.saveCloudWork.onclick();
  assert.deepEqual(JSON.parse(JSON.stringify(requests[0])),{path:"",body:{action:"save",text:"Draft",prompt:"Topic",mode:"social",kind:"demo"}});
  assert.equal(nodes.cloudTitle.textContent,"Хмарні роботи · 1/30");
  assert.equal(storage.size,0);
  await nodes.cloudList.children[0].children[3].children[0].onclick();
  assert.equal(nodes.output.textContent,"Draft");
  setConfirm(false);await nodes.cloudList.children[0].children[3].children[1].onclick();assert.equal(saved,true);
  setConfirm(true);await nodes.cloudList.children[0].children[3].children[1].onclick();assert.equal(saved,false);
  assert.equal(nodes.cloudTitle.textContent,"Хмарні роботи · 0/30");
  lib.setScope(null);
  assert.equal(nodes.cloudWorks.hidden,true);assert.equal(nodes.cloudList.children.length,0);assert.equal(nodes.output.textContent,"placeholder");
});

test('late cloud data cannot appear after logout; failed list does not pretend that works are empty',async()=>{
  const {nodes,lib}=open();lib.setScope("owner");
  let deliver;
  lib.setCloudAccess("owner",()=>new Promise(resolve=>{deliver=resolve;}));
  const pending=nodes.cloudRefresh.onclick();
  lib.setScope(null);lib.setScope("other");
  deliver(Response.json({works:[{id:"a".repeat(64),mode:"text",kind:"ai",prompt:"secret",preview:"secret",date:1}]}));
  await pending;
  assert.equal(nodes.cloudWorks.hidden,true);
  assert.equal(nodes.cloudList.children.length,0);
  lib.setCloudAccess("other",async()=>Response.json({error:"storage_unavailable"},{status:503}));
  await nodes.cloudRefresh.onclick();
  assert.equal(nodes.cloudTitle.textContent,"Хмарні роботи");
  assert.match(nodes.cloudStatus.textContent,/Не вдалося/);
  assert.equal(nodes.cloudList.children.length,0);
});


test('local backup exports only the selected library, requires confirmation, and never changes storage',()=>{
  const {nodes,lib,result,storage,downloads,setConfirm,block}=open();
  assert.equal(nodes.exportWorks.hidden,true);
  lib.setScope('guest');result('Guest text','Guest brief');nodes.saveWork.onclick();
  lib.setScope('owner');result('Private text','Private brief','ai');nodes.saveWork.onclick();
  assert.equal(nodes.exportWorks.disabled,false);const before=JSON.stringify([...storage]);
  setConfirm(false);nodes.exportWorks.onclick();assert.equal(downloads.length,0);
  setConfirm(true);nodes.exportWorks.onclick();assert.equal(downloads.length,1);
  assert.equal(downloads[0].name,'creator-ua-works.txt');assert.match(downloads[0].file.text,/Private text/);assert.match(downloads[0].file.text,/Private brief/);
  assert.doesNotMatch(downloads[0].file.text,/Guest text|Guest brief|account:owner/);
  assert.equal(downloads[0].file.type,'text/plain;charset=utf-8');
  nodes.workLibrarySwitch.onclick();nodes.exportWorks.onclick();assert.equal(downloads.length,2);
  assert.match(downloads[1].file.text,/Guest text/);assert.doesNotMatch(downloads[1].file.text,/Private text/);assert.equal(JSON.stringify([...storage]),before);
  lib.setScope(null);nodes.exportWorks.onclick();assert.equal(downloads.length,2);assert.equal(nodes.exportWorks.hidden,true);
  lib.setScope('owner');block(true);nodes.exportWorks.onclick();assert.equal(downloads.length,2);assert.match(nodes.workLibraryStatus.textContent,/Не вдалося/);
});

test('music style receives the current text result and is cleared on account change',()=>{
  const {lib,context,result:show}=open();
  const events=[];context.window.creatorGenre={setResult:r=>events.push(r?{text:r.text,mode:r.mode}:null)};
  lib.setScope('owner');
  show('Original lyric','Rap song','ai','text');
  assert.deepEqual(events.at(-1),{text:'Original lyric',mode:'text'});
  lib.setScope('another');
  assert.equal(events.at(-1),null);
  show('Demo lyric','Ballad','demo','music');
  assert.equal(events.at(-1).mode,'music');
  lib.setResult(null);assert.equal(events.at(-1),null);
});

test('account change clears any transferred lyrics with the visible result',()=>{
 const {context,lib,result}=open();let cleared=0;context.window.creatorMusic={clear:()=>cleared++};
 lib.setScope('first');result('previous result','song','ai','text');
 lib.setScope('second');assert.equal(cleared,1);
});

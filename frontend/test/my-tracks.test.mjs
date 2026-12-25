import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

for(const supported of [true,false])test('private tracks and native file sharing, supported='+supported,async()=>{
  const nodes={},revoked=[];
  function node(tag){
    return {tag,children:[],get firstChild(){return this.children[0]},
      replaceChildren(...kids){this.children=kids},append(...kids){this.children.push(...kids)},
      pause(){this.paused=true},load(){},remove(){},removeAttribute(){},setAttribute(){}};
  }
  const window={},document={createElement:node,getElementById:id=>nodes[id]??=node(id)};
  let calls=0,release;
  const fetch=async path=>{
    calls++;
    if(path.endsWith('.mp3'))return new Response(new Uint8Array(3),{headers:{'Content-Type':'audio/mpeg'}});
    if(calls>2)return new Promise(resolve=>{release=resolve});
    return Response.json({userId:'a',tracks:[{id:'song',created:'now',formats:[{bytes:3,format:'mp3'}]}]});
  };
  const shares=[];
  const navigator={canShare:()=>supported,share:async data=>shares.push(data)};
  vm.runInNewContext(readFileSync(new URL('../../public/my-tracks.js',import.meta.url),'utf8'),
    {window,document,navigator,File,AbortController,fetch,URL:{createObjectURL:()=>'blob:test',revokeObjectURL:url=>revoked.push(url)}});
  window.creatorTracks.connect('uk','a',async()=>'token');
  assert.equal(calls,0);
  nodes.myTracks.open=true;
  await nodes.tracksRefresh.onclick();
  const card=nodes.trackList.firstChild;
  assert.equal(card.children[1].children.length,1);
  await card.children[1].firstChild.onclick();
  assert.equal(card.children[2].controls,true);
  assert.equal(card.children[3].download,'kreator-song.mp3');
  assert.equal(shares.length,0);
  const share=card.children[4];
  if(supported){
    assert.equal(share.textContent,'Поділитися');
    await share.onclick();
    assert.deepEqual(Object.keys(shares[0]),['files']);
    assert.equal(shares[0].files[0].name,'kreator-song.mp3');
    assert.equal(shares[0].files[0].size,3);
    assert.equal(calls,2);
    navigator.share=async()=>{throw new Error('unavailable')};
    await share.onclick();
    assert.match(nodes.tracksStatus.textContent,/Завантаж файл/);
  }else assert.equal(share,undefined);
  window.creatorTracks.reset();
  navigator.share=async()=>assert.fail('stale share');
  await share?.onclick();
  assert.equal(nodes.tracksStatus.textContent,'');
  assert.equal(card.children[2].paused,true);
  assert.deepEqual(revoked,['blob:test']);
  assert.equal(nodes.trackList.children.length,0);
  window.creatorTracks.connect('uk','a',async()=>'token');
  nodes.myTracks.open=true;
  const pending=nodes.tracksRefresh.onclick();
  await Promise.resolve();
  await new Promise(resolve=>setImmediate(resolve));
  window.creatorTracks.connect('uk','b',async()=>'other');
  nodes.myTracks.open=true;
  release(Response.json({userId:'a',tracks:[{id:'old',formats:[{bytes:3,format:'mp3'}]}]}));
  await pending;
  assert.equal(nodes.trackList.children.length,0);
});
